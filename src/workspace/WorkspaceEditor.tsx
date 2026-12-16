import { ArcButton } from "../components/arc/ArcButton";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import type * as MonacoApi from "monaco-editor/editor/editor.api.js";
import { CloseIcon, FolderIcon } from "../components/Icons";
import { Select } from "../components/Select";
import {
  clamp,
  computeTreeBounds,
  DEFAULT_TREE_WIDTH_PX,
} from "../components/workbenchLayout";
import {
  EXTERNAL_IDES,
  type CourseLanguage,
  type ExternalIde,
  type GlobalSettings,
  type UpdateSettingsPatch,
} from "../core/contracts";
import { formatDomainError, interpolate, type Messages } from "../i18n";
import {
  MIN_SELECTION_CHARS,
  normalizeSelectionRect,
  type ActiveSelection,
  type EditorCursorContext,
} from "../tutor/contextRequest";
import { editorText, type EditorTab, type WorkspaceEditorSession } from "./editorSession";
import { WorkspaceComparisonTrigger } from "./WorkspaceComparison";
import { WorkspaceDialog } from "./WorkspaceDialog";
import { WorkspaceTree } from "./WorkspaceTree";

const MonacoText = lazy(() => import("./MonacoSurface").then((module) => ({ default: module.MonacoTextSurface })));
const MonacoDiff = lazy(() => import("./MonacoSurface").then((module) => ({ default: module.MonacoDiffSurface })));

export interface ExternalFileTreeBinding {
  open: boolean;
  onOpen: () => void;
  onToggle: () => void;
  onRegisterOpenHandler?: (handler: ((path: string) => Promise<void>) | null) => void;
}

export function WorkspaceEditor({
  session,
  settings,
  messages,
  onChangeWorkspace,
  onRevokeTrust,
  onOpenRuntimeSettings,
  onUpdateSettings,
  onFileTreeOpen,
  externalFileTree,
  switching,
  workspaceActionLabel,
  workspaceLabel,
  tutorOpen = false,
  hideChrome = false,
  extraControls,
  editorOverlay,
  sidePanel,
  fallbackTextareaRef,
  onEditorReady,
  onSelectionChange,
  onCursorContextChange,
}: {
  session: WorkspaceEditorSession;
  settings: GlobalSettings;
  messages: Messages;
  onChangeWorkspace: () => void;
  workspaceActionLabel?: string;
  workspaceLabel?: string;
  onRevokeTrust?: () => void;
  onOpenRuntimeSettings?: (trigger: HTMLElement, language?: CourseLanguage) => void;
  onUpdateSettings?: (patch: UpdateSettingsPatch) => void;
  onFileTreeOpen?: () => void;
  externalFileTree?: ExternalFileTreeBinding;
  switching: boolean;
  tutorOpen?: boolean;
  hideChrome?: boolean;
  extraControls?: ReactNode;
  editorOverlay?: ReactNode;
  sidePanel?: ReactNode;
  fallbackTextareaRef?: RefObject<HTMLTextAreaElement | null>;
  onEditorReady?: (editor: MonacoApi.editor.IStandaloneCodeEditor | null) => void;
  onSelectionChange?: (selection: ActiveSelection | null) => void;
  onCursorContextChange?: (context: EditorCursorContext) => void;
}) {
  const state = useSyncExternalStore(session.subscribe, session.snapshot);
  const { status: languageStatus } = useSyncExternalStore(session.language.subscribe, session.language.snapshot);
  const conflictBanner = useRef<HTMLDivElement>(null);
  const { executionConflict } = state;
  useEffect(() => {
    if (executionConflict > 0) conflictBanner.current?.focus();
  }, [executionConflict]);
  const [treeOpen, setTreeOpen] = useState(false);
  const [treeWidthPx, setTreeWidthPx] = useState<number | null>(null);
  const [treeDragging, setTreeDragging] = useState(false);
  const [contentWidth, setContentWidth] = useState(900);
  const contentRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const node = contentRef.current;
    if (!node) return;
    const sync = () => {
      const width = node.getBoundingClientRect().width;
      if (width > 0) setContentWidth(width);
    };
    sync();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(sync);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const treeBounds = computeTreeBounds(contentWidth);
  const effectiveTreeWidthPx =
    treeWidthPx !== null
      ? clamp(treeWidthPx, treeBounds.minPx, treeBounds.maxPx)
      : DEFAULT_TREE_WIDTH_PX;

  const clampTreeWidth = useCallback((clientX: number): number | null => {
    const node = contentRef.current;
    if (!node) return null;
    const rect = node.getBoundingClientRect();
    const bounds = computeTreeBounds(rect.width || 900);
    return clamp(Math.round(clientX - rect.left), bounds.minPx, bounds.maxPx);
  }, []);

  const handleTreeSplitterMouseDown = (event: React.MouseEvent<HTMLDivElement>) => {
    event.preventDefault();
    setTreeDragging(true);
    const handleMove = (moveEvent: MouseEvent) => {
      const next = clampTreeWidth(moveEvent.clientX);
      if (next !== null) setTreeWidthPx(next);
    };
    const handleUp = () => {
      setTreeDragging(false);
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", handleUp);
    };
    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", handleUp);
  };

  const handleTreeSplitterKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const bounds = computeTreeBounds(contentRef.current?.getBoundingClientRect().width || contentWidth);
    const current = treeWidthPx ?? DEFAULT_TREE_WIDTH_PX;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      setTreeWidthPx(clamp(current - 16, bounds.minPx, bounds.maxPx));
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      setTreeWidthPx(clamp(current + 16, bounds.minPx, bounds.maxPx));
    } else if (event.key === "Home" || event.key === "Enter") {
      event.preventDefault();
      setTreeWidthPx(null);
    }
  };
  const [lastTutorOpen, setLastTutorOpen] = useState(tutorOpen);
  if (tutorOpen !== lastTutorOpen) {
    setLastTutorOpen(tutorOpen);
    // At 1280px-1360px, collapse the file tree when the docked AI drawer opens so the editor keeps ample width.
    if (
      tutorOpen &&
      typeof window !== "undefined" &&
      window.innerWidth >= 1280 &&
      window.innerWidth <= 1360
    ) {
      setTreeOpen(false);
    }
  }
  useEffect(() => {
    if (!tutorOpen || typeof window === "undefined") return;
    const handleResize = () => {
      if (window.innerWidth >= 1280 && window.innerWidth <= 1360) {
        setTreeOpen(false);
      }
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [tutorOpen]);

  const [ide, setIde] = useState<ExternalIde>(settings.preferredIde);
  const [syncedPreferredIde, setSyncedPreferredIde] = useState<ExternalIde>(settings.preferredIde);
  if (syncedPreferredIde !== settings.preferredIde) {
    setSyncedPreferredIde(settings.preferredIde);
    setIde(settings.preferredIde);
  }

  function openFileTree() {
    if (externalFileTree) {
      if (!externalFileTree.open) {
        externalFileTree.onOpen();
        onFileTreeOpen?.();
      }
      return;
    }
    if (!treeOpen) {
      setTreeOpen(true);
      onFileTreeOpen?.();
    }
  }

  function toggleFileTree() {
    if (externalFileTree) {
      if (!externalFileTree.open) onFileTreeOpen?.();
      externalFileTree.onToggle();
      return;
    }
    if (treeOpen) {
      setTreeOpen(false);
    } else {
      openFileTree();
    }
  }
  const [fileForm, setFileForm] = useState<{ rename: string | null; value: string } | null>(null);
  const [closingFile, setClosingFile] = useState<string | null>(null);
  const [comparison, setComparison] = useState<{ left: string; right: string | null } | null>(null);
  const t = messages.workspace;
  const active = state.tabs.find(({ file }) => file.path === state.activePath);
  const path = active?.file.path ?? null;
  const conflicted = active?.conflict ? active : state.tabs.find((tab) => tab.conflict);
  const dirty = state.tabs.some((tab) => tab.draft !== null);
  const text = active ? editorText(active) : null;
  const busy = state.busy || switching;
  const leftTab = state.tabs.find(({ file }) => file.path === comparison?.left);
  const rightTab = state.tabs.find(({ file }) => file.path === comparison?.right);
  const left = leftTab ? editorText(leftTab) : null;
  const right = rightTab ? editorText(rightTab) : null;
  const comparing = Boolean(leftTab && rightTab && comparison?.right);
  const pickingComparison = Boolean(leftTab && !comparison?.right);
  const label = interpolate(t.editFile, { path: path ?? "" });
  const useMonaco = typeof ResizeObserver !== "undefined";

  const lastFallbackSelectionRef = useRef<string | null>(null);

  useEffect(() => {
    lastFallbackSelectionRef.current = null;
    onCursorContextChange?.({ filePath: path, startLine: null, endLine: null });
    onSelectionChange?.(null);
  }, [onCursorContextChange, onSelectionChange, path]);

  function syncFallbackSelection(el: HTMLTextAreaElement) {
    if (!path) return;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    const selectionKey = end > start ? `${path}:${start}:${end}` : null;
    if (selectionKey === lastFallbackSelectionRef.current) return;
    lastFallbackSelectionRef.current = selectionKey;
    const lineOf = (offset: number) => el.value.slice(0, offset).split("\n").length;
    const startLine = lineOf(Math.min(start, end));
    const endLine = lineOf(Math.max(start, end));
    onCursorContextChange?.({ filePath: path, startLine, endLine });
    if (end <= start) {
      onSelectionChange?.(null);
      return;
    }
    const selected = el.value.slice(start, end).trim();
    if (selected.length < MIN_SELECTION_CHARS) {
      onSelectionChange?.(null);
      return;
    }
    onSelectionChange?.({
      zone: "editor",
      text: selected,
      rect: normalizeSelectionRect(el.getBoundingClientRect(), el),
      filePath: path,
      startLine,
      endLine,
    });
  }

  useEffect(() => {
    const handleSave = (event: globalThis.KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.key.toLowerCase() !== "s") return;
      event.preventDefault();
      if (!switching && !closingFile && !document.querySelector("dialog[open], .modal-scrim")) {
        void session.save();
      }
    };
    window.addEventListener("keydown", handleSave, true);
    return () => window.removeEventListener("keydown", handleSave, true);
  }, [closingFile, session, switching]);

  const chooseComparison = useCallback(
    (file: EditorTab) => {
      if (pickingComparison && comparison && comparison.left !== file.file.path) {
        setComparison({ ...comparison, right: file.file.path });
      }
    },
    [comparison, pickingComparison]
  );

  const openFile = useCallback(
    async (filePath: string) => {
      const selected = await session.open(filePath);
      const tab = session.snapshot().tabs.find(({ file }) => file.path === selected);
      if (tab) chooseComparison(tab);
    },
    [chooseComparison, session]
  );

  const registerExternalOpen = externalFileTree?.onRegisterOpenHandler;
  useEffect(() => {
    if (!registerExternalOpen) return;
    registerExternalOpen(openFile);
    return () => registerExternalOpen(null);
  }, [openFile, registerExternalOpen]);

  function selectTab(tab: EditorTab) {
    if (!pickingComparison) setComparison(null);
    session.select(tab.file.path);
    chooseComparison(tab);
  }

  function closeTab(filePath: string) {
    if (comparison?.left === filePath || comparison?.right === filePath) setComparison(null);
    session.close(filePath);
    setClosingFile(null);
  }

  function handleTabKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const { length } = state.tabs;
    const next = event.key === "ArrowLeft" ? (index - 1 + length) % length
      : event.key === "ArrowRight" ? (index + 1) % length
      : event.key === "Home" ? 0 : event.key === "End" ? length - 1 : null;
    if (next === null) return;
    event.preventDefault();
    selectTab(state.tabs[next]);
    event.currentTarget.closest('[role="tablist"]')?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
  }

  return (
    <div className="workspace-editor" data-guided-compact={hideChrome ? "true" : undefined}>
      <div className="workspace-location" hidden={hideChrome}>
        {workspaceLabel && <span className="badge badge--neutral">{workspaceLabel}</span>}
        <span className="mono workspace-root" title={session.workspace.root}>{session.workspace.root}</span>
        <ArcButton type="button" className="btn btn--ghost btn--xs" disabled={busy} onClick={onChangeWorkspace}>{workspaceActionLabel ?? t.change}</ArcButton>
        {onRevokeTrust && <ArcButton type="button" className="btn btn--ghost btn--xs" disabled={busy} onClick={onRevokeTrust}>{t.revokeTrust}</ArcButton>}
      </div>
      <div className="workspace-controls" hidden={hideChrome}>
        {!externalFileTree && (
          <ArcButton type="button" className="btn btn--ghost btn--xs" aria-expanded={treeOpen} onClick={toggleFileTree}>
            <FolderIcon />{t.files}
          </ArcButton>
        )}
        <ArcButton type="button" className="btn btn--ghost btn--xs" disabled={busy} onClick={() => setFileForm({ rename: null, value: "" })}>{t.newFile}</ArcButton>
        <ArcButton type="button" className="btn btn--ghost btn--xs" disabled={!active || active.file.kind === "missing" || !!active.unavailable || busy}
          onClick={() => path && setFileForm({ rename: path, value: path })}>{t.rename}</ArcButton>
        <ArcButton type="button" className="btn btn--ghost btn--xs" disabled={text === null || busy}
          aria-pressed={pickingComparison || comparing}
          onClick={() => {
            if (pickingComparison || comparing) setComparison(null);
            else if (path) {
              setComparison({ left: path, right: null });
              openFileTree();
            }
          }}>{pickingComparison || comparing ? t.endCompare : t.compare}</ArcButton>
        <WorkspaceComparisonTrigger session={session} settings={settings} messages={messages}
          activePath={path} disabled={busy} />
        {extraControls}
        <div className="workspace-controls-spacer" />
        <div className="workspace-ide">
          <Select<ExternalIde>
            size="sm"
            className="workspace-ide-select"
            aria-label={t.chooseIde}
            value={ide}
            options={EXTERNAL_IDES.map((item) => ({ value: item.id, label: item.label }))}
            onChange={(nextIde) => {
              setIde(nextIde);
              onUpdateSettings?.({ preferredIde: nextIde });
            }}
          />
          <ArcButton type="button" className="btn btn--ghost btn--xs" disabled={busy || active?.file.kind === "missing" || !!active?.unavailable}
            onClick={() => void session.openIde(path ?? "", ide)}>{t.openIde}</ArcButton>
        </div>
        <ArcButton type="button" className={dirty ? "btn btn--primary btn--xs" : "btn btn--secondary btn--xs"} aria-keyshortcuts="Meta+S Control+S"
          disabled={!dirty || busy} onClick={() => void session.save()}>{t.save}</ArcButton>
      </div>

      {fileForm && (
        <form className="workspace-file-form" onSubmit={async (event) => {
          event.preventDefault();
          const done = fileForm.rename
            ? await session.rename(fileForm.rename, fileForm.value)
            : await session.create(fileForm.value);
          if (done) {
            setFileForm(null);
            setComparison(null);
          }
        }}>
          <input aria-label={t.filePath} placeholder={t.filePath} className="text-input text-input--sm mono" required value={fileForm.value}
            onChange={(event) => setFileForm({ ...fileForm, value: event.target.value })} />
          <ArcButton className="btn btn--primary btn--xs" disabled={busy} type="submit">{fileForm.rename ? t.rename : t.newFile}</ArcButton>
          <ArcButton className="btn btn--ghost btn--xs" type="button" disabled={busy} onClick={() => setFileForm(null)}>{t.cancel}</ArcButton>
        </form>
      )}

      {state.error && <p className="workspace-error" role="alert">{formatDomainError(state.error, settings.locale)}</p>}
      {active?.unavailable && <p className="workspace-error" role="alert">{formatDomainError(active.unavailable, settings.locale)}</p>}
      {conflicted?.conflict && (
        <div ref={conflictBanner} className="workspace-conflict" role="region" tabIndex={-1} aria-label={t.changedOnDisk}>
          <div role="status">
            <strong>{conflicted.conflict.kind === "missing" ? t.deletedOnDisk : t.changedOnDisk}</strong>
            <span className="mono">{conflicted.file.path}</span>
          </div>
          <ArcButton type="button" className="btn btn--secondary btn--xs" onClick={() => session.resolveConflict(conflicted.file.path, true)}>{t.loadDisk}</ArcButton>
          <ArcButton type="button" className="btn btn--ghost btn--xs" onClick={() => session.resolveConflict(conflicted.file.path, false)}>{t.keepDraft}</ArcButton>
        </div>
      )}

      <div
        ref={contentRef}
        className={`workspace-content${treeDragging ? " is-resizing" : ""}`}
        style={
          treeWidthPx !== null
            ? ({ "--tree-width": `${effectiveTreeWidthPx}px` } as CSSProperties)
            : undefined
        }
      >
        {!externalFileTree && treeOpen && (
          <>
            <WorkspaceTree session={session} version={state.treeVersion} activePath={path}
              onFile={(filePath) => void openFile(filePath)} messages={t} locale={settings.locale} />
            <div
              className={`split-x split-x--tree${treeDragging ? " is-drag" : ""}`}
              role="separator"
              aria-orientation="vertical"
              aria-label={messages.workbench.treeSplitterAriaLabel}
              aria-valuenow={effectiveTreeWidthPx}
              aria-valuemin={treeBounds.minPx}
              aria-valuemax={treeBounds.maxPx}
              tabIndex={0}
              title={messages.workbench.treeSplitterTitle}
              data-testid="file-tree-splitter"
              onMouseDown={handleTreeSplitterMouseDown}
              onDoubleClick={() => setTreeWidthPx(null)}
              onKeyDown={handleTreeSplitterKeyDown}
            />
          </>
        )}
        <div className="workspace-code">
          {state.tabs.length > 0 && (
            <div className="workspace-tabs" role="tablist" aria-label={t.tabs}>
              {state.tabs.map((tab, index) => {
                const filePath = tab.file.path;
                const selected = filePath === path;
                return (
                  <div className="workspace-tab" key={filePath} role="presentation" data-active={selected}>
                    <button type="button" role="tab" aria-selected={selected} tabIndex={selected ? 0 : -1}
                      className="mono" title={filePath} onClick={() => selectTab(tab)}
                      onKeyDown={(event) => handleTabKey(event, index)}>
                      <span>{filePath.slice(filePath.lastIndexOf("/") + 1)}</span>
                      {tab.draft !== null && <span className="workspace-draft" role="img" aria-label={t.unsaved} title={t.unsaved} />}
                    </button>
                    <ArcButton className="btn btn--ghost btn--icon btn--xs" type="button" disabled={busy}
                      aria-label={interpolate(t.closeTab, { path: filePath })}
                      onClick={() => tab.draft !== null ? setClosingFile(filePath) : closeTab(filePath)}><CloseIcon size={12} /></ArcButton>
                  </div>
                );
              })}
            </div>
          )}

          {pickingComparison && <p className="workspace-comparison-message" role="status">{t.pickComparison}</p>}
          {comparing && leftTab && rightTab && (
            <div className="workspace-diff" role="region" aria-label={interpolate(t.comparisonName, { left: leftTab.file.path, right: rightTab.file.path })}>
              <div className="workspace-diff-head mono"><span>{leftTab.file.path}</span><span>{rightTab.file.path}</span></div>
              {left !== null && right !== null ? (
                useMonaco ? <Suspense fallback={<p className="workspace-empty">{t.loading}</p>}>
                  <MonacoDiff left={left} right={right} leftPath={leftTab.file.path} rightPath={rightTab.file.path} settings={settings} />
                </Suspense> : <div className="workspace-diff-head"><pre>{left}</pre><pre>{right}</pre></div>
              ) : <p className="workspace-empty">{t.comparisonUnavailable}</p>}
            </div>
          )}
          {text !== null && path !== null && (
            <div className="workspace-text-editor" hidden={comparing} role="tabpanel">
              {useMonaco ? (
                <Suspense fallback={<p className="workspace-empty" role="status">{t.loading}</p>}>
                  <MonacoText tabs={state.tabs} path={path} label={label} settings={settings} readOnly={switching} languageSession={session.language}
                    onEditorReady={onEditorReady}
                    onEdit={(filePath, value) => session.change(filePath, value)}
                    onSelectionChange={onSelectionChange}
                    onCursorLinesChange={(range) =>
                      onCursorContextChange?.({
                        filePath: path,
                        startLine: range?.startLine ?? null,
                        endLine: range?.endLine ?? null,
                      })
                    } />
                </Suspense>
              ) : (
                <textarea ref={fallbackTextareaRef} aria-label={label} className="workspace-fallback mono" value={text} spellCheck={false} readOnly={switching}
                  onChange={(event) => session.change(path, event.target.value)}
                  onMouseDown={() => {
                    lastFallbackSelectionRef.current = null;
                  }}
                  onSelect={(event) => syncFallbackSelection(event.currentTarget)}
                  onMouseUp={(event) => syncFallbackSelection(event.currentTarget)}
                  onKeyUp={(event) => {
                    if (event.key !== "Escape") syncFallbackSelection(event.currentTarget);
                  }}
                  onScroll={() => onSelectionChange?.(null)} />
              )}
              {!comparing && editorOverlay}
            </div>
          )}
          {!comparing && text === null && (
            <div className="workspace-empty">
              {active ? (
                <>
                  <strong>{active.file.kind === "tooLarge" ? t.tooLarge : active.file.kind === "binary" ? t.binary : t.missing}</strong>
                  <span className="mono">{active.file.path}</span>
                  {active.file.kind !== "missing" && <span className="mono">{interpolate(t.bytes, { size: active.file.sizeBytes })}</span>}
                </>
              ) : (
                <ArcButton type="button" className="btn btn--secondary btn--sm" onClick={openFileTree}>{t.openFile}</ArcButton>
              )}
            </div>
          )}
          {active && <div className="workspace-status" role="status">
            <span className="mono workspace-status-path" title={active.file.path}>{active.file.path}</span>
            {editorText(active) !== null && <span className="workspace-status-message">{active.draft !== null ? t.unsaved : t.saved}</span>}
            {languageStatus && onOpenRuntimeSettings && (
              <ArcButton type="button" className="btn btn--ghost btn--xs workspace-language-status"
                onClick={(event) => onOpenRuntimeSettings(event.currentTarget, languageStatus.language)}>
                {interpolate(t.languageStatus[languageStatus.status], { language: languageStatus.language })}
              </ArcButton>
            )}
          </div>}
        </div>
        {sidePanel}
      </div>

      {closingFile && (
        <WorkspaceDialog title={t.closeTitle} detail={<span className="mono">{closingFile}</span>} cancel={t.cancel} busy={busy}
          onCancel={() => setClosingFile(null)}>
          <ArcButton type="button" className="btn btn--secondary btn--sm" disabled={busy} onClick={() => closeTab(closingFile)}>{t.discard}</ArcButton>
          <ArcButton type="button" className="btn btn--primary btn--sm" disabled={busy} onClick={async () => {
            if (await session.save(closingFile)) closeTab(closingFile);
            else setClosingFile(null);
          }}>{t.saveAndClose}</ArcButton>
        </WorkspaceDialog>
      )}
    </div>
  );
}
