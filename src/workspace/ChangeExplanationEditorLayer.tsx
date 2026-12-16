import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { BookOpenIcon, CloseIcon } from "../components/Icons";
import { interpolate, type Messages } from "../i18n";
import type {
  ChangeExplanationNavRequest,
  ResolvedChangeExplanation,
} from "./changeExplanations";
import { monaco } from "./MonacoSurface";

export interface ChangeExplanationEditorLayerProps {
  editor: monaco.editor.ICodeEditor;
  path: string;
  entries: readonly ResolvedChangeExplanation[];
  selectedId: string | null;
  messages: Messages;
  navRequest: ChangeExplanationNavRequest | null;
  onSelectEntry: (entryId: string) => void;
  onOpenIndexForEntry: (entryId: string) => void;
  onNavHandled: (seq: number) => void;
}

function findVerticalClipBounds(node: HTMLElement): {
  top: number;
  bottom: number;
} {
  let top = 0;
  let bottom = window.innerHeight;
  let current = node.parentElement;
  while (
    current &&
    current !== document.body &&
    current !== document.documentElement
  ) {
    const { overflowY } = window.getComputedStyle(current);
    if (
      overflowY === "hidden" ||
      overflowY === "clip" ||
      overflowY === "auto" ||
      overflowY === "scroll"
    ) {
      const rect = current.getBoundingClientRect();
      top = Math.max(top, rect.top);
      bottom = Math.min(bottom, rect.bottom);
    }
    current = current.parentElement;
  }
  return { top, bottom };
}

function measurePinnedCardZoneHeight(card: HTMLElement): number {
  const cardHeight = Math.max(
    card.offsetHeight,
    Math.ceil(card.getBoundingClientRect().height)
  );
  return cardHeight > 0 ? cardHeight + 16 : 0;
}

interface LineWidgetGroupProps {
  editor: monaco.editor.ICodeEditor;
  path: string;
  anchorLine: number;
  entries: readonly ResolvedChangeExplanation[];
  shownId: string | null;
  pinnedId: string | null;
  messages: Messages;
  onHover: (entryId: string, active: boolean) => void;
  onFocus: (entryId: string, active: boolean) => void;
  onTogglePin: (entryId: string) => void;
  onDismiss: (returnFocusToEditor: boolean) => void;
  onOpenIndexForEntry: (entryId: string) => void;
  registerMarker: (entryId: string, node: HTMLButtonElement | null) => void;
  registerHost: (anchorLine: number, node: HTMLDivElement | null) => void;
}

function ChangeExplanationLineWidget({
  editor,
  path,
  anchorLine,
  entries,
  shownId,
  pinnedId,
  messages,
  onHover,
  onFocus,
  onTogglePin,
  onDismiss,
  onOpenIndexForEntry,
  registerMarker,
  registerHost,
}: LineWidgetGroupProps) {
  const [host] = useState(() => {
    const node = document.createElement("div");
    node.className = "change-note-widget";
    return node;
  });
  const cardRef = useRef<HTMLDivElement | null>(null);
  const viewZoneRef = useRef<{
    id: string;
    zone: monaco.editor.IViewZone;
  } | null>(null);
  const idPrefix = useId();
  const t = messages.changeExplanations;

  const activeEntry = entries.find((item) => item.explanation.id === shownId) ?? null;
  const isPinnedOnLine =
    activeEntry !== null && pinnedId === activeEntry.explanation.id;
  const pinnedEntryId = isPinnedOnLine ? activeEntry.explanation.id : null;

  useEffect(() => {
    registerHost(anchorLine, host);
    return () => registerHost(anchorLine, null);
  }, [anchorLine, host, registerHost]);

  useEffect(() => {
    const widget: monaco.editor.IContentWidget = {
      getId: () => `codelab-change-notes:${path}:L${anchorLine}`,
      getDomNode: () => host,
      getPosition: () => {
        const model = editor.getModel();
        if (!model) return null;
        const line = Math.max(1, Math.min(anchorLine, model.getLineCount()));
        const maxCol = model.getLineMaxColumn(line);
        const layout = editor.getLayoutInfo();
        const reservedCols = entries.length > 1 ? 26 : 16;
        const visibleCap = Math.max(1, Math.floor(layout.viewportColumn) - reservedCols);
        const column = Math.min(maxCol, visibleCap);
        return {
          position: { lineNumber: line, column },
          preference: [monaco.editor.ContentWidgetPositionPreference.EXACT],
        };
      },
      allowEditorOverflow: true,
      suppressMouseDown: true,
    };
    editor.addContentWidget(widget);
    const contentSub = editor.onDidChangeModelContent(() =>
      editor.layoutContentWidget(widget)
    );
    const modelSub = editor.onDidChangeModel(() =>
      editor.layoutContentWidget(widget)
    );
    const layoutSub = editor.onDidLayoutChange(() =>
      editor.layoutContentWidget(widget)
    );
    editor.layoutContentWidget(widget);
    return () => {
      contentSub.dispose();
      modelSub.dispose();
      layoutSub.dispose();
      editor.removeContentWidget(widget);
    };
  }, [anchorLine, editor, entries.length, host, path]);

  useLayoutEffect(() => {
    if (!activeEntry) return;
    const align = () => {
      const card = cardRef.current;
      const anchor = card?.parentElement;
      if (!card || !anchor) return;
      const anchorRect = anchor.getBoundingClientRect();
      const viewport = editor.getDomNode()?.getBoundingClientRect();
      if (!viewport) return;
      const horizontalLeft = Math.max(0, viewport.left);
      const horizontalRight = Math.min(window.innerWidth, viewport.right);
      const width = Math.min(
        310,
        Math.max(210, Math.floor(horizontalRight - horizontalLeft - 24))
      );
      const maxOffset = Math.min(
        0,
        Math.floor(horizontalRight - anchorRect.left - width - 12)
      );
      const minOffset = Math.floor(horizontalLeft - anchorRect.left + 12);
      const offset = Math.max(minOffset, maxOffset);
      card.style.width = `${width}px`;
      card.style.insetInlineStart = `${offset}px`;

      const clipBounds = findVerticalClipBounds(host);
      const gap = 6;
      const margin = 12;
      const list =
        card.querySelector<HTMLElement>(".change-note-list") ?? null;
      const naturalCardHeight =
        card.offsetHeight +
        (list ? Math.max(0, list.scrollHeight - list.clientHeight) : 0);
      const neededHeight = naturalCardHeight + gap;
      const spaceBelow = clipBounds.bottom - anchorRect.bottom - margin;
      const spaceAbove = anchorRect.top - clipBounds.top - margin;
      const placeAbove =
        !isPinnedOnLine && spaceBelow < neededHeight && spaceAbove > spaceBelow;
      anchor.setAttribute("data-place-above", String(placeAbove));

      const available = Math.floor((placeAbove ? spaceAbove : spaceBelow) - gap);
      if (list) {
        if (available > 0 && available < naturalCardHeight) {
          const headingHeight =
            card.querySelector<HTMLElement>(".change-note-heading")
              ?.offsetHeight ?? 24;
          const bodyBudget = Math.max(60, available - headingHeight - 36);
          list.style.maxHeight = `${bodyBudget}px`;
        } else {
          list.style.removeProperty("max-height");
        }
      }
    };
    align();
    let frame = 0;
    const schedule = () => {
      align();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(align);
    };
    const scrollSub = editor.onDidScrollChange(schedule);
    const layoutSub = editor.onDidLayoutChange(schedule);
    const contentSub = editor.onDidChangeModelContent(schedule);
    window.addEventListener("resize", schedule);
    let hostMutationObserver: MutationObserver | null = null;
    if (typeof MutationObserver !== "undefined") {
      hostMutationObserver = new MutationObserver(schedule);
      hostMutationObserver.observe(host, {
        attributes: true,
        attributeFilter: ["style"],
      });
    }
    let cardObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined" && cardRef.current) {
      cardObserver = new ResizeObserver(schedule);
      cardObserver.observe(cardRef.current);
    }
    return () => {
      cancelAnimationFrame(frame);
      scrollSub.dispose();
      layoutSub.dispose();
      contentSub.dispose();
      window.removeEventListener("resize", schedule);
      hostMutationObserver?.disconnect();
      cardObserver?.disconnect();
    };
  }, [activeEntry, anchorLine, editor, host, isPinnedOnLine]);

  useEffect(() => {
    const card = cardRef.current;
    if (!isPinnedOnLine || !card) return;
    const model = editor.getModel();
    if (!model) return;
    const line = Math.max(1, Math.min(anchorLine, model.getLineCount()));
    const spacer = document.createElement("div");
    const zone: monaco.editor.IViewZone = {
      afterLineNumber: line,
      domNode: spacer,
      heightInPx: measurePinnedCardZoneHeight(card) || card.offsetHeight + 16,
      suppressMouseDown: true,
    };
    let zoneId = "";
    editor.changeViewZones((accessor) => {
      zoneId = accessor.addZone(zone);
    });
    viewZoneRef.current = { id: zoneId, zone };
    return () => {
      viewZoneRef.current = null;
      editor.changeViewZones((accessor) => accessor.removeZone(zoneId));
    };
  }, [anchorLine, editor, isPinnedOnLine]);

  useEffect(() => {
    const card = cardRef.current;
    const activeZone = viewZoneRef.current;
    if (!pinnedEntryId || !card || !activeZone) return;

    const syncZoneHeight = () => {
      if (!card.isConnected || viewZoneRef.current !== activeZone) return;
      const nextHeight = measurePinnedCardZoneHeight(card);
      if (nextHeight > 0 && activeZone.zone.heightInPx !== nextHeight) {
        activeZone.zone.heightInPx = nextHeight;
        editor.changeViewZones((accessor) => accessor.layoutZone(activeZone.id));
      }
    };

    syncZoneHeight();

    const anchorDocTop = editor.getTopForLineNumber(anchorLine);
    const lineHeight = editor.getOption(monaco.editor.EditorOption.lineHeight);
    const viewport = editor.getDomNode()?.getBoundingClientRect();
    if (anchorDocTop + lineHeight <= editor.getScrollTop()) {
      editor.setScrollTop(Math.max(0, anchorDocTop - 8));
    } else if (viewport) {
      const overflow = card.getBoundingClientRect().bottom + 12 - viewport.bottom;
      if (overflow > 0) {
        editor.setScrollTop(editor.getScrollTop() + overflow);
      }
    }

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(syncZoneHeight);
      observer.observe(card);
    }
    return () => {
      observer?.disconnect();
    };
  }, [anchorLine, editor, pinnedEntryId]);

  const showMultiple = entries.length > 1;

  return createPortal(
    <div className="change-note-line-group" data-open={activeEntry !== null}>
      {entries.map((entry) => {
        const id = entry.explanation.id;
        const showing = shownId === id;
        const pinned = pinnedId === id;
        const popoverId = `${idPrefix}-${id}`;
        return (
          <div
            key={id}
            className="change-note-anchor"
            data-open={showing}
            onMouseEnter={() => onHover(id, true)}
            onMouseLeave={() => onHover(id, false)}
            onFocus={() => onFocus(id, true)}
            onBlur={(event) => {
              if (
                !event.currentTarget.contains(
                  event.relatedTarget as Node | null
                )
              ) {
                onFocus(id, false);
              }
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape" && showing) {
                event.preventDefault();
                event.stopPropagation();
                onDismiss(true);
              }
            }}
          >
            <button
              ref={(node) => registerMarker(id, node)}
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
              onClick={() => onTogglePin(id)}
            >
              <BookOpenIcon size={12} />
              <span>
                {showMultiple ? entry.explanation.title : t.inlineMarkerLabel}
              </span>
            </button>
            {showing && (
              <div
                ref={cardRef}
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
                        onClick={() => onDismiss(true)}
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
                    onClick={() => onOpenIndexForEntry(id)}
                  >
                    {t.viewResultingBehavior}
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>,
    host
  );
}

export function ChangeExplanationEditorLayer({
  editor,
  path,
  entries,
  selectedId,
  messages,
  navRequest,
  onSelectEntry,
  onOpenIndexForEntry,
  onNavHandled,
}: ChangeExplanationEditorLayerProps) {
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [modelVersion, setModelVersion] = useState(0);
  const markerRefs = useRef(new Map<string, HTMLButtonElement>());
  const hostRefs = useRef(new Map<number, HTMLDivElement>());
  const lastHandledNavRef = useRef(0);
  const onNavHandledRef = useRef(onNavHandled);

  useEffect(() => {
    onNavHandledRef.current = onNavHandled;
  }, [onNavHandled]);

  useEffect(() => {
    const sub = editor.onDidChangeModel(() => {
      setModelVersion((version) => version + 1);
    });
    return () => sub.dispose();
  }, [editor]);

  const entryIds = useMemo(
    () => new Set(entries.map((entry) => entry.explanation.id)),
    [entries]
  );

  const activePinnedId = pinnedId && entryIds.has(pinnedId) ? pinnedId : null;
  const activeFocusedId = focusedId && entryIds.has(focusedId) ? focusedId : null;
  const activeHoveredId = hoveredId && entryIds.has(hoveredId) ? hoveredId : null;
  const shownId = activePinnedId ?? activeFocusedId ?? activeHoveredId;

  const groupedByLine = useMemo(() => {
    const byLine = new Map<number, ResolvedChangeExplanation[]>();
    for (const entry of entries) {
      const existing = byLine.get(entry.anchorLine);
      if (existing) existing.push(entry);
      else byLine.set(entry.anchorLine, [entry]);
    }
    return Array.from(byLine.entries()).sort(([a], [b]) => a - b);
  }, [entries]);

  const registerMarker = useCallback(
    (entryId: string, node: HTMLButtonElement | null) => {
      if (node) markerRefs.current.set(entryId, node);
      else markerRefs.current.delete(entryId);
    },
    []
  );

  const registerHost = useCallback(
    (anchorLine: number, node: HTMLDivElement | null) => {
      if (node) hostRefs.current.set(anchorLine, node);
      else hostRefs.current.delete(anchorLine);
    },
    []
  );

  const dismiss = useCallback(
    (returnFocusToEditor = false) => {
      setPinnedId(null);
      setHoveredId(null);
      setFocusedId(null);
      if (returnFocusToEditor) {
        editor.focus();
      }
    },
    [editor]
  );

  // Whole-line + gutter decorations for overlapping change explanation ranges
  useEffect(() => {
    const model = editor.getModel();
    if (!model || entries.length === 0) return;
    const maxLine = model.getLineCount();
    const decorations = editor.createDecorationsCollection(
      entries.map((entry) => {
        const start = Math.max(1, Math.min(entry.startLine, maxLine));
        const end = Math.max(start, Math.min(entry.endLine, maxLine));
        const isSelected = entry.explanation.id === selectedId;
        return {
          range: new monaco.Range(start, 1, end, 1),
          options: {
            isWholeLine: true,
            className: isSelected
              ? "change-note-line-active"
              : "change-note-line",
            linesDecorationsClassName: isSelected
              ? "change-note-gutter-active"
              : "change-note-gutter",
          },
        };
      })
    );
    return () => decorations.clear();
  }, [editor, entries, modelVersion, path, selectedId]);

  // Execute navigation requests from the Explain changes index (reveal / focus editor / focus inline note)
  useEffect(() => {
    if (
      !navRequest ||
      navRequest.seq === lastHandledNavRef.current ||
      navRequest.path !== path
    ) {
      return;
    }
    if (!editor.getModel()) return;
    const frame = requestAnimationFrame(() => {
      const liveModel = editor.getModel();
      if (!liveModel) return;
      const maxLine = liveModel.getLineCount();
      const start = Math.max(1, Math.min(navRequest.startLine, maxLine));
      const end = Math.max(start, Math.min(navRequest.endLine, maxLine));
      const anchor = Math.max(1, Math.min(navRequest.anchorLine, maxLine));
      lastHandledNavRef.current = navRequest.seq;

      editor.revealLinesInCenterIfOutsideViewport(
        start,
        end,
        monaco.editor.ScrollType.Immediate
      );

      if (navRequest.mode === "focusEditor") {
        const lineText = liveModel.getLineContent(anchor);
        const leading = lineText.search(/\S/);
        const column = leading >= 0 ? leading + 1 : 1;
        editor.setPosition({ lineNumber: anchor, column });
        editor.focus();
      } else if (navRequest.mode === "focusInline") {
        setHoveredId(null);
        if (navRequest.coveredByGuided) {
          setPinnedId(null);
          setFocusedId(null);
          document
            .querySelector<HTMLButtonElement>('[data-testid="guided-note-marker"]')
            ?.focus({ preventScroll: true });
        } else {
          setPinnedId((previous) =>
            previous === navRequest.entryId ? previous : null
          );
          const button = markerRefs.current.get(navRequest.entryId);
          if (button) {
            setFocusedId(navRequest.entryId);
            button.focus({ preventScroll: true });
          } else {
            setFocusedId(null);
            editor.focus();
          }
        }
      }

      onNavHandledRef.current(navRequest.seq);
    });
    return () => cancelAnimationFrame(frame);
  }, [editor, modelVersion, navRequest, path]);

  // Window capture Escape reliably dismisses any open change-note popover and returns focus to Monaco
  useEffect(() => {
    if (!shownId) return;
    const handleWindowKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const activeEl = document.activeElement;
      const focusInsideNote = Array.from(hostRefs.current.values()).some(
        (host) => activeEl !== null && host.contains(activeEl)
      );
      if (
        !focusInsideNote &&
        document.querySelector('dialog[open], [role="dialog"]')
      ) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      dismiss(focusInsideNote);
    };
    window.addEventListener("keydown", handleWindowKeyDown, true);
    return () =>
      window.removeEventListener("keydown", handleWindowKeyDown, true);
  }, [dismiss, shownId]);

  // Keyboard shortcuts from Monaco: Escape dismisses open note; Alt+Shift+N focuses active/nearest inline note
  useEffect(() => {
    const sub = editor.onKeyDown((event) => {
      if (event.keyCode === monaco.KeyCode.Escape && shownId) {
        dismiss(false);
        return;
      }
      if (
        entries.length > 0 &&
        event.keyCode === monaco.KeyCode.KeyN &&
        event.altKey &&
        event.shiftKey &&
        !event.ctrlKey &&
        !event.metaKey
      ) {
        const line = editor.getPosition()?.lineNumber ?? 1;
        const target =
          entries.find(
            (entry) => entry.startLine <= line && line <= entry.endLine
          ) ??
          entries.find((entry) => entry.explanation.id === selectedId) ??
          entries[0];
        if (!target) return;
        const button = markerRefs.current.get(target.explanation.id);
        if (!button) return;
        event.preventDefault();
        event.stopPropagation();
        setPinnedId((previous) =>
          previous === target.explanation.id ? previous : null
        );
        setHoveredId(null);
        setFocusedId(target.explanation.id);
        onSelectEntry(target.explanation.id);
        editor.revealLinesInCenterIfOutsideViewport(
          target.startLine,
          target.endLine,
          monaco.editor.ScrollType.Immediate
        );
        button.focus({ preventScroll: true });
      }
    });
    return () => sub.dispose();
  }, [dismiss, editor, entries, onSelectEntry, selectedId, shownId]);

  return (
    <>
      {groupedByLine.map(([anchorLine, lineEntries]) => (
        <ChangeExplanationLineWidget
          key={`${path}:L${anchorLine}`}
          editor={editor}
          path={path}
          anchorLine={anchorLine}
          entries={lineEntries}
          shownId={shownId}
          pinnedId={activePinnedId}
          messages={messages}
          onHover={(id, active) =>
            setHoveredId((previous) =>
              active ? id : previous === id ? null : previous
            )
          }
          onFocus={(id, active) => {
            if (active) {
              setPinnedId((previous) =>
                previous && previous !== id ? null : previous
              );
              setHoveredId(null);
            }
            setFocusedId((previous) =>
              active ? id : previous === id ? null : previous
            );
          }}
          onTogglePin={(id) => {
            onSelectEntry(id);
            if (activePinnedId === id) dismiss(false);
            else setPinnedId(id);
          }}
          onDismiss={dismiss}
          onOpenIndexForEntry={(id) => {
            setPinnedId(null);
            setHoveredId(null);
            setFocusedId(null);
            onOpenIndexForEntry(id);
          }}
          registerMarker={registerMarker}
          registerHost={registerHost}
        />
      ))}
    </>
  );
}
