import { ArcButton } from "./arc/ArcButton";
import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type RefObject } from "react";
import {
  courseSourceKey,
  type CourseSummary,
  type LoadedCourse,
} from "../core/contracts";
import type { Messages } from "../i18n";
import { PreflightPopover } from "./PreflightPopover";
import type { RuntimePanelProps } from "./RuntimePanel";
import {
  BrandMarkIcon,
  ChevronDownIcon,
  FolderDownIcon,
  HomeIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
  SettingsIcon,
  SlidersIcon,
} from "./Icons";

export interface TopBarProps {
  messages: Messages;
  builtinCourses: CourseSummary[];
  importedCourses: CourseSummary[];
  activeCourse: LoadedCourse | null;
  completedExercises?: number;
  focusMode: boolean;
  appearanceOpen: boolean;
  appearanceTriggerRef: RefObject<HTMLButtonElement | null>;
  onGoHome: () => void;
  onSelectCourse: (course: CourseSummary) => void;
  onOpenImportModal: () => void;
  onToggleFocusMode: () => void;
  onOpenAppearance: () => void;
  runtimePanel: RuntimePanelProps;
  runtimeSettingsOpen: boolean;
  onOpenRuntimeSettings: (trigger: HTMLElement) => void;
}

export function TopBar({
  messages,
  builtinCourses,
  importedCourses,
  activeCourse,
  completedExercises = 0,
  focusMode,
  appearanceOpen,
  appearanceTriggerRef,
  onGoHome,
  onSelectCourse,
  onOpenImportModal,
  onToggleFocusMode,
  onOpenAppearance,
  runtimePanel,
  runtimeSettingsOpen,
  onOpenRuntimeSettings,
}: TopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const courseTriggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setMenuOpen(false);
        courseTriggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  function handleTriggerKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!menuOpen) {
        setMenuOpen(true);
        window.requestAnimationFrame(() => {
          const items = menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)');
          if (!items || items.length === 0) return;
          const target = event.key === "ArrowUp" ? items[items.length - 1] : items[0];
          target?.focus();
        });
      }
    }
  }

  function handleMenuKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (
      event.key !== "ArrowDown" &&
      event.key !== "ArrowUp" &&
      event.key !== "Home" &&
      event.key !== "End"
    ) {
      return;
    }
    const items = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')
    );
    if (items.length === 0) return;
    event.preventDefault();
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    const next =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? items.length - 1
          : event.key === "ArrowDown"
            ? (index + 1) % items.length
            : index <= 0
              ? items.length - 1
              : index - 1;
    items[next]?.focus();
  }

  const activeSourceKey = activeCourse && courseSourceKey(activeCourse.source);
  const builtinTitle = activeCourse?.isBuiltin
    ? messages.welcome.courseTexts[activeCourse.courseId]?.title
    : undefined;
  const activeTitle = builtinTitle ?? activeCourse?.title ?? messages.topbar.courseMenuEmpty;

  return (
    <header className="topbar">
      <ArcButton
        type="button"
        className="brand"
        title={messages.topbar.homeTooltip}
        onClick={onGoHome}
      >
        <span className="brand-mark">
          <BrandMarkIcon />
        </span>
        <span>{messages.brandTitle}</span>
      </ArcButton>

      <div ref={dropdownRef} className="course-dd">
        <ArcButton
          ref={courseTriggerRef}
          type="button"
          className="course-trigger"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-label={messages.topbar.courseMenuLabel}
          onClick={() => setMenuOpen((open) => !open)}
          onKeyDown={handleTriggerKeyDown}
        >
          {activeCourse?.language ? (
            <span className="lang-tag" data-lang={activeCourse.language}>
              {activeCourse.language}
            </span>
          ) : null}
          <span className="course-trigger-title">{activeTitle}</span>
          <ChevronDownIcon size={13} />
        </ArcButton>

        {menuOpen ? (
          <div
            ref={menuRef}
            className="dd-menu"
            role="menu"
            aria-label={messages.topbar.courseMenuLabel}
            onKeyDown={handleMenuKeyDown}
          >
            {builtinCourses.length > 0 ? (
              <div className="dd-group">
                <div className="dd-group-label">
                  {messages.topbar.builtinGroupLabel}
                </div>
                {builtinCourses.map((course) => {
                  const displayTitle =
                    messages.welcome.courseTexts[course.courseId]?.title ??
                    course.title;
                  const isActive = activeSourceKey === courseSourceKey(course.source);
                  return (
                    <ArcButton
                      key={course.courseId}
                      type="button"
                      role="menuitem"
                      className={`dd-item${isActive ? " is-active" : ""}`}
                      onClick={() => {
                        setMenuOpen(false);
                        onSelectCourse(course);
                      }}
                    >
                      {course.language ? (
                        <span className="lang-tag" data-lang={course.language}>
                          {course.language}
                        </span>
                      ) : null}
                      <span className="dd-item-title">{displayTitle}</span>
                      <span className="mono muted dd-item-meta">
                        {course.totalExercises}
                      </span>
                    </ArcButton>
                  );
                })}
              </div>
            ) : null}

            {importedCourses.length > 0 ? (
              <div className="dd-group">
                <div className="dd-group-label">
                  {messages.topbar.importedGroupLabel}
                </div>
                {importedCourses.map((course) => {
                  const isActive = activeSourceKey === courseSourceKey(course.source);
                  return (
                    <ArcButton
                      key={courseSourceKey(course.source)}
                      type="button"
                      role="menuitem"
                      className={`dd-item${isActive ? " is-active" : ""}`}
                      onClick={() => {
                        setMenuOpen(false);
                        onSelectCourse(course);
                      }}
                    >
                      {course.language ? (
                        <span className="lang-tag" data-lang={course.language}>
                          {course.language}
                        </span>
                      ) : null}
                      <span className="dd-item-title">{course.title}</span>
                      <span className="mono muted dd-item-meta">
                        {course.totalChapters}
                      </span>
                    </ArcButton>
                  );
                })}
              </div>
            ) : null}

            <div className="dd-sep" role="separator" />

            <ArcButton
              type="button"
              role="menuitem"
              className="dd-item"
              onClick={() => {
                setMenuOpen(false);
                onOpenImportModal();
              }}
            >
              <FolderDownIcon size={14} />
              <span className="dd-item-title">
                {messages.topbar.importLocalAction}
              </span>
            </ArcButton>

            {activeCourse ? (
              <ArcButton
                type="button"
                role="menuitem"
                className="dd-item"
                onClick={() => {
                  setMenuOpen(false);
                  onGoHome();
                }}
              >
                <HomeIcon size={14} />
                <span className="dd-item-title">
                  {messages.topbar.backToHomeAction}
                </span>
              </ArcButton>
            ) : null}
          </div>
        ) : null}
      </div>

      {activeCourse ? (
        <span
          className="badge badge--neutral mono topbar-progress"
          title={messages.topbar.progressLabel}
          data-testid="topbar-exercise-progress"
        >
          {completedExercises} / {activeCourse.totalExercises}
        </span>
      ) : null}

      <div className="top-right">
        {activeCourse ? (
          <ArcButton
            type="button"
            className="btn btn--ghost btn--sm btn--pill topbar-focus-button"
            aria-label={messages.topbar.focusModeLabel}
            aria-pressed={focusMode}
            title={messages.topbar.focusModeTooltip}
            onClick={onToggleFocusMode}
          >
            {focusMode ? (
              <PanelLeftOpenIcon size={14} />
            ) : (
              <PanelLeftCloseIcon size={14} />
            )}
            <span className="topbar-action-label">{messages.topbar.focusModeLabel}</span>
          </ArcButton>
        ) : null}

        <PreflightPopover
          {...runtimePanel}
          activeLanguage={activeCourse?.language ?? null}
          onOpenSettings={onOpenRuntimeSettings}
        />

        <ArcButton
          ref={appearanceTriggerRef}
          type="button"
          className="btn btn--ghost btn--sm btn--pill topbar-appearance-button"
          title={messages.topbar.appearanceTooltip}
          aria-expanded={appearanceOpen}
          aria-haspopup="dialog"
          onClick={onOpenAppearance}
        >
          <SlidersIcon />
          <span className="topbar-action-label">{messages.topbar.appearance}</span>
        </ArcButton>

        <ArcButton
          type="button"
          className="btn btn--ghost btn--icon btn--sm btn--pill"
          aria-label={messages.topbar.settingsLabel}
          title={messages.topbar.settingsTooltip}
          aria-haspopup="dialog"
          aria-expanded={runtimeSettingsOpen}
          onClick={(event) => onOpenRuntimeSettings(event.currentTarget)}
        >
          <SettingsIcon />
        </ArcButton>
      </div>
    </header>
  );
}
