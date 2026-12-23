"use client";

import { useEffect, useState } from "react";
import type {
  ActiveSession,
  ChatMessage,
  ResourceSummary,
  SessionSummary,
  WorkspaceInfo,
} from "../../shared/types";
import { api, streamChat } from "../api";
import { ChatView } from "./ChatView";
import { ResourcesView } from "./ResourcesView";
import { SessionsView } from "./SessionsView";

type Tab = "chat" | "sessions" | "skills" | "extensions";

function upsertMessage(messages: ChatMessage[], message: ChatMessage): ChatMessage[] {
  const index = messages.findIndex((item) => item.id === message.id);
  if (index === -1) return [...messages, message];
  return messages.map((item, itemIndex) => (itemIndex === index ? message : item));
}

function asError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function PuiApp() {
  const [tab, setTab] = useState<Tab>("chat");
  const [workspace, setWorkspace] = useState<WorkspaceInfo | null>(null);
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [activeSession, setActiveSession] = useState<ActiveSession | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [toolStatus, setToolStatus] = useState<string | null>(null);
  const [resources, setResources] = useState<ResourceSummary | null>(null);
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [resourceContent, setResourceContent] = useState("");
  const [loadingResources, setLoadingResources] = useState(false);
  const [loadingResource, setLoadingResource] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const refreshSessions = async () => {
    try {
      setSessions(await api.sessions());
    } catch (refreshError) {
      setError(asError(refreshError));
    }
  };

  const refreshResources = async () => {
    setLoadingResources(true);
    try {
      setResources(await api.resources());
      setError(null);
    } catch (resourceError) {
      setError(asError(resourceError));
    } finally {
      setLoadingResources(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const initialize = async () => {
      try {
        const [workspaceInfo, sessionList, active] = await Promise.all([
          api.workspace(),
          api.sessions(),
          api.activeSession(),
        ]);
        if (cancelled) return;
        setWorkspace(workspaceInfo);
        setSessions(sessionList);
        setActiveSession(active);
        setMessages(active?.messages ?? []);
      } catch (initializationError) {
        if (!cancelled) setError(asError(initializationError));
      }
    };
    void initialize();
    return () => {
      cancelled = true;
    };
  }, []);

  const openSession = async (path: string) => {
    if (streaming) return;
    setError(null);
    try {
      const session = await api.openSession(path);
      setActiveSession(session);
      setMessages(session.messages);
      setTab("chat");
      await refreshSessions();
    } catch (openError) {
      setError(asError(openError));
    }
  };

  const newSession = async () => {
    if (streaming) return;
    setError(null);
    try {
      const session = await api.createSession();
      setActiveSession(session);
      setMessages(session.messages);
      setTab("chat");
      await refreshSessions();
    } catch (sessionError) {
      setError(asError(sessionError));
    }
  };

  const sendMessage = async () => {
    const text = input.trim();
    if (!text || streaming) return;
    setInput("");
    setStreaming(true);
    setError(null);
    setNotice(null);
    setToolStatus(null);
    try {
      await streamChat(text, (event) => {
        switch (event.type) {
          case "message":
            setMessages((current) => upsertMessage(current, event.message));
            break;
          case "delta":
            setMessages((current) => {
              const exists = current.some((message) => message.id === event.id);
              if (!exists) {
                return [...current, { id: event.id, role: "assistant", content: event.delta }];
              }
              return current.map((message) =>
                message.id === event.id ? { ...message, content: message.content + event.delta } : message,
              );
            });
            break;
          case "tool":
            setToolStatus(
              event.status === "running"
                ? `${event.toolName} wird ausgeführt …`
                : event.status === "error"
                  ? `${event.toolName} ist fehlgeschlagen`
                  : null,
            );
            break;
          case "session":
            setActiveSession(event.session);
            setMessages(event.session.messages);
            break;
          case "error":
            setError(event.error);
            break;
          case "done":
            break;
        }
      });
    } catch (chatError) {
      setError(asError(chatError));
    } finally {
      setStreaming(false);
      setToolStatus(null);
      await refreshSessions();
    }
  };

  const abortChat = async () => {
    try {
      await api.abort();
    } catch (abortError) {
      setError(asError(abortError));
    } finally {
      setStreaming(false);
    }
  };

  const selectResource = async (path: string) => {
    setSelectedPath(path);
    setResourceContent("");
    setLoadingResource(true);
    setError(null);
    try {
      const file = await api.readResource(path);
      setResourceContent(file.content);
    } catch (resourceError) {
      setError(asError(resourceError));
    } finally {
      setLoadingResource(false);
    }
  };

  const saveSkill = async () => {
    if (!selectedPath) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await api.saveSkill(selectedPath, resourceContent);
      setResources(await api.reloadResources());
      setNotice("Skill gespeichert");
    } catch (saveError) {
      setError(asError(saveError));
    } finally {
      setSaving(false);
    }
  };

  const changeTab = (nextTab: Tab) => {
    setTab(nextTab);
    setSelectedPath(null);
    setResourceContent("");
    setError(null);
    setNotice(null);
    if (nextTab === "skills" || nextTab === "extensions") void refreshResources();
  };

  const title = tab === "chat" ? "Chat" : tab === "sessions" ? "Sessions" : tab === "skills" ? "Skills" : "Extensions";

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">pui</span>
          <span>Pi Workbench</span>
        </div>
        <nav className="navigation">
          {(["chat", "sessions", "skills", "extensions"] as Tab[]).map((item) => (
            <button key={item} className={tab === item ? "active" : ""} onClick={() => changeTab(item)}>
              {item === "chat" ? "Chat" : item === "sessions" ? "Sessions" : item === "skills" ? "Skills" : "Extensions"}
            </button>
          ))}
        </nav>
        <div className="workspace-card">
          <span className="muted">Workspace</span>
          <span title={workspace?.cwd}>{workspace?.cwd ?? "Wird geladen …"}</span>
        </div>
      </aside>
      <main className="main">
        <header className="topbar">
          <div>
            <h1>{title}</h1>
            <p className="muted">Lokale Pi-Oberfläche</p>
          </div>
          <button className="secondary" onClick={() => void refreshSessions()}>
            Sessions aktualisieren
          </button>
        </header>
        {error && <div className="banner error-banner">{error}</div>}
        {notice && <div className="banner success-banner">{notice}</div>}
        {tab === "chat" && (
          <ChatView
            messages={messages}
            input={input}
            streaming={streaming}
            activeSession={activeSession}
            toolStatus={toolStatus}
            onInputChange={setInput}
            onSend={() => void sendMessage()}
            onAbort={() => void abortChat()}
          />
        )}
        {tab === "sessions" && (
          <SessionsView
            sessions={sessions}
            activeSessionId={activeSession?.id}
            onOpen={(path) => void openSession(path)}
            onNew={() => void newSession()}
          />
        )}
        {(tab === "skills" || tab === "extensions") && (
          <ResourcesView
            mode={tab}
            resources={resources}
            selectedPath={selectedPath}
            content={resourceContent}
            loading={loadingResources || loadingResource}
            saving={saving}
            onSelect={(path) => void selectResource(path)}
            onContentChange={setResourceContent}
            onSave={() => void saveSkill()}
            onReload={() => void refreshResources()}
          />
        )}
      </main>
    </div>
  );
}
