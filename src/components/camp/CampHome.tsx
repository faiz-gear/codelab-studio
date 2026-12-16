import { useMemo, useState } from "react";
import type {
  CourseSummary,
  GlobalSettings,
  LearningActivitySummary,
  RecentWorkspace,
  ThemeMode,
} from "../../core/contracts";
import type { Messages } from "../../i18n";
import {
  FolderDownIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
  SettingsIcon,
} from "../Icons";
import { PreflightPopover } from "../PreflightPopover";
import type { RuntimePanelProps } from "../RuntimePanel";
import {
  LanguageMark,
  StudioBrand,
  StudioGlyph,
  type StudioGlyphName,
} from "../studio/StudioMarks";
import { CampActivityCard } from "./CampActivityCard";
import { CampCourseList } from "./CampCourseList";
import { CampHeroCard } from "./CampHeroCard";
import { CampWorkspacesView } from "./CampWorkspacesView";
import { resolveHeroCourse, resolveRecentTitle } from "./campModel";

export type CampView = "overview" | "catalog" | "workspaces";

export interface CampHomeProps {
  messages: Messages;
  settings: GlobalSettings;
  builtinCourses: readonly CourseSummary[];
  importedCourses: readonly CourseSummary[];
  recents: readonly RecentWorkspace[];
  activity: LearningActivitySummary;
  runtimePanel: RuntimePanelProps;
  onSelectCourse: (
    course: CourseSummary,
    options?: { exerciseIndex?: number; openChaptersPalette?: boolean }
  ) => void;
  onOpenRecentWorkspace: (
    workspacePath: string,
    options?: { exerciseIndex?: number; openChaptersPalette?: boolean }
  ) => void;
  onOpenQuickFind: (trigger?: HTMLElement | null) => void;
  onOpenImportModal: (trigger?: HTMLElement | null) => void;
  onOpenAuthorModal: (trigger?: HTMLElement | null) => void;
  onOpenShortcuts: (trigger?: HTMLElement | null) => void;
  onToggleHomeTheme: (nextTheme: ThemeMode) => void;
  onOpenSettings: (trigger: HTMLElement) => void;
}

const NAV_ROUTES: readonly { id: CampView; glyph: StudioGlyphName }[] = [
  { id: "overview", glyph: "grid" },
  { id: "catalog", glyph: "books" },
  { id: "workspaces", glyph: "code" },
];

export function CampHome({
  messages,
  settings,
  builtinCourses,
  importedCourses,
  recents,
  activity,
  runtimePanel,
  onSelectCourse,
  onOpenRecentWorkspace,
  onOpenQuickFind,
  onOpenImportModal,
  onOpenAuthorModal,
  onOpenShortcuts,
  onToggleHomeTheme,
  onOpenSettings,
}: CampHomeProps) {
  const [view, setView] = useState<CampView>("overview");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const t = messages.camp;
  const dark = settings.homeTheme === "dark";
  const hero = useMemo(
    () => resolveHeroCourse(builtinCourses, importedCourses, recents),
    [builtinCourses, importedCourses, recents]
  );

  const sidebarRecents = recents.slice(0, 5);
  const themeToggleLabel = dark ? t.switchHomeThemeToLight : t.switchHomeThemeToDark;

  const openHero = (options?: { exerciseIndex?: number; openChaptersPalette?: boolean }) => {
    if (!hero) return;
    if (hero.recent) {
      onOpenRecentWorkspace(hero.recent.workspacePath, options);
    } else {
      onSelectCourse(hero.course, options);
    }
  };

  return (
    <div
      className="camp"
      data-collapsed={sidebarCollapsed ? "true" : "false"}
      data-testid="camp-home"
      aria-label={t.ariaLabel}
    >
      <aside className="camp-side" aria-hidden={sidebarCollapsed || undefined}>
        <button
          type="button"
          className="camp-brand"
          aria-label={t.brandBackToOverview}
          onClick={() => setView("overview")}
        >
          <StudioBrand title={messages.brandTitle} />
        </button>

        <button
          type="button"
          className="lab-search"
          onClick={(event) => onOpenQuickFind(event.currentTarget)}
        >
          <StudioGlyph name="search" size={16} />
          <span>{t.quickFindButton}</span>
          <kbd className="mono">⌘K</kbd>
        </button>

        <nav className="camp-nav" aria-label={t.navLabel}>
          {NAV_ROUTES.map((route) => (
            <button
              key={route.id}
              type="button"
              className="camp-side-btn"
              aria-current={view === route.id ? "page" : undefined}
              onClick={() => setView(route.id)}
            >
              <StudioGlyph name={route.glyph} size={18} />
              <span>{t.views[route.id]}</span>
            </button>
          ))}
        </nav>

        <section className="camp-recents-section" aria-label={t.sidebar.recentHeading}>
          <h3>{t.sidebar.recentHeading}</h3>
          {sidebarRecents.length === 0 ? (
            <p className="camp-recents-empty">{t.sidebar.recentEmpty}</p>
          ) : (
            sidebarRecents.map((item) => {
              const title = resolveRecentTitle(item, builtinCourses, importedCourses);
              return (
                <button
                  key={item.workspacePath}
                  type="button"
                  className="camp-side-btn camp-side-recent"
                  title={item.workspacePath}
                  onClick={() => onOpenRecentWorkspace(item.workspacePath)}
                >
                  <LanguageMark language={item.language} size="sm" />
                  <span className="camp-side-recent-title">{title}</span>
                </button>
              );
            })
          )}
        </section>

        <div className="camp-foot">
          <button
            type="button"
            className="camp-side-btn"
            onClick={(event) => onOpenAuthorModal(event.currentTarget)}
          >
            <StudioGlyph name="add" size={18} />
            <span>{t.sidebar.newCourse}</span>
          </button>
          <button
            type="button"
            className="camp-side-btn"
            onClick={(event) => onOpenShortcuts(event.currentTarget)}
          >
            <StudioGlyph name="keyboard" size={18} />
            <span>{t.sidebar.shortcuts}</span>
          </button>
          <div className="camp-foot-runtime-wrap">
            <PreflightPopover
              {...runtimePanel}
              variant="sidebar"
              onOpenSettings={onOpenSettings}
            />
          </div>
        </div>
      </aside>

      <div className="camp-body">
        <div className="camp-wrap">
          <header className="camp-head">
            <button
              type="button"
              className="lab-icon camp-collapse-btn"
              aria-label={sidebarCollapsed ? t.expandSidebar : t.collapseSidebar}
              aria-expanded={!sidebarCollapsed}
              title={sidebarCollapsed ? t.expandSidebar : t.collapseSidebar}
              onClick={() => setSidebarCollapsed((prev) => !prev)}
            >
              {sidebarCollapsed ? (
                <PanelLeftOpenIcon size={19} />
              ) : (
                <PanelLeftCloseIcon size={19} />
              )}
            </button>

            <h1>{t.views[view]}</h1>

            <div className="camp-head-actions">
              <button
                type="button"
                className="lab-button"
                onClick={(event) => onOpenImportModal(event.currentTarget)}
              >
                <FolderDownIcon size={16} />
                <span>{t.importCourse}</span>
              </button>

              <button
                type="button"
                className="lab-icon"
                aria-label={themeToggleLabel}
                title={themeToggleLabel}
                onClick={() => onToggleHomeTheme(dark ? "light" : "dark")}
              >
                <StudioGlyph name={dark ? "sun" : "moon"} size={18} />
              </button>

              <button
                type="button"
                className="lab-icon"
                aria-label={messages.topbar.settingsLabel}
                title={messages.topbar.settingsTooltip}
                onClick={(event) => onOpenSettings(event.currentTarget)}
              >
                <SettingsIcon size={18} />
              </button>
            </div>
          </header>

          {view === "overview" && (
            <>
              {hero ? (
                <CampHeroCard
                  hero={hero}
                  dark={dark}
                  messages={messages}
                  onPrimaryAction={() => openHero()}
                  onSelectExerciseIndex={(exerciseIndex) => openHero({ exerciseIndex })}
                  onOpenChapters={() => openHero({ openChaptersPalette: true })}
                />
              ) : null}

              <div className="camp-split">
                <CampCourseList
                  mode="overview"
                  messages={messages}
                  builtinCourses={builtinCourses}
                  importedCourses={importedCourses}
                  recents={recents}
                  onSelectCourse={(course) => onSelectCourse(course)}
                />
                <CampActivityCard activity={activity} messages={messages} />
              </div>
            </>
          )}

          {view === "catalog" && (
            <CampCourseList
              mode="catalog"
              messages={messages}
              builtinCourses={builtinCourses}
              importedCourses={importedCourses}
              recents={recents}
              onSelectCourse={(course) => onSelectCourse(course)}
            />
          )}

          {view === "workspaces" && (
            <CampWorkspacesView
              messages={messages}
              locale={settings.locale}
              recents={recents}
              builtinCourses={builtinCourses}
              importedCourses={importedCourses}
              onOpenRecentWorkspace={(path) => onOpenRecentWorkspace(path)}
            />
          )}
        </div>
      </div>
    </div>
  );
}
