import { useEffect, useId, useRef } from "react";
import type { Messages } from "../../i18n";
import { CloseIcon } from "../Icons";
import { trapFocusOnTab } from "../focusTrap";

export interface ShortcutsModalProps {
  messages: Messages;
  onClose: () => void;
}

export function ShortcutsModal({ messages, onClose }: ShortcutsModalProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const titleId = useId();
  const t = messages.shortcutsModal;

  useEffect(() => {
    closeRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      } else if (event.key === "Tab") {
        trapFocusOnTab(cardRef.current, event);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="studio-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={cardRef}
        className="studio-modal-card studio-shortcuts-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className="studio-modal-head">
          <h2 id={titleId}>{t.title}</h2>
          <button
            ref={closeRef}
            type="button"
            className="lab-icon"
            aria-label={t.close}
            onClick={onClose}
          >
            <CloseIcon size={18} />
          </button>
        </header>

        <dl className="studio-shortcuts-list">
          <div className="studio-shortcut-row">
            <dt>{t.quickFind}</dt>
            <dd>
              <kbd className="mono">⌘/Ctrl + K</kbd>
            </dd>
          </div>
          <div className="studio-shortcut-row">
            <dt>{t.focusMode}</dt>
            <dd>
              <kbd className="mono">⌘/Ctrl + B</kbd>
            </dd>
          </div>
          <div className="studio-shortcut-row">
            <dt>{t.saveFile}</dt>
            <dd>
              <kbd className="mono">⌘/Ctrl + S</kbd>
            </dd>
          </div>
          <div className="studio-shortcut-row">
            <dt>{t.runChecks}</dt>
            <dd>
              <kbd className="mono">⌘/Ctrl + Enter</kbd>
            </dd>
          </div>
          <div className="studio-shortcut-row">
            <dt>{t.closeOverlay}</dt>
            <dd>
              <kbd className="mono">Esc</kbd>
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
