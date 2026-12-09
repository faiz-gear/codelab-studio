import { ArcButton } from "./arc/ArcButton";
import { ArcSegmentedControl } from "./arc/ArcSegmentedControl";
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
  formatRelativeTime,
  interpolate,
  type Messages,
} from "../i18n";
import { FolderDownIcon, FolderIcon, PlayIcon } from "./Icons";

export type LanguageFilter = "all" | CourseLanguage;

export interface WelcomeHomeProps {
  messages: Messages;
  locale: Locale;
  builtinCourses: CourseSummary[];
  importedCourses?: CourseSummary[];
  recents: RecentWorkspace[];
  onOpenBuiltinCourse: (courseId: string) => void;
  onSelectImportedCourse?: (course: CourseSummary) => void;
  onOpenRecentWorkspace: (workspacePath: string) => void;
  onOpenImportModal: () => void;
  onOpenAuthorModal: () => void;
}

export function WelcomeHome({
  messages,
  locale,
  builtinCourses,
  importedCourses = [],
  recents,
  onOpenBuiltinCourse,
  onSelectImportedCourse,
  onOpenRecentWorkspace,
  onOpenImportModal,
  onOpenAuthorModal,
}: WelcomeHomeProps) {
  const [languageFilter, setLanguageFilter] = useState<LanguageFilter>("all");
  const latestRecent = recents[0] ?? null;

  const isBuiltinRecent = (recent: RecentWorkspace): boolean =>
    !recent.courseSource || recent.courseSource.kind === "builtin";

  const progressByCourse = new Map<string, RecentWorkspace>();
  for (const recent of recents) {
    if (isBuiltinRecent(recent) && !progressByCourse.has(recent.courseId)) {
      progressByCourse.set(recent.courseId, recent);
    }
  }

  const builtinById = new Map<string, CourseSummary>(
    builtinCourses.map((course) => [course.courseId, course])
  );

  const visibleCourses = builtinCourses.filter(
    (course) => languageFilter === "all" || course.language === languageFilter
  );

  const visibleImported = importedCourses.filter(
    (course) =>
      languageFilter === "all" ||
      (course.language !== null && course.language === languageFilter)
  );

  const resolveRecentTitle = (recent: RecentWorkspace): string => {
    if (isBuiltinRecent(recent)) {
      const builtin = builtinById.get(recent.courseId);
      if (builtin) {
        return builtin.title;
      }
    }
    return recent.courseTitle;
  };

  const primaryCtaLabel = latestRecent
    ? interpolate(messages.welcome.primaryCtaContinue, {
        title: resolveRecentTitle(latestRecent),
      })
    : messages.welcome.primaryCtaStart;

  const handlePrimaryCta = () => {
    if (latestRecent) {
      onOpenRecentWorkspace(latestRecent.workspacePath);
      return;
    }
    const firstBuiltin = builtinCourses[0];
    if (firstBuiltin) {
      onOpenBuiltinCourse(firstBuiltin.courseId);
    }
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
                  title: resolveRecentTitle(latestRecent),
                })}{" "}
                <span className="mono">
                  ({latestRecent.completedExercises} / {latestRecent.totalExercises})
                </span>
              </span>
            ) : (
              <span>{messages.welcome.localFirstSummary}</span>
            )}
          </div>

          <div className="hero-foot">
            <span>{messages.welcome.footerDesktop}</span>
            <span aria-hidden="true">·</span>
            <span>{messages.welcome.footerLanguages}</span>
            <span aria-hidden="true">·</span>
            <span>{messages.welcome.footerTutor}</span>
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
              const total = course.totalExercises;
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
                        0 / {total}
                      </span>
                    ) : null}
                  </div>
                  <h3>{course.title}</h3>
                  {course.description ? <p>{course.description}</p> : null}
                </button>
              );
            })}

            {visibleCourses.map((course) => {
              const matchedRecent = progressByCourse.get(course.courseId);
              const completed = matchedRecent?.completedExercises ?? 0;
              const total =
                matchedRecent?.totalExercises ?? course.totalExercises;
              const pct =
                total > 0
                  ? Math.min(100, Math.round((completed / total) * 100))
                  : 0;

              return (
                <button
                  key={course.courseId}
                  type="button"
                  className="course-card"
                  onClick={() => onOpenBuiltinCourse(course.courseId)}
                >
                  <div className="course-card-top">
                    {course.language ? (
                      <span className="lang-tag" data-lang={course.language}>
                        {course.language}
                      </span>
                    ) : null}
                    <span className="mono muted course-card-progress">
                      {completed} / {total}
                    </span>
                  </div>
                  <h3>{course.title}</h3>
                  <p>{course.description}</p>
                  <div className="course-card-foot">
                    <div className="prog-track" aria-hidden="true">
                      <div className="prog-fill" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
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
              recents.map((item) => (
                <button
                  key={item.workspacePath}
                  type="button"
                  className="recent-row"
                  onClick={() => onOpenRecentWorkspace(item.workspacePath)}
                >
                  <span className="muted" aria-hidden="true">
                    <FolderIcon />
                  </span>
                  <span className="recent-title">{resolveRecentTitle(item)}</span>
                  <span className="mono recent-path" title={item.workspacePath}>
                    {item.workspacePath}
                  </span>
                  <span className="mono recent-meta">
                    {item.completedExercises}/{item.totalExercises}
                  </span>
                  <span className="recent-meta">
                    {formatRelativeTime(item.lastOpenedAt, locale)}
                  </span>
                </button>
              ))
            )}
          </div>
        </section>
      </div>
    </section>
  );
}
