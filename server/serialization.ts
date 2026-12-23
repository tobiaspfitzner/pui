import { basename } from "node:path";
import type { AgentSession, Extension, SessionInfo, Skill } from "@earendil-works/pi-coding-agent";
import type { ChatMessage, ExtensionSummary, SessionSummary, SkillSummary } from "../shared/types.js";

type AgentMessage = AgentSession["messages"][number];

export function messageIdentity(message: AgentMessage): string | undefined {
  const role = "role" in message ? String(message.role) : "custom";
  const timestamp = "timestamp" in message && typeof message.timestamp === "number" ? message.timestamp : undefined;
  if (timestamp === undefined) return undefined;
  const toolCallId = "toolCallId" in message && typeof message.toolCallId === "string" ? message.toolCallId : undefined;
  return `${role}:${timestamp}:${toolCallId ?? ""}`;
}

export function contentToText(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";

  return content
    .filter((block): block is { type: "text"; text: string } => {
      if (typeof block !== "object" || block === null || !("type" in block) || !("text" in block)) return false;
      return block.type === "text" && typeof block.text === "string";
    })
    .map((block) => block.text)
    .join("");
}

export function serializeMessage(message: AgentMessage, id: string): ChatMessage {
  if (!("role" in message)) {
    return { id, role: "assistant", content: "Unsupported message type" };
  }

  const timestamp = "timestamp" in message && typeof message.timestamp === "number" ? message.timestamp : undefined;

  if (message.role === "user") {
    return { id, role: "user", content: contentToText(message.content), timestamp };
  }

  if (message.role === "assistant") {
    const text = message.content
      .filter((block) => block.type === "text")
      .map((block) => block.text)
      .join("");
    const toolCalls = message.content
      .filter((block) => block.type === "toolCall")
      .map((block) => ({ id: block.id, name: block.name, arguments: block.arguments }));

    return {
      id,
      role: "assistant",
      content: text,
      timestamp,
      toolCalls: toolCalls.length > 0 ? toolCalls : undefined,
      error: message.errorMessage,
    };
  }

  if (message.role === "toolResult") {
    return {
      id,
      role: "toolResult",
      content: contentToText(message.content),
      timestamp,
      toolName: message.toolName,
    };
  }

  return { id, role: "assistant", content: "Unsupported message type", timestamp };
}

export function serializeSession(info: SessionInfo): SessionSummary {
  return {
    id: info.id,
    path: info.path,
    name: info.name,
    title: info.name || info.firstMessage || "Unbenannte Session",
    created: info.created.toISOString(),
    modified: info.modified.toISOString(),
    messageCount: info.messageCount,
    cwd: info.cwd,
  };
}

export function serializeSkill(skill: Skill): SkillSummary {
  return {
    name: skill.name,
    description: skill.description,
    path: skill.filePath,
    baseDir: skill.baseDir,
    disableModelInvocation: skill.disableModelInvocation,
  };
}

export function serializeExtension(extension: Extension): ExtensionSummary {
  return {
    name: basename(extension.resolvedPath || extension.path),
    path: extension.path,
    resolvedPath: extension.resolvedPath,
    tools: [...extension.tools.keys()],
    commands: [...extension.commands.keys()],
    hidden: extension.hidden ?? false,
  };
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
