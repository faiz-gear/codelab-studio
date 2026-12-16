import { lazy, Suspense, useEffect, useId, useState } from "react";
import { ArcButton } from "../components/arc/ArcButton";
import { CloseIcon } from "../components/Icons";
import { Select } from "../components/Select";
import { StudioGlyph } from "../components/studio/StudioMarks";
import type { GlobalSettings } from "../core/contracts";
import { formatDomainError, interpolate, type Messages } from "../i18n";
import { domainError, type ComparisonReview, type WorkspaceEditorSession } from "./editorSession";

const MonacoDiff = lazy(() =>
  import("./MonacoSurface").then((module) => ({ default: module.MonacoDiffSurface }))
);

export type InlineComparisonMode = "reference" | "starter";

export interface WorkspaceInlineDiffProps {
  mode: InlineComparisonMode;
  session: WorkspaceEditorSession;
  settings: GlobalSettings;
  messages: Messages;
  chapterId?: string;
  activePath?: string | null;
  onClose: (options?: { focusEditor?: boolean }) => void;
}

export function WorkspaceInlineDiff({
  mode,
  session,
  settings,
  messages,
  chapterId,
  activePath,
  onClose,
}: WorkspaceInlineDiffProps) {
  const starter = mode === "starter";
  const [reviews, setReviews] = useState<ComparisonReview[]>([]);
  const [paths, setPaths] = useState<string[] | null>(() =>
    !starter && !chapterId ? [] : null
  );
  const [path, setPath] = useState("");
  const [starterReview, setStarterReview] = useState<ComparisonReview>();
  const [error, setError] = useState<string>();
  const [readyPath, setReadyPath] = useState("");
  const [stale, setStale] = useState(false);
  const [applying, setApplying] = useState(false);
  const [reloadSeq, setReloadSeq] = useState(0);
  const pickerId = useId();

  const { comparison: t, workspace: w } = messages;
  const targetLabel = starter ? t.starter : t.referenceTitle;

  const triggerReload = () => {
    setReviews([]);
    setPaths(!starter && !chapterId ? [] : null);
    setPath("");
    setStarterReview(undefined);
    setError(undefined);
    setReadyPath("");
    setStale(false);
    setReloadSeq((n) => n + 1);
  };

  useEffect(() => {
    let active = true;

    const failed = (err: unknown) => {
      if (active) setError(formatDomainError(domainError(err), settings.locale));
    };

    if (starter) {
      void session.listStarterFiles().then((files) => {
        if (!active) return;
        setPaths(files);
        if (activePath && files.includes(activePath)) {
          setPath(activePath);
        } else if (files.length > 0) {
          setPath(files[0]);
        }
      }, failed);
    } else if (chapterId) {
      void session.previewChapterSolution(chapterId).then((files) => {
        if (!active) return;
        setReviews(files);
        const filePaths = files.map(({ comparison }) => comparison.current.path);
        setPaths(filePaths);
        setPath(
          activePath && filePaths.includes(activePath)
            ? activePath
            : (filePaths[0] ?? "")
        );
      }, failed);
    }

    return () => {
      active = false;
    };
  }, [activePath, chapterId, reloadSeq, session, settings.locale, starter]);

  useEffect(() => {
    if (!starter || !path) return;
    let active = true;
    void session.previewStarterFile(path).then(
      (file) => {
        if (active) setStarterReview(file);
      },
      (err: unknown) => {
        if (active) setError(formatDomainError(domainError(err), settings.locale));
      }
    );
    return () => {
      active = false;
    };
  }, [path, reloadSeq, session, settings.locale, starter]);

  // Escape exits inline diff back to editor without collapsing Focus Mode; yields to open overlays/listboxes.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing || event.defaultPrevented || event.key !== "Escape") {
        return;
      }
      if (
        document.querySelector(
          'dialog[open], .modal-scrim, .command-palette-scrim, .preflight-popover, [role="listbox"]'
        )
      ) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      onClose({ focusEditor: true });
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [onClose]);

  const review = starter
    ? starterReview
    : reviews.find(({ comparison }) => comparison.current.path === path);
  const compared = review?.comparison.current.path === path ? review : undefined;
  const file = compared?.comparison.current;
  const original = compared?.draft ?? (file?.kind === "text" ? file.text : "");
  const useMonaco = typeof ResizeObserver !== "undefined";
  const canApply = Boolean(
    file && !applying && !stale && !error && (!useMonaco || readyPath === path)
  );

  async function apply() {
    if (!compared || !canApply) return;
    setApplying(true);
    const outcome = await session.applyComparison(compared);
    setApplying(false);
    if (outcome === "stale") {
      setStale(true);
    } else if (outcome === "conflict") {
      onClose({ focusEditor: false });
    } else if (!starter && outcome === "applied" && reviews.length > 1) {
      const remaining = reviews.filter(({ comparison }) => comparison.current.path !== path);
      const remainingPaths = remaining.map(({ comparison }) => comparison.current.path);
      setReadyPath("");
      setReviews(remaining);
      setPaths(remainingPaths);
      setPath(remainingPaths[0] ?? "");
    } else if (outcome === "applied") {
      onClose({ focusEditor: true });
    }
  }

  return (
    <div
      className="inline-diff-view"
      data-testid="inline-diff-view"
      data-mode={mode}
      role="region"
      aria-label={interpolate(t.inlineRegionLabel, {
        source: t.myCode,
        target: targetLabel,
      })}
    >
      <div className="compare-head inline-diff-header" data-testid="inline-diff-header">
        <div className="inline-diff-direction">
          <span className="inline-diff-side">{t.myCode}</span>
          <StudioGlyph name="arrow" size={14} />
          <strong className="inline-diff-target">{targetLabel}</strong>
          {compared && file && (
            compared.draft !== null ? (
              <span className="badge badge--neutral inline-diff-note">{t.draft}</span>
            ) : file.kind === "missing" ? (
              <span className="badge badge--neutral inline-diff-note">{w.missing}</span>
            ) : null
          )}
        </div>

        {paths && paths.length > 0 && (
          <div className="inline-diff-picker">
            <label htmlFor={pickerId} className="sr-only">
              {t.chooseFile}
            </label>
            <Select
              id={pickerId}
              size="sm"
              mono
              className="inline-diff-select"
              aria-label={t.chooseFile}
              value={path}
              disabled={applying}
              placeholder={starter ? t.selectFile : undefined}
              options={paths.map((item) => ({ value: item, label: item }))}
              onChange={(nextPath) => {
                setReadyPath("");
                setPath(nextPath);
                setStarterReview(undefined);
                setError(undefined);
                setStale(false);
              }}
            />
          </div>
        )}

        <div className="inline-diff-actions">
          <ArcButton
            type="button"
            className="btn btn--primary btn--xs"
            data-testid="inline-diff-merge"
            disabled={!canApply}
            title={t.replaceFile}
            onClick={() => void apply()}
          >
            {starter ? t.restoreIntoCurrent : t.mergeIntoCurrent}
          </ArcButton>
          <ArcButton
            type="button"
            className="btn btn--ghost btn--xs"
            data-testid="inline-diff-back"
            disabled={applying}
            onClick={() => onClose({ focusEditor: true })}
          >
            <CloseIcon size={13} />
            <span>{t.backToEditor}</span>
          </ArcButton>
        </div>
      </div>

      {error && (
        <p className="workspace-error" role="alert">
          {error}
        </p>
      )}
      {stale && (
        <div className="workspace-error inline-diff-stale" role="alert">
          <span>{t.stale}</span>
          <ArcButton
            type="button"
            className="btn btn--secondary btn--xs"
            onClick={triggerReload}
          >
            {t.reloadDiff}
          </ArcButton>
        </div>
      )}

      {!error && (!paths || (path && !file)) && (
        <p className="workspace-empty" role="status">
          {w.loading}
        </p>
      )}
      {paths?.length === 0 && (
        <p className="workspace-empty">{starter ? t.starterEmpty : t.referenceEmpty}</p>
      )}

      {compared && file && (
        <div className="workspace-diff inline-diff-surface">
          {useMonaco ? (
            <Suspense fallback={<p className="workspace-empty" role="status">{w.loading}</p>}>
              <MonacoDiff
                left={original}
                right={compared.comparison.proposed}
                leftPath={path}
                rightPath={path}
                leftLabel={t.myCode}
                rightLabel={targetLabel}
                settings={settings}
                showWhitespace
                onReady={setReadyPath}
              />
            </Suspense>
          ) : (
            <div className="workspace-diff-head mono">
              <pre>{original}</pre>
              <pre>{compared.comparison.proposed}</pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
