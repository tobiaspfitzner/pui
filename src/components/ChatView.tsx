import type { FormEvent } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { ActiveSession, ChatMessage } from "../../shared/types";

interface ChatViewProps {
  messages: ChatMessage[];
  input: string;
  streaming: boolean;
  activeSession: ActiveSession | null;
  toolStatus: string | null;
  onInputChange: (value: string) => void;
  onSend: () => void;
  onAbort: () => void;
}

export function ChatView({
  messages,
  input,
  streaming,
  activeSession,
  toolStatus,
  onInputChange,
  onSend,
  onAbort,
}: ChatViewProps) {
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSend();
  };

  return (
    <section className="chat-view">
      <div className="chat-meta">
        <span>{activeSession ? `Session ${activeSession.id.slice(0, 8)}` : "Neue Session"}</span>
        {activeSession?.model && <span className="muted">{activeSession.model}</span>}
      </div>
      <div className="messages">
        {messages.length === 0 ? (
          <div className="empty-state">
            <h2>Was soll Pi heute machen?</h2>
            <p>Stelle eine Frage oder beschreibe eine Aufgabe für dein Projekt.</p>
          </div>
        ) : (
          messages.map((message) => (
            <article key={message.id} className={`message ${message.role}`}>
              <div className="message-role">
                {message.role === "user" ? "Du" : message.role === "assistant" ? "Pi" : message.toolName ?? "Tool"}
              </div>
              <div className="message-content">
                {message.role === "assistant" ? (
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown>
                ) : message.role === "toolResult" ? (
                  <details>
                    <summary>{message.toolName ?? "Tool-Ergebnis"}</summary>
                    <pre>{message.content}</pre>
                  </details>
                ) : (
                  <p>{message.content}</p>
                )}
                {message.toolCalls && message.toolCalls.length > 0 && (
                  <div className="tool-calls">
                    {message.toolCalls.map((toolCall) => (
                      <details key={toolCall.id}>
                        <summary>Tool: {toolCall.name}</summary>
                        <pre>{JSON.stringify(toolCall.arguments, null, 2)}</pre>
                      </details>
                    ))}
                  </div>
                )}
                {message.error && <div className="inline-error">{message.error}</div>}
              </div>
            </article>
          ))
        )}
      </div>
      {toolStatus && <div className="tool-status">{toolStatus}</div>}
      <form className="composer" onSubmit={submit}>
        <textarea
          value={input}
          onChange={(event) => onInputChange(event.target.value)}
          placeholder="Nachricht an Pi …"
          rows={3}
          disabled={streaming}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              if (input.trim() && !streaming) onSend();
            }
          }}
        />
        <div className="composer-actions">
          <span className="muted">Enter zum Senden, Shift+Enter für neue Zeile</span>
          {streaming ? (
            <button type="button" className="secondary" onClick={onAbort}>
              Stopp
            </button>
          ) : (
            <button type="submit" disabled={!input.trim()}>
              Senden
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
