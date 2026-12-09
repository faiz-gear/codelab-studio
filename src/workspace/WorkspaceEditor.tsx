import { ArcButton } from "../components/arc/ArcButton";
import { lazy, Suspense, useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { CloseIcon, FolderIcon, MoreHorizontalIcon } from "../components/Icons";
import type { ExternalIde, GlobalSettings } from "../core/contracts";
import { formatDomainError, interpolate, type Messages } from "../i18n";
import { editorText, type EditorTab, type WorkspaceEditorSession } from "./editorSession";
import { WorkspaceComparisonDialog } from "./WorkspaceComparison";
import { WorkspaceDialog } from "./WorkspaceDialog";
import { WorkspaceTree } from "./WorkspaceTree";

const MonacoText = lazy(() => import("./MonacoSurface").then((module) => ({ default: module.MonacoTextSurface })));
const MonacoDiff = lazy(() => import("./MonacoSurface").then((module) => ({ default: module.MonacoDiffSurface })));

const EXTERNAL_IDE_STORAGE_KEY = "codelab.externalIde.v1";

const IDES: Record<ExternalIde, string> = {
  vsCode: "VS Code",
  cursor: "Cursor",
  goLand: "GoLand",
  intelliJIdea: "IntelliJ IDEA",
};

function loadSavedIde(): ExternalIde {
  try {
    const saved = window.localStorage.getItem(EXTERNAL_IDE_STORAGE_KEY);
    if (saved && saved in IDES) return saved as ExternalIde;
  } catch {
    // Ignore storage access restrictions.
  }
  return "vsCode";
}

function savePreferredIde(ide: ExternalIde) {
  try {
    window.localStorage.setItem(EXTERNAL_IDE_STORAGE_KEY, ide);
  } catch {
    // Ignore storage access restrictions.
  }
}

export function WorkspaceEditor({
  session, settings, messages, onChangeWorkspace, onRevokeTrust, switching, workspaceActionLabel, workspaceLabel,
}: {
  session: WorkspaceEditorSession;
  settings: GlobalSettings;
  messages: Messages;
  onChangeWorkspace: () => void;
  workspaceActionLabel?: string;
  workspaceLabel?: string;
  onRevokeTrust?: () => void;
  switching: boolean;
}) {
  const state = useSyncExternalStore(session.subscribe, session.snapshot);
  const conflictBanner = useRef<HTMLDivElement>(null);
  const { executionConflict } = state;
  useEffect(() => {
    if (executionConflict > 0) conflictBanner.current?.focus();
  }, [executionConflict]);
  const [treeOpen, setTreeOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [starterCompareOpen, setStarterCompareOpen] = useState(false);
  const [ide, setIde] = useState<ExternalIde>(() => loadSavedIde());
  const [fileForm, setFileForm] = useState<{ rename: string | null; value: string } | null>(null);
  const [closingFile, setClosingFile] = useState<string | null>(null);
  const [comparison, setComparison] = useState<{ left: string; right: string | null } | null>(null);
  const menuWrapRef = useRef<HTMLDivElement>(null);
  const menuTriggerRef = useRef<HTMLButtonElement>(null);
  const menuPopoverRef = useRef<HTMLDivElement>(null);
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
  const hasWorkspaceSection = !workspaceActionLabel || Boolean(onRevokeTrust);

  useEffect(() => {
    if (!menuOpen) return;
    menuPopoverRef.current?.querySelector<HTMLElement>("button:not(:disabled)")?.focus();
    const onPointerDown = (event: MouseEvent) => {
      if (!menuWrapRef.current?.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setMenuOpen(false);
        menuTriggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  function handleMenuKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target instanceof HTMLSelectElement) return;
    if (
      event.key !== "ArrowDown" &&
      event.key !== "ArrowUp" &&
      event.key !== "Home" &&
      event.key !== "End"
    ) {
      return;
    }
    const items = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>(
        "button:not(:disabled), select:not(:disabled)"
      )
    );
    if (items.length === 0) return;
    event.preventDefault();
    const index = items.indexOf(document.activeElement as HTMLElement);
    const next =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? items.length - 1
          : event.key === "ArrowDown"
            ? (index + 1) % items.length
            : index <= 0
              ? items.length - 1
              : index - 1;
    items[next]?.focus();
  }

  useEffect(() => {
    const handleSave = (event: globalThis.KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.key.toLowerCase() !== "s") return;
      event.preventDefault();
      if (!switching && !closingFile && !document.querySelector("dialog[open]")) {
        void session.save();
      }
    };
    window.addEventListener("keydown", handleSave, true);
    return () => window.removeEventListener("keydown", handleSave, true);
  }, [closingFile, session, switching]);

  function chooseComparison(file: EditorTab) {
    if (pickingComparison && comparison && comparison.left !== file.file.path) {
      setComparison({ ...comparison, right: file.file.path });
    }
  }

  async function openFile(filePath: string) {
    const selected = await session.open(filePath);
    const tab = session.snapshot().tabs.find(({ file }) => file.path === selected);
    if (tab) chooseComparison(tab);
  }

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
    <div className="workspace-editor">
      <div className="workspace-header">
        <ArcButton type="button" className="btn btn--ghost btn--xs" aria-expanded={treeOpen} onClick={() => setTreeOpen(!treeOpen)}>
          <FolderIcon size={13} /><span>{t.files}</span>
        </ArcButton>
        <span className="workspace-header-sep" aria-hidden="true" />
        {workspaceLabel && <span className="badge badge--neutral">{workspaceLabel}</span>}
        <span className="mono workspace-root" title={session.workspace.root}>{session.workspace.root}</span>

        <div className="workspace-header-actions">
          {workspaceActionLabel && (
            <ArcButton type="button" className="btn btn--ghost btn--xs" disabled={busy} onClick={onChangeWorkspace}>
              {workspaceActionLabel}
            </ArcButton>
          )}
          {(pickingComparison || comparing) && (
            <ArcButton type="button" className="btn btn--secondary btn--xs" aria-pressed="true"
              onClick={() => setComparison(null)}>
              {t.endCompare}
            </ArcButton>
          )}
          <ArcButton type="button" className={dirty ? "btn btn--primary btn--xs" : "btn btn--ghost btn--xs"}
            aria-keyshortcuts="Meta+S Control+S" disabled={!dirty || busy} onClick={() => void session.save()}>
            {t.save}
          </ArcButton>

          <div ref={menuWrapRef} className="workspace-menu-wrap">
            <ArcButton ref={menuTriggerRef} type="button" className="btn btn--ghost btn--icon btn--xs"
              aria-haspopup="dialog" aria-expanded={menuOpen} aria-label={t.moreActions} title={t.moreActions}
              onClick={() => setMenuOpen((open) => !open)}>
              <MoreHorizontalIcon size={15} />
            </ArcButton>

            {menuOpen && (
              <div ref={menuPopoverRef} className="workspace-menu" role="dialog" aria-label={t.moreActions} onKeyDown={handleMenuKeyDown}>
                <div className="workspace-menu-label">{t.menuFilesSection}</div>
                <ArcButton type="button" variant="ghost" className="workspace-menu-item"
                  disabled={busy}
                  onClick={() => { setMenuOpen(false); setFileForm({ rename: null, value: "" }); }}>
                  <span>{t.newFile}</span>
                </ArcButton>
                <ArcButton type="button" variant="ghost" className="workspace-menu-item"
                  disabled={!active || active.file.kind === "missing" || !!active.unavailable || busy}
                  onClick={() => {
                    setMenuOpen(false);
                    if (path) setFileForm({ rename: path, value: path });
                  }}>
                  <span>{t.rename}</span>
                </ArcButton>
                <ArcButton type="button" variant="ghost" className="workspace-menu-item"
                  disabled={text === null || busy}
                  onClick={() => {
                    setMenuOpen(false);
                    if (pickingComparison || comparing) setComparison(null);
                    else if (path) {
                      setComparison({ left: path, right: null });
                      setTreeOpen(true);
                    }
                  }}>
                  <span>{pickingComparison || comparing ? t.endCompare : t.compare}</span>
                </ArcButton>
                <ArcButton type="button" variant="ghost" className="workspace-menu-item"
                  disabled={busy}
                  onClick={() => { setMenuOpen(false); setStarterCompareOpen(true); }}>
                  <span>{messages.comparison.starterTrigger}</span>
                </ArcButton>

                <div className="workspace-menu-sep" role="separator" />
                <div className="workspace-menu-label">{t.menuIdeSection}</div>
                <div className="workspace-ide">
                  <select aria-label={t.chooseIde} value={ide} onChange={(event) => {
                    const nextIde = event.target.value as ExternalIde;
                    setIde(nextIde);
                    savePreferredIde(nextIde);
                  }}>
                    {Object.entries(IDES).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
                  </select>
                  <ArcButton type="button" className="btn btn--secondary btn--xs"
                    disabled={busy || active?.file.kind === "missing" || !!active?.unavailable}
                    onClick={() => { setMenuOpen(false); void session.openIde(path ?? "", ide); }}>
                    {t.openIde}
                  </ArcButton>
                </div>

                {hasWorkspaceSection && (
                  <>
                    <div className="workspace-menu-sep" role="separator" />
                    <div className="workspace-menu-label">{t.menuWorkspaceSection}</div>
                    {!workspaceActionLabel && (
                      <ArcButton type="button" variant="ghost" className="workspace-menu-item"
                        disabled={busy}
                        onClick={() => { setMenuOpen(false); onChangeWorkspace(); }}>
                        <span>{t.change}</span>
                      </ArcButton>
                    )}
                    {onRevokeTrust && (
                      <ArcButton type="button" variant="ghost"
                        className="workspace-menu-item workspace-menu-item--danger"
                        disabled={busy}
                        onClick={() => { setMenuOpen(false); onRevokeTrust(); }}>
                        <span>{t.revokeTrust}</span>
                      </ArcButton>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </div>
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
          <input aria-label={t.filePath} placeholder={t.filePath} className="mono" required value={fileForm.value}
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

      <div className="workspace-content">
        {treeOpen && <WorkspaceTree session={session} version={state.treeVersion} activePath={path}
          onFile={(filePath) => void openFile(filePath)} messages={t} locale={settings.locale} />}
        <div className="workspace-code">
          {state.tabs.length > 0 && (
            <div className="workspace-tabs" role="tablist" aria-label={t.tabs}>
              {state.tabs.map((tab, index) => {
                const filePath = tab.file.path;
                const selected = filePath === path;
                return (
                  <div className="workspace-tab" key={filePath} role="presentation" data-active={selected}>
                    <ArcButton type="button" role="tab" aria-selected={selected} tabIndex={selected ? 0 : -1}
                      className="mono" title={filePath} onClick={() => selectTab(tab)}
                      onKeyDown={(event) => handleTabKey(event, index)}>
                      <span>{filePath.slice(filePath.lastIndexOf("/") + 1)}</span>
                      {tab.draft !== null && <span className="workspace-draft" role="img" aria-label={t.unsaved} title={t.unsaved} />}
                    </ArcButton>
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
                  <MonacoText tabs={state.tabs} path={path} label={label} settings={settings} readOnly={switching}
                    onEdit={(filePath, value) => session.change(filePath, value)} />
                </Suspense>
              ) : (
                <textarea aria-label={label} className="workspace-fallback mono" value={text} spellCheck={false} readOnly={switching}
                  onChange={(event) => session.change(path, event.target.value)} />
              )}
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
                <ArcButton type="button" className="btn btn--secondary btn--sm" onClick={() => setTreeOpen(true)}>{t.openFile}</ArcButton>
              )}
            </div>
          )}
          {active && <div className="workspace-status" role="status">
            <span className="mono workspace-status-path" title={active.file.path}>{active.file.path}</span>
            {editorText(active) !== null && <span className="workspace-status-message">{active.draft !== null ? t.unsaved : t.saved}</span>}
          </div>}
        </div>
      </div>

      {starterCompareOpen && (
        <WorkspaceComparisonDialog
          session={session}
          settings={settings}
          messages={messages}
          activePath={path}
          close={() => {
            setStarterCompareOpen(false);
            menuTriggerRef.current?.focus();
          }}
        />
      )}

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
