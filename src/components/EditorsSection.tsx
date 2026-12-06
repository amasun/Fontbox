import { FilePen, Plus, X } from "lucide-react";
import { useEffect, useState, type KeyboardEvent } from "react";
import type { Editor } from "../lib/ipc";
import { useT } from "../lib/i18n";
import { useFontStore } from "../state/fontStore";

const MARK = "\u0001";

function EditorRow({ editor }: { editor: Editor }) {
  const t = useT();
  const updateEditor = useFontStore((s) => s.updateEditor);
  const removeEditor = useFontStore((s) => s.removeEditor);
  const [name, setName] = useState(editor.name);
  const [args, setArgs] = useState(editor.args);

  useEffect(() => setName(editor.name), [editor.name]);
  useEffect(() => setArgs(editor.args), [editor.args]);

  const commit = () => {
    const nextName = name.trim() || editor.name;
    const nextArgs = args.trim();
    setName(nextName);
    setArgs(nextArgs);
    if (nextName !== editor.name || nextArgs !== editor.args) {
      void updateEditor(editor.id, nextName, nextArgs);
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") e.currentTarget.blur();
    if (e.key === "Escape" && (name !== editor.name || args !== editor.args)) {
      e.stopPropagation();
      e.nativeEvent.stopImmediatePropagation();
      setName(editor.name);
      setArgs(editor.args);
    }
  };

  return (
    <div className="settings-folder fb-editor-row" data-editor={editor.id}>
      <FilePen size={13} strokeWidth={1.5} className="fb-editor-icon" aria-hidden />
      <div className="fb-editor-fields">
        <div className="fb-editor-line">
          <input
            className="fb-editor-input fb-editor-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={commit}
            onKeyDown={onKeyDown}
            aria-label={t("settings.editorName")}
            spellCheck={false}
          />
          <input
            className="fb-editor-input fb-editor-args detail-mono"
            value={args}
            onChange={(e) => setArgs(e.target.value)}
            onBlur={commit}
            onKeyDown={onKeyDown}
            placeholder={t("settings.editorArgs")}
            aria-label={t("settings.editorArgs")}
            spellCheck={false}
          />
        </div>
        <span className="detail-mono fb-editor-program" title={editor.program}>
          {editor.program}
        </span>
      </div>
      <button
        className="fb-editor-remove"
        aria-label={t("settings.removeEditor", { name: editor.name })}
        title={t("settings.removeEditor", { name: editor.name })}
        onClick={() => void removeEditor(editor.id)}
      >
        <X size={13} strokeWidth={1.6} />
      </button>
    </div>
  );
}

export function EditorsSection() {
  const t = useT();
  const openState = useFontStore((s) => s.settingsOpen);
  const editors = useFontStore((s) => s.editors);
  const suggestion = useFontStore((s) => s.editorSuggestion);
  const loadEditors = useFontStore((s) => s.loadEditors);
  const addEditor = useFontStore((s) => s.addEditor);
  const addSuggestedEditor = useFontStore((s) => s.addSuggestedEditor);
  const [picking, setPicking] = useState(false);

  useEffect(() => {
    if (openState) void loadEditors();
  }, [openState, loadEditors]);

  const pick = async () => {
    setPicking(true);
    try {
      await addEditor();
    } finally {
      setPicking(false);
    }
  };

  const [before, after = ""] = t("settings.editorsHelp", { file: MARK }).split(MARK);

  return (
    <section className="settings-section">
      <div className="detail-heading">{t("settings.editors")}</div>
      <div className="settings-row settings-col">
        <div>
          <div className="settings-label">{t("settings.editors")}</div>
          <div className="settings-sub">{t("settings.editorsSub")}</div>
        </div>
        <div className="settings-folders">
          {editors.length === 0 && (
            <div className="settings-sub">{t("settings.editorsEmpty")}</div>
          )}
          {editors.map((editor) => (
            <EditorRow key={editor.id} editor={editor} />
          ))}
          <div className="settings-data-actions">
            <button
              className="settings-data-btn"
              onClick={() => void pick()}
              disabled={picking}
            >
              <Plus size={13} strokeWidth={1.6} />
              {t("settings.addEditor")}
            </button>
            {suggestion && (
              <button
                className="settings-data-btn"
                onClick={() => void addSuggestedEditor()}
              >
                <Plus size={13} strokeWidth={1.6} />
                {t("settings.addFoundEditor", { name: suggestion.name })}
              </button>
            )}
          </div>
        </div>
        <div className="settings-sub">
          {before}
          <code className="detail-mono">{"{file}"}</code>
          {after}
        </div>
      </div>
    </section>
  );
}
