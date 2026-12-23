export type ChatRole = "user" | "assistant" | "toolResult";

export interface ToolCallView {
  id: string;
  name: string;
  arguments: unknown;
}

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  timestamp?: number;
  toolCalls?: ToolCallView[];
  toolName?: string;
  error?: string;
}

export interface SessionSummary {
  id: string;
  path: string;
  name?: string;
  title: string;
  created: string;
  modified: string;
  messageCount: number;
  cwd: string;
}

export interface ActiveSession {
  id: string;
  path?: string;
  model?: string;
  messages: ChatMessage[];
}

export interface SkillSummary {
  name: string;
  description: string;
  path: string;
  baseDir: string;
  disableModelInvocation: boolean;
}

export interface ExtensionSummary {
  name: string;
  path: string;
  resolvedPath: string;
  tools: string[];
  commands: string[];
  hidden: boolean;
}

export interface ResourceSummary {
  skills: SkillSummary[];
  extensions: ExtensionSummary[];
  diagnostics: string[];
}

export interface WorkspaceInfo {
  cwd: string;
  agentDir: string;
}

export type StreamEvent =
  | { type: "message"; message: ChatMessage }
  | { type: "delta"; id: string; delta: string }
  | { type: "tool"; toolCallId: string; toolName: string; status: "running" | "done" | "error"; error?: string }
  | { type: "session"; session: ActiveSession }
  | { type: "done" }
  | { type: "error"; error: string };
