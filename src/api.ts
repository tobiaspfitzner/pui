import type {
  ActiveSession,
  ResourceSummary,
  SessionSummary,
  StreamEvent,
  WorkspaceInfo,
} from "../shared/types";

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...options,
    headers: {
      ...(options?.body ? { "Content-Type": "application/json" } : {}),
      ...options?.headers,
    },
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? `Request fehlgeschlagen (${response.status})`);
  }
  return (await response.json()) as T;
}

export const api = {
  workspace: () => request<WorkspaceInfo>("/api/workspace"),
  activeSession: () => request<ActiveSession | null>("/api/session"),
  sessions: () => request<SessionSummary[]>("/api/sessions"),
  createSession: () => request<ActiveSession>("/api/sessions", { method: "POST" }),
  openSession: (path: string) =>
    request<ActiveSession>("/api/sessions/open", {
      method: "POST",
      body: JSON.stringify({ path }),
    }),
  resources: () => request<ResourceSummary>("/api/resources"),
  reloadResources: () => request<ResourceSummary>("/api/resources/reload", { method: "POST" }),
  readResource: (path: string) =>
    request<{ path: string; content: string }>(`/api/resource?path=${encodeURIComponent(path)}`),
  saveSkill: (path: string, content: string) =>
    request<{ ok: true }>("/api/resource/skill", {
      method: "PUT",
      body: JSON.stringify({ path, content }),
    }),
  abort: () => request<{ ok: true }>("/api/chat/abort", { method: "POST" }),
};

export async function streamChat(message: string, onEvent: (event: StreamEvent) => void): Promise<void> {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message }),
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? `Chat fehlgeschlagen (${response.status})`);
  }
  if (!response.body) throw new Error("Kein Stream empfangen");

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  const consume = (block: string) => {
    const data = block
      .split("\n")
      .filter((line) => line.startsWith("data: "))
      .map((line) => line.slice(6))
      .join("\n");
    if (data) onEvent(JSON.parse(data) as StreamEvent);
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const blocks = buffer.split("\n\n");
    buffer = blocks.pop() ?? "";
    blocks.forEach(consume);
  }
  buffer += decoder.decode();
  if (buffer.trim()) consume(buffer);
}
