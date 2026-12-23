import type { ResourceSummary } from "../../shared/types";

interface ResourcesViewProps {
  mode: "skills" | "extensions";
  resources: ResourceSummary | null;
  selectedPath: string | null;
  content: string;
  loading: boolean;
  saving: boolean;
  onSelect: (path: string) => void;
  onContentChange: (value: string) => void;
  onSave: () => void;
  onReload: () => void;
}

export function ResourcesView({
  mode,
  resources,
  selectedPath,
  content,
  loading,
  saving,
  onSelect,
  onContentChange,
  onSave,
  onReload,
}: ResourcesViewProps) {
  const items = mode === "skills" ? resources?.skills ?? [] : resources?.extensions ?? [];
  const title = mode === "skills" ? "Skills" : "Extensions";

  return (
    <section className="panel-view resources-view">
      <div className="panel-header">
        <div>
          <h2>{title}</h2>
          <p className="muted">
            {mode === "skills"
              ? "Anweisungen und Supporting Files für Pi"
              : "Geladene Pi-Erweiterungen, Tools und Commands"}
          </p>
        </div>
        <button className="secondary" onClick={onReload} disabled={loading}>
          Neu laden
        </button>
      </div>
      {resources?.diagnostics.length ? (
        <div className="diagnostics">
          {resources.diagnostics.map((diagnostic, index) => (
            <div key={`${index}-${diagnostic}`}>{diagnostic}</div>
          ))}
        </div>
      ) : null}
      <div className="resources-layout">
        <div className="resource-list">
          {items.length === 0 ? (
            <div className="empty-state compact">
              <p>Keine {mode === "skills" ? "Skills" : "Extensions"} gefunden.</p>
            </div>
          ) : (
            items.map((item) => (
              <button
                key={item.path}
                className={`resource-row ${selectedPath === item.path ? "active" : ""}`}
                onClick={() => onSelect(item.path)}
              >
                <span className="resource-name">{item.name}</span>
                <span className="resource-path">{item.path}</span>
                {"description" in item && <span className="resource-description">{item.description}</span>}
                {"tools" in item && (
                  <span className="resource-description">
                    {item.tools.length} Tools · {item.commands.length} Commands
                  </span>
                )}
              </button>
            ))
          )}
        </div>
        <div className="resource-editor">
          {selectedPath ? (
            <>
              <div className="editor-header">
                <span className="resource-path">{selectedPath}</span>
                {mode === "skills" && (
                  <button onClick={onSave} disabled={saving || loading}>
                    {saving ? "Speichern …" : "Speichern"}
                  </button>
                )}
              </div>
              {loading ? (
                <p className="muted">Datei wird geladen …</p>
              ) : mode === "skills" ? (
                <textarea
                  className="code-editor"
                  value={content}
                  onChange={(event) => onContentChange(event.target.value)}
                />
              ) : (
                <pre className="code-view">{content}</pre>
              )}
            </>
          ) : (
            <div className="empty-state compact">
              <p>Wähle links eine Datei aus.</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
