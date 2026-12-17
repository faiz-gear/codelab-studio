import type { ReactNode } from "react";
import type { Chapter, CourseLanguage, ThemeMode } from "../../core/contracts";
import { formatChapterTitle, interpolate, type Messages } from "../../i18n";
import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, SettingsIcon } from "../Icons";
import { PreflightPopover } from "../PreflightPopover";
import type { RuntimePanelProps } from "../RuntimePanel";
import { StudioBrand, StudioGlyph } from "../studio/StudioMarks";

export interface WorkshopTopBarProps {
  messages: Messages;
  workbenchTheme: ThemeMode;
  focusMode: boolean;
  chapters: readonly Chapter[];
  activeChapterId: string;
  totalExercises: number;
  courseLanguage?: CourseLanguage | null;
  runtimePanel?: RuntimePanelProps;
  leadingExtra?: ReactNode;
  onGoHome: () => void;
  onOpenQuickFind: (trigger: HTMLElement) => void;
  onOpenChapterPicker: (trigger: HTMLElement) => void;
  onSelectChapter: (chapterId: string) => void;
  onToggleFocusMode: () => void;
  onToggleWorkshopTheme: (nextTheme: ThemeMode) => void;
  onOpenRuntimeSettings: (trigger: HTMLElement) => void;
  onOpenSettings: (trigger: HTMLElement) => void;
}

export function WorkshopTopBar({
  messages,
  workbenchTheme,
  focusMode,
  chapters,
  activeChapterId,
  totalExercises,
  courseLanguage = null,
  runtimePanel,
  leadingExtra,
  onGoHome,
  onOpenQuickFind,
  onOpenChapterPicker,
  onSelectChapter,
  onToggleFocusMode,
  onToggleWorkshopTheme,
  onOpenRuntimeSettings,
  onOpenSettings,
}: WorkshopTopBarProps) {
  const tw = messages.workshop;
  const tb = messages.workbench;
  const isDark = workbenchTheme === "dark";

  const activeIndex = Math.max(
    0,
    chapters.findIndex((ch) => ch.chapterId === activeChapterId)
  );
  const activeChapter = chapters[activeIndex] ?? null;
  const prevChapter = activeIndex > 0 ? chapters[activeIndex - 1] : null;
  const nextChapter = activeIndex + 1 < chapters.length ? chapters[activeIndex + 1] : null;

  let exerciseOrdinal: number | null = null;
  if (activeChapter?.kind === "exercise") {
    let count = 0;
    for (const ch of chapters) {
      if (ch.kind === "exercise") count += 1;
      if (ch.chapterId === activeChapter.chapterId) {
        exerciseOrdinal = count;
        break;
      }
    }
  }

  const chapterJumpLabel =
    activeChapter?.kind === "exercise" && exerciseOrdinal !== null
      ? interpolate(tb.exerciseCounter, {
          current: exerciseOrdinal,
          total: totalExercises,
        })
      : activeChapter
        ? formatChapterTitle(activeChapter, messages)
        : "";

  const focusLabel = focusMode ? tb.focusRailExpand : messages.topbar.focusModeLabel;
  const focusTitle = focusMode ? tb.focusRailExpand : messages.topbar.focusModeTooltip;
  const themeLabel = isDark ? tw.switchWorkshopThemeToLight : tw.switchWorkshopThemeToDark;

  return (
    <header
      className="desk-top"
      aria-label={tw.topbarAriaLabel}
      data-testid="workshop-topbar"
    >
      <div className="desk-top-left">
        <button
          type="button"
          className="desk-home"
          aria-label={tw.backHome}
          title={tw.backHome}
          data-testid="workshop-back-home"
          onClick={onGoHome}
        >
          <ChevronLeftIcon size={17} />
          <StudioBrand title={messages.brandTitle} />
        </button>
        {leadingExtra}
      </div>

      <div className="desk-top-center">
        <button
          type="button"
          className="lab-search desk-search"
          aria-label={tw.quickFind}
          data-testid="workshop-quick-find"
          onClick={(event) => onOpenQuickFind(event.currentTarget)}
        >
          <StudioGlyph name="search" size={15} />
          <span className="desk-search-label">{tw.quickFind}</span>
          <kbd>⌘K</kbd>
        </button>

        {chapters.length > 0 && activeChapter && (
          <div className="desk-jump" data-testid="workshop-chapter-nav">
            <button
              type="button"
              className="lab-icon desk-jump-btn"
              aria-label={tb.prevChapter}
              title={tb.prevChapter}
              disabled={!prevChapter}
              onClick={() => {
                if (prevChapter) onSelectChapter(prevChapter.chapterId);
              }}
            >
              <ChevronLeftIcon size={16} />
            </button>
            <button
              type="button"
              className="lab-button ghost desk-jump-current"
              title={tw.chapterPickerTitle}
              data-testid="workshop-chapter-jump"
              onClick={(event) => onOpenChapterPicker(event.currentTarget)}
            >
              <span
                className={
                  activeChapter.kind === "exercise" && exerciseOrdinal !== null
                    ? "desk-jump-label mono"
                    : "desk-jump-label"
                }
                data-testid="manual-chapter-pos"
              >
                {chapterJumpLabel}
              </span>
              <ChevronDownIcon size={14} />
            </button>
            <button
              type="button"
              className="lab-icon desk-jump-btn"
              aria-label={tb.nextChapter}
              title={tb.nextChapter}
              disabled={!nextChapter}
              onClick={() => {
                if (nextChapter) onSelectChapter(nextChapter.chapterId);
              }}
            >
              <ChevronRightIcon size={16} />
            </button>
          </div>
        )}
      </div>

      <div className="desk-top-tools">
        {runtimePanel && (
          <PreflightPopover
            {...runtimePanel}
            activeLanguage={courseLanguage}
            variant="topbar"
            onOpenSettings={onOpenRuntimeSettings}
          />
        )}
        <button
          type="button"
          className="lab-icon"
          aria-pressed={focusMode}
          aria-label={focusLabel}
          title={focusTitle}
          data-testid="workshop-focus-toggle"
          onClick={onToggleFocusMode}
        >
          <StudioGlyph name={focusMode ? "shrink" : "expand"} size={17} />
        </button>
        <button
          type="button"
          className="lab-icon"
          aria-label={themeLabel}
          title={themeLabel}
          data-testid="workshop-theme-toggle"
          onClick={() => onToggleWorkshopTheme(isDark ? "light" : "dark")}
        >
          <StudioGlyph name={isDark ? "sun" : "moon"} size={17} />
        </button>
        <button
          type="button"
          className="lab-icon"
          aria-label={messages.topbar.settingsLabel}
          title={messages.topbar.settingsTooltip}
          data-testid="workshop-settings-button"
          onClick={(event) => onOpenSettings(event.currentTarget)}
        >
          <SettingsIcon size={17} />
        </button>
      </div>
    </header>
  );
}
