import { useEffect, useId, useRef } from "react";
import type { Messages } from "../../i18n";
import { CloseIcon } from "../Icons";
import { trapFocusOnTab } from "../focusTrap";
import { getStudioShortcuts } from "./shortcutsList";

export interface ShortcutsModalProps {
  messages: Messages;
  onClose: () => void;
}

export function ShortcutsModal({ messages, onClose }: ShortcutsModalProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);
  const titleId = useId();
  const t = messages.shortcutsModal;
  const shortcuts = getStudioShortcuts(messages, "modal");

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    closeRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
      } else if (event.key === "Tab") {
        trapFocusOnTab(cardRef.current, event);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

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
          {shortcuts.map((item) => (
            <div key={item.id} className="studio-shortcut-row">
              <dt>{item.label}</dt>
              <dd>
                <kbd className="mono">{item.keys}</kbd>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
