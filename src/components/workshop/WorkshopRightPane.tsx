import { useRef, type CSSProperties, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import type { Messages } from "../../i18n";
import type { TutorTabIndicator } from "../../tutor/tutorTabStatus";
import { BookOpenIcon, SparklesIcon } from "../Icons";

export interface WorkshopRightPaneProps {
  messages: Messages;
  tutorAvailable: boolean;
  tutorOpen: boolean;
  tutorIndicator?: TutorTabIndicator;
  tutorTabRef?: RefObject<HTMLButtonElement | null>;
  onSelectInstructions: () => void;
  onSelectTutor: () => void;
  instructionsContent: ReactNode;
  tutorContent: ReactNode;
  style?: CSSProperties;
  hidden?: boolean;
}

function indicatorAccessibleLabel(
  indicator: TutorTabIndicator,
  messages: Messages
): string | null {
  switch (indicator) {
    case "permission":
      return messages.workshop.tutorStatusPermission;
    case "streaming":
      return messages.workshop.tutorStatusStreaming;
    case "unread":
      return messages.workshop.tutorStatusUnread;
    case "none":
      return null;
  }
}

export function WorkshopRightPane({
  messages,
  tutorAvailable,
  tutorOpen,
  tutorIndicator = "none",
  tutorTabRef,
  onSelectInstructions,
  onSelectTutor,
  instructionsContent,
  tutorContent,
  style,
  hidden = false,
}: WorkshopRightPaneProps) {
  const tw = messages.workshop;
  const showTutor = tutorAvailable && tutorOpen;
  const instructionsTabRef = useRef<HTMLButtonElement | null>(null);
  const localTutorTabRef = useRef<HTMLButtonElement | null>(null);
  const resolvedTutorTabRef = tutorTabRef ?? localTutorTabRef;

  const indicatorLabel = tutorAvailable
    ? indicatorAccessibleLabel(tutorIndicator, messages)
    : null;

  const handleTabListKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    if ((event.target as HTMLElement | null)?.getAttribute("role") !== "tab") return;
    event.preventDefault();
    const nextTutor =
      event.key === "Home"
        ? false
        : event.key === "End"
          ? true
          : !showTutor;
    if (nextTutor) {
      onSelectTutor();
      resolvedTutorTabRef.current?.focus();
    } else {
      onSelectInstructions();
      instructionsTabRef.current?.focus();
    }
  };

  return (
    <aside
      className="pane-right desk-guide"
      style={style}
      hidden={hidden}
      aria-label={messages.workbench.manualAriaLabel}
      data-testid="manual-pane"
      data-active-tab={showTutor ? "tutor" : "instructions"}
    >
      {tutorAvailable && (
        <>
          <div
            className="guide-tabs"
            role="tablist"
            aria-label={tw.rightTabsAriaLabel}
            data-testid="workshop-right-tabs"
            onKeyDown={handleTabListKeyDown}
          >
            <button
              ref={instructionsTabRef}
              type="button"
              role="tab"
              id="workshop-instructions-tab"
              className="guide-tab-btn"
              aria-selected={!showTutor}
              aria-controls="workshop-instructions-panel"
              tabIndex={!showTutor ? 0 : -1}
              onClick={onSelectInstructions}
            >
              <BookOpenIcon size={15} />
              <span>{tw.tabInstructions}</span>
            </button>
            <button
              ref={resolvedTutorTabRef}
              type="button"
              role="tab"
              id="workshop-tutor-tab"
              className="guide-tab-btn"
              aria-selected={showTutor}
              aria-controls="workshop-tutor-panel"
              aria-describedby={indicatorLabel ? "workshop-tutor-tab-status" : undefined}
              title={indicatorLabel ?? undefined}
              tabIndex={showTutor ? 0 : -1}
              onClick={onSelectTutor}
            >
              <SparklesIcon size={15} />
              <span>{tw.tabTutor}</span>
              {tutorIndicator !== "none" && (
                <span
                  className={`guide-tab-dot guide-tab-dot--${tutorIndicator}`}
                  data-testid="workshop-tutor-tab-indicator"
                  data-state={tutorIndicator}
                  aria-hidden="true"
                />
              )}
            </button>
          </div>
          {indicatorLabel && (
            <span id="workshop-tutor-tab-status" className="guide-tab-sr-status">
              {indicatorLabel}
            </span>
          )}
        </>
      )}

      <div className="desk-guide-body">
        <div
          role={tutorAvailable ? "tabpanel" : undefined}
          id="workshop-instructions-panel"
          aria-labelledby={tutorAvailable ? "workshop-instructions-tab" : undefined}
          className="desk-guide-panel"
          hidden={showTutor}
          data-testid="workshop-instructions-panel"
        >
          {instructionsContent}
        </div>
        {tutorAvailable && (
          <div
            role="tabpanel"
            id="workshop-tutor-panel"
            aria-labelledby="workshop-tutor-tab"
            className="desk-guide-panel"
            hidden={!showTutor}
            data-testid="workshop-tutor-panel"
          >
            {tutorContent}
          </div>
        )}
      </div>
    </aside>
  );
}
