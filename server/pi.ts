import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  createAgentSession,
  DefaultResourceLoader,
  getAgentDir,
  SessionManager,
  type AgentSession,
  type AgentSessionEvent,
} from "@earendil-works/pi-coding-agent";
import type { ActiveSession, ResourceSummary, SessionSummary, StreamEvent } from "../shared/types.js";
import {
  errorMessage,
  messageIdentity,
  serializeExtension,
  serializeMessage,
  serializeSession,
  serializeSkill,
} from "./serialization.js";

type AgentMessage = AgentSession["messages"][number];

export class PiService {
  readonly cwd: string;
  readonly agentDir: string;
  private activeSession?: AgentSession;
  private activePath?: string;
  private loader?: DefaultResourceLoader;
  private messageIds = new WeakMap<object, string>();
  private messageKeys = new Map<string, string>();
  private messageCounter = 0;

  constructor() {
    this.cwd = resolve(process.env.PUI_WORKDIR ?? process.cwd());
    this.agentDir = resolve(process.env.PI_CODING_AGENT_DIR ?? process.env.PI_AGENT_DIR ?? getAgentDir());
    process.env.PI_CODING_AGENT_DIR = this.agentDir;
  }

  private async getLoader(): Promise<DefaultResourceLoader> {
    if (!this.loader) {
      this.loader = new DefaultResourceLoader({ cwd: this.cwd, agentDir: this.agentDir });
      await this.loader.reload();
    }
    return this.loader;
  }

  private idFor(message: AgentMessage): string {
    const identity = messageIdentity(message);
    if (identity !== undefined) {
      const existing = this.messageKeys.get(identity);
      if (existing) return existing;
      const id = `message-${++this.messageCounter}`;
      this.messageKeys.set(identity, id);
      return id;
    }

    const objectKey = message as object;
    const existing = this.messageIds.get(objectKey);
    if (existing) return existing;
    const id = `message-${++this.messageCounter}`;
    this.messageIds.set(objectKey, id);
    return id;
  }

  private activeView(): ActiveSession {
    if (!this.activeSession) throw new Error("Keine aktive Session");
    const session = this.activeSession;
    return {
      id: session.sessionId,
      path: this.activePath ?? session.sessionFile,
      model: session.model ? `${session.model.provider}/${session.model.id}` : undefined,
      messages: session.messages.map((message) => serializeMessage(message, this.idFor(message))),
    };
  }

  private async activate(session: AgentSession, path?: string): Promise<ActiveSession> {
    this.activeSession?.dispose();
    this.activeSession = session;
    this.activePath = path ?? session.sessionFile;
    return this.activeView();
  }

  private mapEvent(event: AgentSessionEvent): StreamEvent | undefined {
    switch (event.type) {
      case "message_start":
      case "message_end":
        return { type: "message", message: serializeMessage(event.message, this.idFor(event.message)) };
      case "message_update":
        if (event.assistantMessageEvent.type === "text_delta") {
          return { type: "delta", id: this.idFor(event.message), delta: event.assistantMessageEvent.delta };
        }
        return { type: "message", message: serializeMessage(event.message, this.idFor(event.message)) };
      case "tool_execution_start":
        return {
          type: "tool",
          toolCallId: event.toolCallId,
          toolName: event.toolName,
          status: "running",
        };
      case "tool_execution_end":
        return {
          type: "tool",
          toolCallId: event.toolCallId,
          toolName: event.toolName,
          status: event.isError ? "error" : "done",
          error: event.isError ? "Tool ausgeführt mit Fehler" : undefined,
        };
      default:
        return undefined;
    }
  }

  async getActiveSession(): Promise<ActiveSession | null> {
    return this.activeSession ? this.activeView() : null;
  }

  async listSessions(): Promise<SessionSummary[]> {
    const sessions = await SessionManager.list(this.cwd);
    return sessions.map(serializeSession);
  }

  async createSession(): Promise<ActiveSession> {
    const sessionManager = SessionManager.create(this.cwd);
    const resourceLoader = await this.getLoader();
    const { session } = await createAgentSession({
      cwd: this.cwd,
      agentDir: this.agentDir,
      resourceLoader,
      sessionManager,
    });
    return this.activate(session, session.sessionFile);
  }

  async openSession(path: string): Promise<ActiveSession> {
    const sessions = await SessionManager.list(this.cwd);
    const requested = resolve(path);
    const match = sessions.find((info) => resolve(info.path) === requested);
    if (!match) throw new Error("Session gehört nicht zum aktuellen Workspace");

    const sessionManager = SessionManager.open(match.path);
    const resourceLoader = await this.getLoader();
    const { session } = await createAgentSession({
      cwd: this.cwd,
      agentDir: this.agentDir,
      resourceLoader,
      sessionManager,
    });
    return this.activate(session, match.path);
  }

  async prompt(message: string, onEvent: (event: StreamEvent) => void): Promise<void> {
    if (!this.activeSession) await this.createSession();
    const session = this.activeSession;
    if (!session) throw new Error("Session konnte nicht erstellt werden");

    const unsubscribe = session.subscribe((event) => {
      const mapped = this.mapEvent(event);
      if (mapped) onEvent(mapped);
    });

    try {
      await session.prompt(message);
      onEvent({ type: "done" });
    } catch (error) {
      onEvent({ type: "error", error: errorMessage(error) });
    } finally {
      unsubscribe();
    }
  }

  async abort(): Promise<void> {
    await this.activeSession?.abort();
  }

  async getResources(): Promise<ResourceSummary> {
    const loader = await this.getLoader();
    const skills = loader.getSkills();
    const extensions = loader.getExtensions();
    return {
      skills: skills.skills.map(serializeSkill),
      extensions: extensions.extensions.map(serializeExtension),
      diagnostics: [
        ...skills.diagnostics.map((diagnostic) => diagnostic.message),
        ...extensions.errors.map((error) => `${error.path}: ${error.error}`),
        ...(extensions.warnings ?? []).map((warning) => `${warning.path}: ${warning.warning}`),
      ],
    };
  }

  async reloadResources(): Promise<ResourceSummary> {
    if (this.loader) await this.loader.reload();
    return this.getResources();
  }

  async readResource(path: string): Promise<{ path: string; content: string }> {
    const resources = await this.getResources();
    const requested = resolve(path);
    const skill = resources.skills.find((item) => resolve(item.path) === requested);
    const extension = resources.extensions.find(
      (item) => resolve(item.resolvedPath) === requested || resolve(item.path) === requested,
    );
    const filePath = skill?.path ?? extension?.resolvedPath;
    if (!filePath) throw new Error("Ressource gehört nicht zum Workspace oder Pi-Agent-Verzeichnis");
    return { path: filePath, content: await readFile(filePath, "utf8") };
  }

  async writeSkill(path: string, content: string): Promise<void> {
    const resources = await this.getResources();
    const requested = resolve(path);
    const skill = resources.skills.find((item) => resolve(item.path) === requested);
    if (!skill) throw new Error("Skill gehört nicht zum Workspace oder Pi-Agent-Verzeichnis");
    await writeFile(skill.path, content, "utf8");
    if (this.loader) await this.loader.reload();
  }

  async dispose(): Promise<void> {
    this.activeSession?.dispose();
    this.activeSession = undefined;
  }
}
