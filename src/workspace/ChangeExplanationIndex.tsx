import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import {
  BookOpenIcon,
  ChevronRightIcon,
  CloseIcon,
  FileCodeIcon,
} from "../components/Icons";
import { interpolate, type Messages } from "../i18n";
import type {
  ChangeExplanationFileGroup,
  ResolvedChangeExplanation,
} from "./changeExplanations";
import { formatLineRange } from "./referenceRange";

function focusIndexPanel(
  panel: HTMLElement | null,
  closeButton: HTMLButtonElement | null
) {
  if (!panel) return;
  const focusTarget =
    panel.querySelector<HTMLElement>(
      '.change-explanation-item[aria-current="true"]'
    ) ??
    panel.querySelector<HTMLElement>(".change-explanation-item") ??
    closeButton;
  focusTarget?.focus({ preventScroll: true });
}

export interface ChangeExplanationIndexProps {
  open: boolean;
  groups: readonly ChangeExplanationFileGroup[];
  selectedId: string | null;
  focusRequestSeq?: number;
  messages: Messages;
  triggerRef?: RefObject<HTMLButtonElement | null>;
  onSelectEntry: (entry: ResolvedChangeExplanation) => void;
  onGoToCode: (entry: ResolvedChangeExplanation) => void;
  onFocusInlineNote: (entry: ResolvedChangeExplanation) => void;
  onClose: () => void;
}

export function ChangeExplanationIndex({
  open,
  groups,
  selectedId,
  focusRequestSeq = 0,
  messages,
  triggerRef,
  onSelectEntry,
  onGoToCode,
  onFocusInlineNote,
  onClose,
}: ChangeExplanationIndexProps) {
  const panelRef = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const lastFocusRequestSeqRef = useRef(focusRequestSeq);
  const titleId = useId();
  const detailTitleId = useId();
  const t = messages.changeExplanations;

  const flatEntries = groups.flatMap((group) => group.entries);
  const selected =
    flatEntries.find((entry) => entry.explanation.id === selectedId) ??
    flatEntries[0] ??
    null;

  const restoreFocusToOpener = useCallback(() => {
    const target = triggerRef?.current ?? previousFocusRef.current;
    if (target && target.isConnected) {
      target.focus();
    }
  }, [triggerRef]);

  const closeAndRestoreFocus = useCallback(() => {
    onClose();
    requestAnimationFrame(() => restoreFocusToOpener());
  }, [onClose, restoreFocusToOpener]);

  // Isolated focus capture & initial focus lifecycle when index opens
  useEffect(() => {
    if (!open) return;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    focusIndexPanel(panelRef.current, closeButtonRef.current);
  }, [open]);

  // Refocus the panel when explicitly requested while already open (e.g. inline popover "Resulting behavior")
  useEffect(() => {
    if (
      !open ||
      focusRequestSeq === 0 ||
      focusRequestSeq === lastFocusRequestSeqRef.current
    ) {
      return;
    }
    lastFocusRequestSeqRef.current = focusRequestSeq;
    focusIndexPanel(panelRef.current, closeButtonRef.current);
  }, [focusRequestSeq, open]);

  // Escape inside the index dismisses the index and restores focus to the trigger
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const panel = panelRef.current;
      if (!panel || !panel.contains(document.activeElement)) return;
      event.preventDefault();
      event.stopPropagation();
      closeAndRestoreFocus();
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [closeAndRestoreFocus, open]);

  if (!open) return null;

  return (
    <aside
      ref={panelRef}
      className="change-explanation-index"
      aria-labelledby={titleId}
      data-testid="explain-changes-index"
    >
      <header className="change-explanation-index-header">
        <div className="change-explanation-index-title-row">
          <h2 id={titleId}>
            <BookOpenIcon size={14} />
            <span>{t.indexTitle}</span>
          </h2>
          <button
            ref={closeButtonRef}
            type="button"
            className="btn btn--ghost btn--icon btn--xs"
            aria-label={t.closeIndex}
            title={t.closeIndex}
            data-testid="explain-changes-close"
            onClick={closeAndRestoreFocus}
          >
            <CloseIcon size={13} />
          </button>
        </div>
        <p className="change-explanation-index-subtitle">
          {flatEntries.length > 0 ? (
            <span className="mono">
              {interpolate(t.summaryCount, {
                changes: interpolate(
                  flatEntries.length === 1
                    ? t.summaryChangeOne
                    : t.summaryChangeOther,
                  { count: flatEntries.length }
                ),
                files: interpolate(
                  groups.length === 1 ? t.summaryFileOne : t.summaryFileOther,
                  { count: groups.length }
                ),
              })}
            </span>
          ) : (
            t.indexSubtitle
          )}
        </p>
      </header>

      <div className="change-explanation-index-body">
        <nav
          className="change-explanation-groups"
          aria-label={t.groupedByFileAria}
          data-testid="explain-changes-groups"
        >
          {groups.map((group) => (
            <section
              className="change-explanation-group"
              key={group.path}
              data-testid={`explain-changes-group-${group.path}`}
            >
              <h3 className="change-explanation-file-heading">
                <FileCodeIcon size={12} />
                <span className="mono" title={group.path}>
                  {group.path}
                </span>
              </h3>
              <ul>
                {group.entries.map((entry) => {
                  const isCurrent =
                    selected?.explanation.id === entry.explanation.id;
                  return (
                    <li key={entry.explanation.id}>
                      <button
                        type="button"
                        className="change-explanation-item"
                        data-testid={`explain-change-item-${entry.explanation.id}`}
                        aria-current={isCurrent ? "true" : undefined}
                        onClick={() => onSelectEntry(entry)}
                      >
                        <span className="change-explanation-item-title">
                          {entry.explanation.title}
                        </span>
                        <span className="mono change-explanation-item-range">
                          {entry.fileMissing
                            ? t.fileMissingBadge
                            : formatLineRange(entry.startLine, entry.endLine)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          {groups.length === 0 && (
            <p
              className="change-explanation-empty"
              data-testid="explain-changes-empty"
            >
              {t.emptyOverlapping}
            </p>
          )}
        </nav>

        {selected && (
          <section
            className="change-explanation-detail"
            aria-labelledby={detailTitleId}
            data-testid="explain-changes-detail"
          >
            <div className="change-explanation-detail-meta">
              <h3 id={detailTitleId}>{selected.explanation.title}</h3>
              <span className="mono change-explanation-detail-source">
                {selected.explanation.target.file} ·{" "}
                {interpolate(t.referenceRangeLabel, {
                  range: formatLineRange(
                    selected.explanation.target.startLine,
                    selected.explanation.target.endLine
                  ),
                })}
              </span>
            </div>
            <div className="change-explanation-behavior">
              <h4>{t.resultingBehaviorLabel}</h4>
              <p data-testid="explain-changes-resulting-behavior">
                {selected.explanation.resultingBehavior}
              </p>
            </div>
            {selected.fileMissing && (
              <p className="change-explanation-missing-hint">
                {t.fileMissingHint}
              </p>
            )}
            <div className="change-explanation-detail-actions">
              <button
                type="button"
                className="btn btn--secondary btn--xs"
                disabled={selected.fileMissing}
                data-testid="explain-changes-go-to-code"
                onClick={() => onGoToCode(selected)}
              >
                {t.goToCode}
              </button>
              <button
                type="button"
                className="btn btn--ghost btn--xs"
                disabled={selected.fileMissing}
                data-testid="explain-changes-focus-inline"
                onClick={() => onFocusInlineNote(selected)}
              >
                <span>{t.focusInlineNote}</span>
                <ChevronRightIcon size={12} />
              </button>
            </div>
          </section>
        )}
      </div>

      <p className="change-explanation-keys">
        <kbd>Alt</kbd> <kbd>Shift</kbd> <kbd>N</kbd> {t.shortcutHint}
      </p>
    </aside>
  );
}

export function ChangeExplanationFallbackBar({
  entries,
  messages,
  onSelectEntry,
  onOpenIndexForEntry,
  onReturnFocus,
  focusMarkerId,
  onFocusMarkerHandled,
}: {
  entries: readonly ResolvedChangeExplanation[];
  messages: Messages;
  onSelectEntry: (entryId: string) => void;
  onOpenIndexForEntry: (entryId: string) => void;
  onReturnFocus: () => void;
  focusMarkerId?: { seq: number; entryId: string } | null;
  onFocusMarkerHandled?: (seq: number) => void;
}) {
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [lastSyncedFocusSeq, setLastSyncedFocusSeq] = useState(0);
  const markerRefs = useRef(new Map<string, HTMLButtonElement>());
  const lastFocusSeqRef = useRef(0);
  const idPrefix = useId();
  const t = messages.changeExplanations;

  if (focusMarkerId && focusMarkerId.seq !== lastSyncedFocusSeq) {
    setLastSyncedFocusSeq(focusMarkerId.seq);
    if (pinnedId !== null && pinnedId !== focusMarkerId.entryId) {
      setPinnedId(null);
    }
    if (hoveredId !== null) {
      setHoveredId(null);
    }
  }

  const entryIds = useMemo(
    () => new Set(entries.map((entry) => entry.explanation.id)),
    [entries]
  );
  const activePinnedId = pinnedId && entryIds.has(pinnedId) ? pinnedId : null;
  const activeFocusedId = focusedId && entryIds.has(focusedId) ? focusedId : null;
  const activeHoveredId = hoveredId && entryIds.has(hoveredId) ? hoveredId : null;
  const shownId = activePinnedId ?? activeFocusedId ?? activeHoveredId;

  useEffect(() => {
    if (!focusMarkerId || focusMarkerId.seq === lastFocusSeqRef.current) return;
    const button = markerRefs.current.get(focusMarkerId.entryId);
    if (!button) return;
    lastFocusSeqRef.current = focusMarkerId.seq;
    button.focus();
    onFocusMarkerHandled?.(focusMarkerId.seq);
  }, [entries, focusMarkerId, onFocusMarkerHandled]);

  function dismiss(returnFocus: boolean) {
    setPinnedId(null);
    setHoveredId(null);
    setFocusedId(null);
    if (returnFocus) onReturnFocus();
  }

  if (entries.length === 0) return null;

  return (
    <div
      className="change-note-fallback-bar"
      data-testid="change-note-fallback-bar"
    >
      {entries.map((entry) => {
        const id = entry.explanation.id;
        const showing = shownId === id;
        const pinned = activePinnedId === id;
        const popoverId = `${idPrefix}-${id}`;
        return (
          <div
            key={id}
            className="change-note-anchor"
            data-open={showing}
            onMouseEnter={() => setHoveredId(id)}
            onMouseLeave={() =>
              setHoveredId((prev) => (prev === id ? null : prev))
            }
            onFocus={() => {
              setPinnedId((prev) => (prev === id ? prev : null));
              setHoveredId(null);
              setFocusedId(id);
            }}
            onBlur={(event) => {
              if (
                !event.currentTarget.contains(
                  event.relatedTarget as Node | null
                )
              ) {
                setFocusedId((prev) => (prev === id ? null : prev));
              }
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape" && showing) {
                event.preventDefault();
                event.stopPropagation();
                dismiss(true);
              }
            }}
          >
            <button
              ref={(node) => {
                if (node) markerRefs.current.set(id, node);
                else markerRefs.current.delete(id);
              }}
              type="button"
              className="change-note-marker"
              data-testid={`change-note-marker-${id}`}
              aria-label={interpolate(t.inlineMarkerAria, {
                title: entry.explanation.title,
              })}
              aria-expanded={showing}
              aria-pressed={pinned}
              aria-controls={showing ? popoverId : undefined}
              aria-describedby={showing ? popoverId : undefined}
              onClick={() => {
                onSelectEntry(id);
                if (pinned) dismiss(false);
                else setPinnedId(id);
              }}
            >
              <BookOpenIcon size={12} />
              <span>{entry.explanation.title}</span>
              <span className="mono">
                {formatLineRange(entry.startLine, entry.endLine)}
              </span>
            </button>
            {showing && (
              <div
                id={popoverId}
                className="change-note-popover"
                data-testid={`change-note-popover-${id}`}
                data-change-note-popover="true"
                role="region"
                aria-label={entry.explanation.title}
              >
                <div className="change-note-heading">
                  <span className="change-note-heading-title">
                    {entry.explanation.title}
                  </span>
                  <div className="change-note-heading-actions">
                    {pinned && (
                      <span className="change-note-pinned">
                        {messages.guided.pinnedLabel}
                      </span>
                    )}
                    {pinned && (
                      <button
                        type="button"
                        className="btn btn--ghost btn--icon btn--xs"
                        aria-label={messages.guided.closeNote}
                        onClick={() => dismiss(true)}
                      >
                        <CloseIcon size={12} />
                      </button>
                    )}
                  </div>
                </div>
                <dl className="change-note-list">
                  <div>
                    <dt>{messages.guided.whatLabel}</dt>
                    <dd>{entry.explanation.what}</dd>
                  </div>
                  <div>
                    <dt>{messages.guided.whyLabel}</dt>
                    <dd>{entry.explanation.why}</dd>
                  </div>
                </dl>
                <div className="change-note-popover-foot">
                  <button
                    type="button"
                    className="btn btn--ghost btn--xs"
                    data-testid={`change-note-open-index-${id}`}
                    onClick={() => {
                      setPinnedId(null);
                      setHoveredId(null);
                      setFocusedId(null);
                      onOpenIndexForEntry(id);
                    }}
                  >
                    {t.viewResultingBehavior}
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
