import { useId, useState } from "react";
import { BookOpenIcon, CloseIcon } from "../components/Icons";
import type { ExerciseGuidance } from "../core/contracts";
import { interpolate, type Messages } from "../i18n";
import { formatLineRange } from "./referenceRange";

export function GuidedFallbackNote({
  guidance,
  targetStartLine,
  targetEndLine,
  messages,
  onReturnFocus,
}: {
  guidance: ExerciseGuidance;
  targetStartLine: number;
  targetEndLine: number;
  messages: Messages;
  onReturnFocus: () => void;
}) {
  const [pinned, setPinned] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const popoverId = useId();
  const showing = pinned || hovered || focused;
  const t = messages.guided;

  function dismiss(returnFocus: boolean) {
    setPinned(false);
    setHovered(false);
    setFocused(false);
    if (returnFocus) onReturnFocus();
  }

  return (
    <div className="guided-fallback-bar">
      <span className="mono guided-fallback-range">
        {guidance.target.file} · {formatLineRange(targetStartLine, targetEndLine)}
      </span>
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
      </div>
    </div>
  );
}
