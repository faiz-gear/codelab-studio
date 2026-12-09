import { ArcButton } from "./arc/ArcButton";
import { useEffect, useRef, type RefObject } from "react";
import type { Chapter } from "../core/contracts";
import { interpolate, type Messages } from "../i18n";
import { CloseIcon } from "./Icons";
import { useDialogFocusTrap } from "./useDialogFocusTrap";

export interface ChapterOutlineDrawerProps {
  open: boolean;
  chapters: Chapter[];
  totalExercises: number;
  activeChapterId: string;
  messages: Messages;
  triggerRef?: RefObject<HTMLButtonElement | null>;
  onSelectChapter: (chapterId: string) => void;
  onClose: () => void;
}

export function ChapterOutlineDrawer({
  open,
  chapters,
  totalExercises,
  activeChapterId,
  messages,
  triggerRef,
  onSelectChapter,
  onClose,
}: ChapterOutlineDrawerProps) {
  const drawerRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useDialogFocusTrap(drawerRef, open);

  useEffect(() => {
    if (!open) return;

    const frame = window.requestAnimationFrame(() => {
      const activeItem = drawerRef.current?.querySelector<HTMLButtonElement>(
        '[aria-current="step"]'
      );
      (activeItem ?? closeButtonRef.current)?.focus();
    });

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (drawerRef.current?.contains(target)) return;
      if (triggerRef?.current?.contains(target)) return;
      onClose();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        queueMicrotask(() => triggerRef?.current?.focus());
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose, triggerRef]);

  if (!open) return null;

  const t = messages.workbench;

  return (
    <div
      ref={drawerRef}
      className="outline-drawer"
      role="dialog"
      aria-label={t.outlineTitle}
      data-testid="chapter-outline-drawer"
    >
      <div className="outline-head">
        <div>
          <strong className="outline-title">{t.outlineTitle}</strong>
          <p className="outline-summary mono">
            {interpolate(t.outlineSummary, {
              chapters: chapters.length,
              exercises: totalExercises,
            })}
          </p>
        </div>
        <ArcButton
          ref={closeButtonRef}
          type="button"
          className="btn btn--ghost btn--icon btn--xs"
          aria-label={t.outlineClose}
          onClick={() => {
            onClose();
            queueMicrotask(() => triggerRef?.current?.focus());
          }}
        >
          <CloseIcon size={13} />
        </ArcButton>
      </div>

      <ul className="outline-list">
        {chapters.map((chapter, index) => {
          const isActive = chapter.chapterId === activeChapterId;
          const isGuide = chapter.kind === "guide";
          return (
            <li key={chapter.chapterId}>
              <ArcButton
                type="button"
                aria-current={isActive ? "step" : undefined}
                className={`ch-item${isActive ? " is-active" : ""}`}
                onClick={() => {
                  onSelectChapter(chapter.chapterId);
                  onClose();
                }}
              >
                <span className="ch-index mono">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="ch-name">{chapter.title}</span>
                <span
                  className={`badge ch-kind ${
                    isGuide ? "badge--neutral" : "badge--accent"
                  }`}
                >
                  {isGuide ? t.chapterKindGuide : t.chapterKindExercise}
                </span>
              </ArcButton>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
