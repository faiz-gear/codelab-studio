import { ArcButton } from "./arc/ArcButton";
import { useState } from "react";
import {
  COURSE_LANGUAGES,
  courseSourceKey,
  type CourseLanguage,
  type CourseSummary,
  type Locale,
  type RecentWorkspace,
} from "../core/contracts";
import {
  COURSE_PLACEHOLDER_META,
  formatRelativeTime,
  interpolate,
  type Messages,
} from "../i18n";
import { ArcSegmentedControl } from "./arc/ArcSegmentedControl";
import { FolderDownIcon, FolderIcon, PlayIcon } from "./Icons";
import {
  getSelfCheckCompletedCount,
  type SelfCheckProgressIndex,
} from "./selfCheckStore";

export type LanguageFilter = "all" | CourseLanguage;

export interface WelcomeHomeProps {
  messages: Messages;
  locale: Locale;
  builtinCourses: CourseSummary[];
  importedCourses?: CourseSummary[];
  recents: RecentWorkspace[];
  selfCheckProgress?: SelfCheckProgressIndex;
  onOpenBuiltinCourse: (courseId: string) => void;
  onSelectImportedCourse?: (course: CourseSummary) => void;
  onOpenRecentWorkspace: (workspacePath: string) => void;
  onOpenImportModal: () => void;
  onOpenAuthorModal: () => void;
  onPlaceholderAction: (target: string) => void;
}

export function WelcomeHome({
  messages,
  locale,
  builtinCourses,
  importedCourses = [],
  recents,
  selfCheckProgress = {},
  onOpenBuiltinCourse,
  onSelectImportedCourse,
  onOpenRecentWorkspace,
  onOpenImportModal,
  onOpenAuthorModal,
  onPlaceholderAction,
}: WelcomeHomeProps) {
  const [languageFilter, setLanguageFilter] = useState<LanguageFilter>("all");
  const latestRecent = recents[0] ?? null;

  const builtinById = new Map<string, CourseSummary>();
  for (const course of builtinCourses) {
    builtinById.set(course.courseId, course);
  }

  const progressByCourse = new Map<string, RecentWorkspace>();
  for (const recent of recents) {
    if (!progressByCourse.has(recent.courseId)) {
      progressByCourse.set(recent.courseId, recent);
    }
  }

  const visibleBuiltinMeta = COURSE_PLACEHOLDER_META.filter(
    (course) => languageFilter === "all" || course.language === languageFilter
  );

  const visibleImported = importedCourses.filter(
    (course) =>
      languageFilter === "all" ||
      (course.language !== null && course.language === languageFilter)
  );

  const playableVisibleCount =
    visibleBuiltinMeta.filter((course) => builtinById.has(course.id)).length +
    visibleImported.length;

  const primaryCtaLabel = latestRecent
    ? interpolate(messages.welcome.primaryCtaContinue, {
        title: latestRecent.courseTitle,
      })
    : messages.welcome.primaryCtaStart;

  const latestRecentCompleted = latestRecent
    ? (() => {
        const matchedBuiltin = builtinById.get(latestRecent.courseId);
        const sourceKey = matchedBuiltin
          ? courseSourceKey(matchedBuiltin.source)
          : `builtin:${latestRecent.courseId}`;
        const localCount = getSelfCheckCompletedCount(
          selfCheckProgress,
          sourceKey,
          latestRecent.workspacePath
        );
        return Math.min(
          latestRecent.totalExercises,
          Math.max(latestRecent.completedExercises, localCount)
        );
      })()
    : 0;

  const handlePrimaryCta = () => {
    if (latestRecent) {
      onOpenRecentWorkspace(latestRecent.workspacePath);
      return;
    }
    const firstBuiltin = builtinCourses[0];
    if (firstBuiltin) {
      onOpenBuiltinCourse(firstBuiltin.courseId);
      return;
    }
    onPlaceholderAction(primaryCtaLabel);
  };

  return (
    <section
      className="welcome-scroll"
      aria-label={messages.welcome.ariaLabel}
    >
      <div className="welcome-inner">
        <section className="hero-panel">
          <h1>{messages.welcome.heroTitle}</h1>
          <p className="hero-sub">{messages.welcome.heroSubtitle}</p>

          <div className="hero-actions">
            <ArcButton
              type="button"
              className="btn btn--primary btn--lg"
              onClick={handlePrimaryCta}
            >
              <PlayIcon />
              <span>{primaryCtaLabel}</span>
            </ArcButton>
            <ArcButton
              type="button"
              className="btn btn--secondary btn--lg"
              onClick={onOpenImportModal}
            >
              <FolderDownIcon />
              <span>{messages.welcome.secondaryCtaImport}</span>
            </ArcButton>
          </div>

          <div className="hero-status">
            <span className="dot dot--ok" aria-hidden="true" />
            {latestRecent ? (
              <span>
                {interpolate(messages.welcome.resumeSummaryPrefix, {
                  title: latestRecent.courseTitle,
                })}{" "}
                <span className="mono">
                  ({latestRecentCompleted} / {latestRecent.totalExercises})
                </span>
              </span>
            ) : (
              <span>{messages.welcome.localFirstSummary}</span>
            )}
          </div>

          <div className="hero-foot">
            <span>{messages.welcome.footerDesktop}</span>
            <span>{messages.welcome.footerLanguages}</span>
          </div>
        </section>

        <section className="home-section">
          <div className="section-head">
            <div className="section-head-lead">
              <h2>{messages.welcome.coursesHeading}</h2>
              <ArcButton
                type="button"
                className="btn btn--ghost btn--xs"
                onClick={onOpenAuthorModal}
              >
                {messages.welcome.newCoursePack}
              </ArcButton>
            </div>
            <ArcSegmentedControl
              className="welcome-filter"
              options={[
                { value: "all", label: messages.welcome.filterAll },
                ...COURSE_LANGUAGES.map((language) => ({
                  value: language,
                  label: language,
                })),
              ]}
              value={languageFilter}
              label={messages.welcome.filterGroupLabel}
              onValueChange={setLanguageFilter}
            />
          </div>

          <div className="course-grid" data-testid="course-grid">
            {visibleImported.map((course) => {
              const sourceKey = courseSourceKey(course.source);
              const matchedRecent = progressByCourse.get(course.courseId);
              const localCount = getSelfCheckCompletedCount(
                selfCheckProgress,
                sourceKey,
                matchedRecent?.workspacePath ?? null
              );
              const total =
                matchedRecent?.totalExercises ?? course.totalExercises;
              const completed = Math.min(
                total,
                Math.max(matchedRecent?.completedExercises ?? 0, localCount)
              );
              const pct =
                total > 0
                  ? Math.min(100, Math.round((completed / total) * 100))
                  : 0;
              const sourceLabel =
                course.source.kind === "gitPack"
                  ? messages.coursePack.gitBadge
                  : messages.welcome.importedBadge;

              return (
                <button
                  key={sourceKey}
                  type="button"
                  className="course-card"
                  onClick={() => onSelectImportedCourse?.(course)}
                >
                  <div className="course-card-top">
                    <div className="course-card-badges">
                      {course.language ? (
                        <span className="lang-tag" data-lang={course.language}>
                          {course.language}
                        </span>
                      ) : null}
                      <span className="badge badge--neutral">{sourceLabel}</span>
                    </div>
                    {total > 0 ? (
                      <span className="mono muted course-card-progress">
                        {completed} / {total}
                      </span>
                    ) : null}
                  </div>
                  <h3>{course.title}</h3>
                  {course.description ? <p>{course.description}</p> : null}
                  {total > 0 ? (
                    <div className="course-card-foot">
                      <div className="prog-track" aria-hidden="true">
                        <div className="prog-fill" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  ) : null}
                </button>
              );
            })}

            {visibleBuiltinMeta.map((course) => {
              const builtin = builtinById.get(course.id);
              const available = Boolean(builtin);
              const copy = messages.welcome.courseTexts[course.id];
              const matchedRecent = progressByCourse.get(course.id);
              const sourceKey = builtin
                ? courseSourceKey(builtin.source)
                : `builtin:${course.id}`;
              const localCount = available
                ? getSelfCheckCompletedCount(
                    selfCheckProgress,
                    sourceKey,
                    matchedRecent?.workspacePath ?? null
                  )
                : 0;
              const total =
                matchedRecent?.totalExercises ??
                builtin?.totalExercises ??
                course.totalExercises;
              const completed = Math.min(
                total,
                Math.max(matchedRecent?.completedExercises ?? 0, localCount)
              );
              const pct =
                total > 0
                  ? Math.min(100, Math.round((completed / total) * 100))
                  : 0;
              const showZhManualBadge =
                available &&
                locale === "en-US" &&
                course.id === "go-goframe-practice";

              return (
                <button
                  key={course.id}
                  type="button"
                  disabled={!available}
                  className={
                    available ? "course-card" : "course-card course-card--upcoming"
                  }
                  onClick={() => {
                    if (builtin) {
                      onOpenBuiltinCourse(builtin.courseId);
                    }
                  }}
                >
                  <div className="course-card-top">
                    <div className="course-card-badges">
                      <span className="lang-tag" data-lang={course.language}>
                        {course.language}
                      </span>
                      {showZhManualBadge ? (
                        <span className="badge badge--neutral">
                          {messages.welcome.contentLanguageZhBadge}
                        </span>
                      ) : null}
                    </div>
                    {available ? (
                      <span className="mono muted course-card-progress">
                        {completed} / {total}
                      </span>
                    ) : (
                      <span className="badge badge--neutral">
                        {messages.welcome.comingSoonBadge}
                      </span>
                    )}
                  </div>
                  <h3>{copy.title}</h3>
                  <p>{copy.description}</p>
                  <div className="course-card-foot">
                    {available ? (
                      <div className="prog-track" aria-hidden="true">
                        <div className="prog-fill" style={{ width: `${pct}%` }} />
                      </div>
                    ) : (
                      <span className="course-card-upcoming-note">
                        {messages.welcome.comingSoonHint}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {languageFilter !== "all" && playableVisibleCount === 0 ? (
            <div className="course-filter-cta">
              <span>
                {interpolate(messages.welcome.comingSoonFilterHint, {
                  language: languageFilter,
                })}
              </span>
              <ArcButton
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={onOpenImportModal}
              >
                <FolderDownIcon size={13} />
                <span>
                  {interpolate(messages.welcome.importForLanguageCta, {
                    language: languageFilter,
                  })}
                </span>
              </ArcButton>
            </div>
          ) : null}
        </section>

        <section className="home-section">
          <div className="section-head">
            <h2>{messages.welcome.recentHeading}</h2>
          </div>

          <div className="recent-list" data-testid="recent-workspace-list">
            {recents.length === 0 ? (
              <div className="recent-empty">
                <p className="recent-empty-title">
                  {messages.welcome.recentEmptyTitle}
                </p>
                <p className="recent-empty-hint">
                  {messages.welcome.recentEmptyHint}
                </p>
              </div>
            ) : (
              recents.map((item) => {
                const matchedBuiltin = builtinById.get(item.courseId);
                const sourceKey = matchedBuiltin
                  ? courseSourceKey(matchedBuiltin.source)
                  : `builtin:${item.courseId}`;
                const localCount = getSelfCheckCompletedCount(
                  selfCheckProgress,
                  sourceKey,
                  item.workspacePath
                );
                const completed = Math.min(
                  item.totalExercises,
                  Math.max(item.completedExercises, localCount)
                );
                return (
                  <button
                    key={item.workspacePath}
                    type="button"
                    className="recent-row"
                    onClick={() => onOpenRecentWorkspace(item.workspacePath)}
                  >
                    <span className="muted" aria-hidden="true">
                      <FolderIcon />
                    </span>
                    <span className="recent-title">{item.courseTitle}</span>
                    <span className="mono recent-path" title={item.workspacePath}>
                      {item.workspacePath}
                    </span>
                    <span className="mono recent-meta">
                      {completed}/{item.totalExercises}
                    </span>
                    <span className="recent-meta">
                      {formatRelativeTime(item.lastOpenedAt, locale)}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </section>
      </div>
    </section>
  );
}
