import type { CSSProperties, ReactNode, RefObject } from "react";
import type { Messages } from "../../i18n";
import { BookOpenIcon, SparklesIcon } from "../Icons";

export interface WorkshopRightPaneProps {
  messages: Messages;
  tutorAvailable: boolean;
  tutorOpen: boolean;
  tutorTabRef?: RefObject<HTMLButtonElement | null>;
  onSelectInstructions: () => void;
  onSelectTutor: () => void;
  instructionsContent: ReactNode;
  tutorContent: ReactNode;
  style?: CSSProperties;
  hidden?: boolean;
}

export function WorkshopRightPane({
  messages,
  tutorAvailable,
  tutorOpen,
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
        <div
          className="guide-tabs"
          role="group"
          aria-label={tw.rightTabsAriaLabel}
          data-testid="workshop-right-tabs"
        >
          <button
            type="button"
            className="guide-tab-btn"
            aria-pressed={!showTutor}
            onClick={onSelectInstructions}
          >
            <BookOpenIcon size={15} />
            <span>{tw.tabInstructions}</span>
          </button>
          <button
            ref={tutorTabRef}
            type="button"
            className="guide-tab-btn"
            aria-pressed={showTutor}
            onClick={onSelectTutor}
          >
            <SparklesIcon size={15} />
            <span>{tw.tabTutor}</span>
          </button>
        </div>
      )}

      <div className="desk-guide-body">
        {showTutor ? tutorContent : instructionsContent}
      </div>
    </aside>
  );
}
