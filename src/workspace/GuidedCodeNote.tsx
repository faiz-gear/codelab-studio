import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BookOpenIcon, CloseIcon } from "../components/Icons";
import type { ExerciseGuidance } from "../core/contracts";
import { interpolate, type Messages } from "../i18n";
import { monaco } from "./MonacoSurface";

export interface GuidedCodeNoteProps {
  editor: monaco.editor.ICodeEditor;
  path: string;
  targetStartLine: number;
  targetEndLine: number;
  anchorLine: number;
  guidance: ExerciseGuidance;
  messages: Messages;
  revealSignal: number;
  focusEditSignal: number;
  onTargetReached?: () => void;
  onFocusEditHandled?: (signal: number) => void;
}

export function GuidedCodeNote({
  editor,
  path,
  targetStartLine,
  targetEndLine,
  anchorLine,
  guidance,
  messages,
  revealSignal,
  focusEditSignal,
  onTargetReached,
  onFocusEditHandled,
}: GuidedCodeNoteProps) {
  const [pinned, setPinned] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [modelVersion, setModelVersion] = useState(0);
  const markerRef = useRef<HTMLButtonElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const reachedRef = useRef(onTargetReached);
  const focusHandledRef = useRef(onFocusEditHandled);
  const lastRevealRef = useRef<string>("");
  const lastFocusEditRef = useRef(0);
  const popoverId = useId();
  const t = messages.guided;

  useEffect(() => {
    const sub = editor.onDidChangeModel(() => {
      setModelVersion((version) => version + 1);
    });
    return () => sub.dispose();
  }, [editor]);

  const [host] = useState(() => {
    const node = document.createElement("div");
    node.className = "guided-note-widget";
    return node;
  });

  const showing = pinned || hovered || focused;

  useEffect(() => {
    reachedRef.current = onTargetReached;
  }, [onTargetReached]);

  useEffect(() => {
    focusHandledRef.current = onFocusEditHandled;
  }, [onFocusEditHandled]);

  const dismiss = useCallback((returnFocusToEditor = false) => {
    setPinned(false);
    setHovered(false);
    setFocused(false);
    if (returnFocusToEditor) {
      editor.focus();
    }
  }, [editor]);

  // Target range whole-line + gutter highlight in Monaco
  useEffect(() => {
    const model = editor.getModel();
    if (!model) return;
    const maxLine = model.getLineCount();
    const start = Math.max(1, Math.min(targetStartLine, maxLine));
    const end = Math.max(start, Math.min(targetEndLine, maxLine));
    const decorations = editor.createDecorationsCollection([
      {
        range: new monaco.Range(start, 1, end, 1),
        options: {
          isWholeLine: true,
          className: "guided-target-line",
          linesDecorationsClassName: "guided-target-gutter",
        },
      },
    ]);
    return () => decorations.clear();
  }, [editor, modelVersion, path, targetEndLine, targetStartLine]);

  // Mount the inline What / Why marker as a Monaco IContentWidget right beside the target line
  useEffect(() => {
    const widget: monaco.editor.IContentWidget = {
      getId: () => `codelab-guided-note:${path}`,
      getDomNode: () => host,
      getPosition: () => {
        const model = editor.getModel();
        if (!model) return null;
        const line = Math.max(1, Math.min(anchorLine, model.getLineCount()));
        return {
          position: { lineNumber: line, column: model.getLineMaxColumn(line) },
          preference: [monaco.editor.ContentWidgetPositionPreference.EXACT],
        };
      },
      suppressMouseDown: true,
    };
    editor.addContentWidget(widget);
    const contentSub = editor.onDidChangeModelContent(() => editor.layoutContentWidget(widget));
    const modelSub = editor.onDidChangeModel(() => editor.layoutContentWidget(widget));
    editor.layoutContentWidget(widget);
    return () => {
      contentSub.dispose();
      modelSub.dispose();
      editor.removeContentWidget(widget);
    };
  }, [anchorLine, editor, host, modelVersion, path]);

  // Auto-reveal the target range into view when entering or opening the guided file
  useEffect(() => {
    const key = `${path}:${revealSignal}:${modelVersion}`;
    if (lastRevealRef.current === key) return;
    if (!editor.getModel()) return;
    const frame = requestAnimationFrame(() => {
      const liveModel = editor.getModel();
      if (!liveModel) return;
      const maxLine = liveModel.getLineCount();
      const start = Math.max(1, Math.min(targetStartLine, maxLine));
      const end = Math.max(start, Math.min(targetEndLine, maxLine));
      lastRevealRef.current = key;
      editor.revealLinesInCenterIfOutsideViewport(start, end, monaco.editor.ScrollType.Immediate);
      reachedRef.current?.();
    });
    return () => cancelAnimationFrame(frame);
  }, [editor, modelVersion, path, revealSignal, targetEndLine, targetStartLine]);

  // Focus & select the target edit line immediately when the learner activates Find / Edit / Return to target edit
  useEffect(() => {
    if (focusEditSignal === 0 || focusEditSignal === lastFocusEditRef.current) return;
    const liveModel = editor.getModel();
    if (!liveModel) return;
    const maxLine = liveModel.getLineCount();
    const start = Math.max(1, Math.min(targetStartLine, maxLine));
    const end = Math.max(start, Math.min(targetEndLine, maxLine));
    const line = Math.max(1, Math.min(anchorLine, maxLine));
    lastFocusEditRef.current = focusEditSignal;
    const text = liveModel.getLineContent(line);
    const trimmedStart = text.search(/\S/);
    const startCol = trimmedStart >= 0 ? trimmedStart + 1 : 1;
    const endCol = Math.max(startCol, text.length + 1);
    editor.revealLinesInCenterIfOutsideViewport(start, end, monaco.editor.ScrollType.Immediate);
    editor.setSelection(new monaco.Range(line, startCol, line, endCol));
    editor.focus();
    reachedRef.current?.();
    focusHandledRef.current?.(focusEditSignal);
  }, [anchorLine, editor, focusEditSignal, modelVersion, targetEndLine, targetStartLine]);

  // Keep the popover cleanly clamped inside the editor viewport (including 1024x720)
  useEffect(() => {
    if (!showing) return;
    const align = () => {
      const markerRect = host.getBoundingClientRect();
      const viewport = editor.getDomNode()?.getBoundingClientRect();
      if (!viewport) return;
      const width = Math.min(310, Math.max(210, Math.floor(viewport.width - 28)));
      const maxOffset = Math.min(0, Math.floor(viewport.right - markerRect.left - width - 12));
      const minOffset = Math.floor(viewport.left - markerRect.left + 12);
      const offset = Math.max(minOffset, maxOffset);
      host.style.setProperty("--guided-note-width", `${width}px`);
      host.style.setProperty("--guided-note-offset", `${offset}px`);
      const placeAbove =
        !pinned &&
        markerRect.bottom + 150 > viewport.bottom &&
        markerRect.top - viewport.top > 150;
      host.setAttribute("data-place-above", String(placeAbove));
    };
    align();
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(align);
    };
    const scrollSub = editor.onDidScrollChange(schedule);
    const layoutSub = editor.onDidLayoutChange(schedule);
    const contentSub = editor.onDidChangeModelContent(schedule);
    return () => {
      cancelAnimationFrame(frame);
      scrollSub.dispose();
      layoutSub.dispose();
      contentSub.dispose();
    };
  }, [anchorLine, editor, host, pinned, showing]);

  // Reserve space below the target line while the note is pinned so code underneath stays visible
  useEffect(() => {
    const card = cardRef.current;
    if (!pinned || !card) return;
    const model = editor.getModel();
    if (!model) return;
    const line = Math.max(1, Math.min(anchorLine, model.getLineCount()));
    const spacer = document.createElement("div");
    const zone: monaco.editor.IViewZone = {
      afterLineNumber: line,
      domNode: spacer,
      heightInPx: card.offsetHeight + 16,
      suppressMouseDown: true,
    };
    let zoneId = "";
    editor.changeViewZones((accessor) => {
      zoneId = accessor.addZone(zone);
    });
    const viewport = editor.getDomNode()?.getBoundingClientRect();
    if (viewport) {
      const overflow = card.getBoundingClientRect().bottom + 12 - viewport.bottom;
      if (overflow > 0) {
        editor.setScrollTop(editor.getScrollTop() + overflow);
      }
    }
    const observer = new ResizeObserver(() => {
      zone.heightInPx = card.offsetHeight + 16;
      editor.changeViewZones((accessor) => accessor.layoutZone(zoneId));
    });
    observer.observe(card);
    return () => {
      observer.disconnect();
      editor.changeViewZones((accessor) => accessor.removeZone(zoneId));
    };
  }, [anchorLine, editor, pinned]);

  // Keyboard shortcuts from Monaco: Escape dismisses open note; Alt+Shift+N focuses inline note marker
  useEffect(() => {
    const sub = editor.onKeyDown((event) => {
      if (event.keyCode === monaco.KeyCode.Escape && showing) {
        dismiss(false);
        return;
      }
      if (
        event.keyCode === monaco.KeyCode.KeyN &&
        event.altKey &&
        event.shiftKey &&
        !event.ctrlKey &&
        !event.metaKey
      ) {
        event.preventDefault();
        event.stopPropagation();
        markerRef.current?.focus({ preventScroll: true });
      }
    });
    return () => sub.dispose();
  }, [dismiss, editor, showing]);

  return createPortal(
    <div
      className="guided-note-anchor"
      data-open={showing}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setFocused(false);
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
        ref={markerRef}
        type="button"
        className="guided-note-marker"
        data-testid="guided-note-marker"
        aria-label={interpolate(t.authorNoteAria, { objective: guidance.objective })}
        aria-expanded={showing}
        aria-pressed={pinned}
        aria-controls={showing ? popoverId : undefined}
        aria-describedby={showing ? popoverId : undefined}
        onClick={() => {
          if (pinned) dismiss(false);
          else setPinned(true);
        }}
      >
        <BookOpenIcon size={12} />
        <span>{t.authorNote}</span>
      </button>
      {showing && (
        <div
          ref={cardRef}
          id={popoverId}
          className="guided-note-popover"
          data-testid="guided-note-popover"
          role="region"
          aria-label={t.authorNote}
        >
          <div className="guided-note-heading">
            <span className="guided-note-heading-title">{t.authorNote}</span>
            <div className="guided-note-heading-actions">
              {pinned && <span className="guided-note-pinned">{t.pinnedLabel}</span>}
              {pinned && (
                <button
                  type="button"
                  className="btn btn--ghost btn--icon btn--xs"
                  aria-label={t.closeNote}
                  onClick={() => dismiss(true)}
                >
                  <CloseIcon size={12} />
                </button>
              )}
            </div>
          </div>
          <dl className="guided-note-list">
            <div>
              <dt>{t.whatLabel}</dt>
              <dd>{guidance.what}</dd>
            </div>
            <div>
              <dt>{t.whyLabel}</dt>
              <dd>{guidance.why}</dd>
            </div>
          </dl>
        </div>
      )}
    </div>,
    host
  );
}
