import type { SessionSummary } from "../../shared/types";

interface SessionsViewProps {
  sessions: SessionSummary[];
  activeSessionId?: string;
  onOpen: (path: string) => void;
  onNew: () => void;
}

export function SessionsView({ sessions, activeSessionId, onOpen, onNew }: SessionsViewProps) {
  return (
    <section className="panel-view">
      <div className="panel-header">
        <div>
          <h2>Sessions</h2>
          <p className="muted">Gespeicherte Pi-Gespräche für diesen Workspace</p>
        </div>
        <button onClick={onNew}>Neue Session</button>
      </div>
      {sessions.length === 0 ? (
        <div className="empty-state">
          <h3>Noch keine Sessions</h3>
          <p>Starte einen Chat, um die erste Session zu erstellen.</p>
        </div>
      ) : (
        <div className="session-list">
          {sessions.map((session) => (
            <button
              key={session.path}
              className={`session-row ${activeSessionId === session.id ? "active" : ""}`}
              onClick={() => onOpen(session.path)}
            >
              <span className="session-title">{session.title}</span>
              <span className="session-meta">
                {session.messageCount} Nachrichten · {new Date(session.modified).toLocaleString("de-DE")}
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
