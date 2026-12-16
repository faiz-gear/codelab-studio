import { useMemo, useState } from "react";
import {
  COURSE_LANGUAGES,
  courseSourceKey,
  type CourseLanguage,
  type CourseSummary,
  type RecentWorkspace,
} from "../../core/contracts";
import type { Messages } from "../../i18n";
import { ChevronRightIcon } from "../Icons";
import { Select, type SelectOption } from "../Select";
import { LanguageMark } from "../studio/StudioMarks";
import {
  filterCourses,
  resolveCourseProgress,
  type CourseLanguageFilter,
  type CourseStatusFilter,
} from "./campModel";

type OverviewFilter = "all" | "active" | "new" | CourseLanguage;

export interface CampCourseListProps {
  mode: "overview" | "catalog";
  messages: Messages;
  builtinCourses: readonly CourseSummary[];
  importedCourses: readonly CourseSummary[];
  recents: readonly RecentWorkspace[];
  onSelectCourse: (course: CourseSummary) => void;
}

export function CampCourseList({
  mode,
  messages,
  builtinCourses,
  importedCourses,
  recents,
  onSelectCourse,
}: CampCourseListProps) {
  const [overviewFilter, setOverviewFilter] = useState<OverviewFilter>("all");
  const [statusFilter, setStatusFilter] = useState<CourseStatusFilter>("all");
  const [languageFilter, setLanguageFilter] = useState<CourseLanguageFilter>("all");

  const t = messages.camp.courses;
  const allCourses = useMemo(
    () => [...importedCourses, ...builtinCourses],
    [builtinCourses, importedCourses]
  );

  const visibleCourses = useMemo(() => {
    if (mode === "catalog") {
      return filterCourses(allCourses, recents, statusFilter, languageFilter);
    }
    const status: CourseStatusFilter =
      overviewFilter === "active" || overviewFilter === "new" ? overviewFilter : "all";
    const language: CourseLanguageFilter =
      overviewFilter === "all" || overviewFilter === "active" || overviewFilter === "new"
        ? "all"
        : overviewFilter;
    return filterCourses(allCourses, recents, status, language);
  }, [allCourses, languageFilter, mode, overviewFilter, recents, statusFilter]);

  const overviewOptions: SelectOption<OverviewFilter>[] = [
    { value: "all", label: t.filterAll },
    { value: "active", label: t.filterActive },
    { value: "new", label: t.filterNew },
    ...COURSE_LANGUAGES.map((lang) => ({ value: lang, label: lang })),
  ];

  const statusOptions: SelectOption<CourseStatusFilter>[] = [
    { value: "all", label: t.filterAll },
    { value: "active", label: t.filterActive },
    { value: "new", label: t.filterNew },
  ];

  const languageOptions: SelectOption<CourseLanguageFilter>[] = [
    { value: "all", label: t.filterAllLanguages },
    ...COURSE_LANGUAGES.map((lang) => ({ value: lang, label: lang })),
  ];

  const heading = mode === "catalog" ? t.catalogHeading : t.myCoursesHeading;

  return (
    <section className="camp-list">
      <header className="camp-list-head">
        <h2>
          {heading}
          <span className="camp-list-count mono">{visibleCourses.length}</span>
        </h2>

        <div className="camp-list-filters">
          {mode === "catalog" ? (
            <>
              <Select<CourseStatusFilter>
                size="sm"
                className="camp-filter-select"
                value={statusFilter}
                options={statusOptions}
                aria-label={t.statusFilterLabel}
                onChange={setStatusFilter}
              />
              <Select<CourseLanguageFilter>
                size="sm"
                className="camp-filter-select"
                value={languageFilter}
                options={languageOptions}
                aria-label={t.languageFilterLabel}
                onChange={setLanguageFilter}
              />
            </>
          ) : (
            <Select<OverviewFilter>
              size="sm"
              className="camp-filter-select"
              value={overviewFilter}
              options={overviewOptions}
              aria-label={t.filterLabel}
              onChange={setOverviewFilter}
            />
          )}
        </div>
      </header>

      <div className="camp-course-rows" data-testid="course-grid">
        {visibleCourses.length === 0 ? (
          <p className="camp-empty-note">{t.emptyFiltered}</p>
        ) : (
          visibleCourses.map((course) => {
            const key = courseSourceKey(course.source);
            const { completed, total } = resolveCourseProgress(course, recents);
            const pct =
              total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 0;
            const sourceLabel = course.isBuiltin
              ? mode === "catalog"
                ? t.builtinBadge
                : null
              : course.source.kind === "gitPack"
                ? messages.coursePack.gitBadge
                : messages.welcome.importedBadge;

            return (
              <button
                key={key}
                type="button"
                className="camp-row"
                onClick={() => onSelectCourse(course)}
              >
                <LanguageMark language={course.language} size="md" />
                <span className="camp-title">
                  <span className="camp-title-line">
                    <strong>{course.title}</strong>
                    {course.language ? (
                      <span className="camp-badge camp-badge--lang">
                        {course.language}
                      </span>
                    ) : null}
                    {sourceLabel ? (
                      <span className="camp-badge">{sourceLabel}</span>
                    ) : null}
                  </span>
                  {course.description ? (
                    <span className="camp-desc">{course.description}</span>
                  ) : null}
                </span>

                {total > 0 ? (
                  <span className="camp-ratio">
                    <span>
                      {completed} / {total}
                    </span>
                    <span className="camp-ratio-bar" aria-hidden="true">
                      <i style={{ width: `${pct}%` }} />
                    </span>
                  </span>
                ) : null}

                <ChevronRightIcon size={17} />
              </button>
            );
          })
        )}
      </div>
    </section>
  );
}
