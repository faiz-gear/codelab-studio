import { ArcButton } from "../components/arc/ArcButton";
import { lazy, Suspense, useCallback, useEffect, useId, useMemo, useState } from "react";
import { CourseWorkbench } from "../components/CourseWorkbench";
import { FileCodeIcon, PlayIcon, ShieldAlertIcon } from "../components/Icons";
import { Select } from "../components/Select";
import { hasBlockingModalOverlay } from "../components/studio/overlayGuard";
import { expectResponse, type CoreClient } from "../core/client";
import type { CourseDraft, DraftPreview, GlobalSettings, Locale, WorkspaceFile } from "../core/contracts";
import { formatDomainError, type Messages } from "../i18n";
import { domainError, editorText, type EditorTab } from "../workspace/editorSession";
const MonacoText = lazy(() => import("../workspace/MonacoSurface").then((module) => ({ default: module.MonacoTextSurface })));

export interface DraftNavigation {
  hasDrafts: () => boolean;
  save: () => Promise<boolean>;
}

export function DraftWorkbench({
  client, draft, messages, settings, switching, focusMode, onToggleFocusMode,
  activeChapterId, onSelectChapter, onOpenCourseSwitcher,
  onGuard, onPreviewChange, onTrial, onCopyCommand,
}: {
  client: CoreClient;
  draft: CourseDraft;
  messages: Messages;
  settings: GlobalSettings;
  switching: boolean;
  focusMode: boolean;
  activeChapterId?: string;
  onSelectChapter?: (chapterId: string) => void;
  onOpenCourseSwitcher?: (trigger: HTMLElement) => void;
  onToggleFocusMode: () => void;
  onGuard: (guard: DraftNavigation | null) => void;
  onPreviewChange?: (draftId: number, preview: DraftPreview) => void;
  onTrial: () => Promise<void>;
  onCopyCommand: (text: string) => void;
}) {
  const t = messages.coursePack;
  const fileId = useId();
  const [path, setPath] = useState(draft.files.includes("README.md") ? "README.md" : draft.files[0] ?? "");
  const [tabs, setTabs] = useState<EditorTab[]>([]);
  const [localChapter, setLocalChapter] = useState("");
  const chapter = activeChapterId !== undefined ? activeChapterId : localChapter;
  const setChapter = onSelectChapter ?? setLocalChapter;
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [conflict, setConflict] = useState<WorkspaceFile | null>(null);
  const selected = tabs.find(({ file }) => file.path === path);
  const text = selected ? editorText(selected) : null;
  const edits = useMemo(() => tabs.flatMap(({ file, draft }) => draft === null ? [] : [{ path: file.path, text: draft }]), [tabs]);
  const [preview, setPreview] = useState<{ value: DraftPreview; edits: typeof edits; locale: Locale }>({ value: draft.preview, edits, locale: settings.locale });
  const previewCurrent = preview.edits === edits && preview.locale === settings.locale;
  const course = preview.value.course;
  const disabled = busy || switching;

  useEffect(() => {
    if (!path || selected) return;
    let cancelled = false;
    void client.dispatch({ type: "readCourseDraftFile", payload: { draftId: draft.id, path } }).then((response) => {
      if (cancelled) return;
      const file = expectResponse(response, "workspaceFile").payload;
      if (file.path !== path) setPath(file.path);
      setTabs((current) => [...current.filter((tab) => tab.file.path !== file.path), { file, draft: null, conflict: null, unavailable: null }]);
    }).catch((error) => {
      if (!cancelled) setError(formatDomainError(domainError(error), settings.locale));
    });
    return () => { cancelled = true; };
  }, [client, draft.id, path, selected, settings.locale]);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void client.dispatch({ type: "previewCourseDraft", payload: { draftId: draft.id, edits } }).then((response) => {
        if (!cancelled) {
          const value = expectResponse(response, "draftPreview").payload;
          setPreview({ value, edits, locale: settings.locale });
          onPreviewChange?.(draft.id, value);
        }
      }).catch((error) => {
        if (!cancelled) setError(formatDomainError(domainError(error), settings.locale));
      });
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [client, draft.id, edits, onPreviewChange, settings.locale]);

  const save = useCallback(async () => {
    if (busy || conflict) return false;
    setBusy(true);
    setError(null);
    try {
      for (const tab of tabs) {
        const { file, draft: text } = tab;
        if (text === null) continue;
        const request = { draftId: draft.id, path: file.path, text, expectedRevision: file.revision };
        const response = await client.dispatch({ type: "writeCourseDraftFile", payload: request });
        if (response.type === "workspaceFileConflict") {
          setConflict(response.payload);
          setPath(file.path);
          return false;
        }
        const saved = expectResponse(response, "workspaceFile").payload;
        setTabs((current) => current.map((item) => item.file.path === file.path
          ? { ...item, file: saved, draft: item.draft === text ? null : item.draft } : item));
      }
      return true;
    } catch (error) {
      setError(formatDomainError(domainError(error), settings.locale));
      return false;
    } finally {
      setBusy(false);
    }
  }, [busy, client, conflict, draft.id, settings.locale, tabs]);

  useEffect(() => {
    onGuard({ hasDrafts: () => edits.length > 0, save });
    return () => onGuard(null);
  }, [edits.length, onGuard, save]);

  useEffect(() => {
    const handleSaveShortcut = (event: KeyboardEvent) => {
      if (
        !(event.metaKey || event.ctrlKey) ||
        event.altKey ||
        event.key.toLowerCase() !== "s"
      ) {
        return;
      }
      event.preventDefault();
      if (
        !disabled &&
        edits.length > 0 &&
        conflict === null &&
        !hasBlockingModalOverlay()
      ) {
        void save();
      }
    };
    window.addEventListener("keydown", handleSaveShortcut, true);
    return () => window.removeEventListener("keydown", handleSaveShortcut, true);
  }, [conflict, disabled, edits.length, save]);

  function edit(filePath: string, text: string) {
    setTabs((current) => current.map((tab) => tab.file.path === filePath
      ? { ...tab, draft: tab.file.kind === "text" && tab.file.text === text ? null : text }
      : tab));
  }

  function resolveConflict(keepDraft: boolean) {
    if (!conflict) return;
    setTabs((current) => current.map((tab) => tab.file.path === conflict.path
      ? { ...tab, file: conflict, draft: keepDraft ? tab.draft : null } : tab));
    setConflict(null);
  }

  const hasUnsavedEdits = edits.length > 0;
  const diagnosticCount = preview.value.diagnostics.length;

  const stage = (
    <div className="workspace-editor draft-editor" data-testid="draft-workbench">
      <div className="workspace-location draft-location">
        <span className="draft-mode-badge">{t.draftTitle}</span>
        <span className="mono workspace-root draft-root-path" title={draft.root}>{draft.root}</span>
        <span
          className={hasUnsavedEdits ? "draft-dirty-pill draft-dirty-pill--dirty" : "draft-dirty-pill"}
          data-testid="draft-dirty-status"
        >
          <span className="draft-dirty-dot" aria-hidden="true" />
          <span>{hasUnsavedEdits ? messages.workspace.unsaved : messages.workspace.saved}</span>
        </span>
      </div>
      <div className="workspace-controls draft-controls">
        <div className="draft-file-picker">
          <FileCodeIcon size={14} />
          <label htmlFor={fileId}>{t.sourceFile}</label>
          <Select
            id={fileId}
            size="sm"
            mono
            className="draft-file-select"
            value={path}
            disabled={disabled}
            options={draft.files.map((file) => ({ value: file, label: file }))}
            onChange={(nextPath) => {
              setPath(nextPath);
              setError(null);
            }}
          />
        </div>
        <div className="draft-toolbar-actions">
          <ArcButton
            type="button"
            className="btn btn--secondary btn--sm"
            aria-keyshortcuts="Meta+S Control+S"
            disabled={disabled || !hasUnsavedEdits || conflict !== null}
            onClick={() => void save()}
          >
            {messages.workspace.save}
          </ArcButton>
          <ArcButton
            type="button"
            className="btn btn--primary btn--sm"
            title={t.trialHint}
            disabled={disabled || !previewCurrent || !course || diagnosticCount > 0 || conflict !== null}
            onClick={() => void save().then((saved) => { if (saved) return onTrial(); })}
          >
            <PlayIcon size={12} />
            <span>{t.trial}</span>
          </ArcButton>
        </div>
      </div>
      {error && (
        <div role="alert" className="draft-alert draft-alert--danger">
          <ShieldAlertIcon size={15} />
          <span className="draft-alert-copy">{error}</span>
        </div>
      )}
      {conflict && (
        <div role="alert" className="draft-alert draft-conflict" data-testid="draft-conflict-bar">
          <div className="draft-conflict-copy">
            <ShieldAlertIcon size={15} />
            <span>{t.draftConflict}</span>
          </div>
          <div className="draft-conflict-actions">
            <ArcButton type="button" className="btn btn--secondary btn--xs" onClick={() => resolveConflict(false)}>
              {messages.workspace.loadDisk}
            </ArcButton>
            <ArcButton type="button" className="btn btn--primary btn--xs" onClick={() => resolveConflict(true)}>
              {messages.workspace.keepDraft}
            </ArcButton>
          </div>
        </div>
      )}
      {diagnosticCount > 0 && (
        <section
          className="draft-diagnostics-panel"
          aria-label={t.diagnostics}
          aria-live="polite"
          data-testid="draft-diagnostics"
        >
          <header className="draft-diagnostics-head">
            <ShieldAlertIcon size={14} />
            <span className="draft-diagnostics-title">{t.diagnostics}</span>
            <span className="draft-diagnostics-count mono">{diagnosticCount}</span>
          </header>
          <ul className="draft-diagnostics-list">
            {preview.value.diagnostics.map(({ path: diagPath, error: diagError }, index) => {
              const { reasonCode, field, line, column } = diagError.details ?? {};
              const locationText = `${diagPath}${line && line !== "0" ? `:${line}:${column}` : ""}`;
              const canOpenDiagFile = draft.files.includes(diagPath);
              return (
                <li
                  key={`${diagPath}-${line ?? ""}-${column ?? ""}-${field ?? ""}-${index}`}
                  className="draft-diagnostic-item"
                >
                  <div className="draft-diagnostic-meta">
                    {canOpenDiagFile ? (
                      <button
                        type="button"
                        className="draft-diagnostic-loc mono"
                        onClick={() => {
                          setPath(diagPath);
                          setError(null);
                        }}
                      >
                        {locationText}
                      </button>
                    ) : (
                      <span className="draft-diagnostic-loc draft-diagnostic-loc--static mono">
                        {locationText}
                      </span>
                    )}
                    {field && <code className="draft-diagnostic-field mono">{field}</code>}
                  </div>
                  <div className="draft-diagnostic-message">
                    {reasonCode && Object.prototype.hasOwnProperty.call(t.diagnosticReasons, reasonCode)
                      ? t.diagnosticReasons[reasonCode]
                      : formatDomainError(diagError, settings.locale)}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <div className="workspace-text-editor draft-text-editor" aria-busy={!previewCurrent}>
        {text !== null ? typeof ResizeObserver !== "undefined"
          ? <Suspense fallback={<p className="workspace-empty">{messages.workspace.loading}</p>}>
              <MonacoText tabs={tabs} path={path} label={t.sourceEditor} settings={settings} readOnly={disabled} onEdit={edit} />
            </Suspense>
          : <textarea className="workspace-fallback mono" aria-label={t.sourceEditor}
              aria-invalid={preview.value.diagnostics.some((item) => item.path === path)}
              readOnly={disabled} value={text} onChange={(event) => edit(path, event.target.value)} spellCheck={false} />
          : <p className="workspace-empty">{selected ? messages.workspace.openFile : messages.workspace.loading}</p>}
      </div>
      <footer className="workspace-status draft-status">
        <span className="mono workspace-status-path" title={path}>{path}</span>
        <span className="workspace-status-message">
          {hasUnsavedEdits ? messages.workspace.unsaved : messages.workspace.saved}
        </span>
      </footer>
    </div>
  );

  return course ? (
    <CourseWorkbench
      course={course} session={null} settings={settings} switching={switching}
      recentWorkspacePath={null} activeChapterId={chapter} focusMode={focusMode}
      pendingReload={null} reloading={false} messages={messages} stage={stage}
      onChooseWorkspace={() => {}} onResumeWorkspace={() => {}} onRequestTrust={() => {}} onRevokeTrust={() => {}}
      onSelectChapter={setChapter} onToggleFocusMode={onToggleFocusMode} onReloadCourse={() => {}}
      onDismissReload={() => {}} onCopyCommand={onCopyCommand}
      onOpenCourseSwitcher={onOpenCourseSwitcher}
    />
  ) : (
    <section
      className={`wb wb--workshop draft-wb-fallback${focusMode ? " is-focus" : ""}`}
      aria-label={t.draftTitle}
      data-testid="draft-workbench-fallback"
      data-focus={focusMode ? "true" : "false"}
    >
      <section className="pane-center desk-writing" aria-label={messages.workbench.stageAriaLabel}>
        {stage}
      </section>
      <aside
        className="pane-right desk-guide draft-preview-unavailable"
        aria-label={messages.workbench.manualAriaLabel}
        hidden={focusMode}
        data-testid="draft-preview-unavailable"
      >
        <div className="draft-preview-empty-body">
          <div className="draft-preview-empty-card">
            <div className="draft-preview-empty-icon" aria-hidden="true">
              <ShieldAlertIcon size={22} />
            </div>
            <h3>{t.previewUnavailableTitle}</h3>
            <p className="draft-preview-empty-copy">{t.previewUnavailable}</p>
            {diagnosticCount > 0 && (
              <div className="draft-preview-empty-meta">
                <span>{t.diagnostics}</span>
                <span className="draft-diagnostics-count mono">{diagnosticCount}</span>
              </div>
            )}
          </div>
        </div>
      </aside>
    </section>
  );
}
