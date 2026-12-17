import {
  courseSourceKey,
  type CourseLanguage,
  type CourseSummary,
  type LearningActivitySummary,
  type RecentWorkspace,
} from "../../core/contracts";

export type CourseStatusFilter = "all" | "active" | "new";
export type CourseLanguageFilter = "all" | CourseLanguage;

export interface HeatmapCell {
  date: string;
  month: number;
  day: number;
  completedCount: number;
  heat: 0 | 1 | 2 | 3 | 4;
  showMonthLabel: boolean;
}

export interface HeroCourseSelection {
  course: CourseSummary;
  recent: RecentWorkspace | null;
}

export function formatLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function buildHeatmapCells(
  activity: LearningActivitySummary,
  today: Date = new Date()
): HeatmapCell[] {
  const counts = new Map<string, number>();
  for (const entry of activity.days) {
    if (entry.completedCount > 0) {
      counts.set(entry.date, (counts.get(entry.date) ?? 0) + entry.completedCount);
    }
  }

  const anchor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const mondayOffset = (anchor.getDay() + 6) % 7;
  const totalDays = 17 * 7 + mondayOffset + 1;

  return Array.from({ length: totalDays }, (_, index) => {
    const current = new Date(anchor);
    current.setDate(anchor.getDate() - (totalDays - index - 1));
    const date = formatLocalDateKey(current);
    const month = current.getMonth() + 1;
    const day = current.getDate();
    const completedCount = counts.get(date) ?? 0;
    const heat = Math.min(4, Math.max(0, completedCount)) as 0 | 1 | 2 | 3 | 4;
    const showMonthLabel = index % 7 === 0 && day <= 7 && index < totalDays - 7;
    return {
      date,
      month,
      day,
      completedCount,
      heat,
      showMonthLabel,
    };
  });
}

export function isBuiltinRecent(recent: RecentWorkspace): boolean {
  return !recent.courseSource || recent.courseSource.kind === "builtin";
}

export function recentMatchesCourse(
  recent: RecentWorkspace,
  course: Pick<CourseSummary, "courseId" | "source">
): boolean {
  if (course.source.kind === "builtin") {
    return isBuiltinRecent(recent) && recent.courseId === course.courseId;
  }
  return Boolean(
    recent.courseSource &&
      courseSourceKey(recent.courseSource) === courseSourceKey(course.source)
  );
}

export function findMostRecentWorkspaceForCourse(
  course: Pick<CourseSummary, "courseId" | "source">,
  recents: readonly RecentWorkspace[]
): RecentWorkspace | null {
  return recents.find((recent) => recentMatchesCourse(recent, course)) ?? null;
}

export function resolveRecentTitle(
  recent: RecentWorkspace,
  builtinCourses: readonly CourseSummary[],
  importedCourses: readonly CourseSummary[] = []
): string {
  const matched = [...importedCourses, ...builtinCourses].find((course) =>
    recentMatchesCourse(recent, course)
  );
  return matched?.title ?? recent.courseTitle;
}

export function resolveHeroCourse(
  builtinCourses: readonly CourseSummary[],
  importedCourses: readonly CourseSummary[],
  recents: readonly RecentWorkspace[]
): HeroCourseSelection | null {
  const latestRecent = recents[0] ?? null;
  const allCourses = [...importedCourses, ...builtinCourses];

  if (latestRecent) {
    const matched = allCourses.find((course) => recentMatchesCourse(latestRecent, course));
    if (matched) {
      return { course: matched, recent: latestRecent };
    }
    return {
      course: {
        courseId: latestRecent.courseId,
        title: latestRecent.courseTitle,
        description: "",
        language: latestRecent.language,
        source: latestRecent.courseSource ?? {
          kind: "builtin",
          courseId: latestRecent.courseId,
        },
        totalChapters: latestRecent.totalExercises,
        totalExercises: latestRecent.totalExercises,
        isBuiltin: isBuiltinRecent(latestRecent),
      },
      recent: latestRecent,
    };
  }

  const fallback = builtinCourses[0] ?? importedCourses[0] ?? null;
  return fallback ? { course: fallback, recent: null } : null;
}

export function resolveCourseProgress(
  course: CourseSummary,
  recents: readonly RecentWorkspace[]
): { completed: number; total: number; recent: RecentWorkspace | null } {
  const recent = findMostRecentWorkspaceForCourse(course, recents);
  const completed = recent?.completedExercises ?? 0;
  const total = recent?.totalExercises ?? course.totalExercises;
  return { completed, total, recent };
}

export interface HeroTargetExercise {
  nextExercise: number;
  currentSegmentIndex: number;
}

const NUMBERED_EXERCISE_ID_RE = /^(?:ex|exercise|lab|task)[-_]?(\d+)$/i;

export function resolveHeroTargetExercise(
  lastChapterId: string | null | undefined,
  completed: number,
  total: number
): HeroTargetExercise {
  const safeTotal = Math.max(0, total);
  const fallbackSegment = safeTotal > 0 ? Math.min(safeTotal - 1, Math.max(0, completed)) : 0;
  const fallbackNext = safeTotal > 0 ? Math.min(safeTotal, Math.max(1, completed + 1)) : 1;

  const trimmed = lastChapterId?.trim();
  if (!trimmed || safeTotal === 0) {
    return { nextExercise: fallbackNext, currentSegmentIndex: fallbackSegment };
  }

  const match = NUMBERED_EXERCISE_ID_RE.exec(trimmed);
  if (!match) {
    return { nextExercise: fallbackNext, currentSegmentIndex: fallbackSegment };
  }

  const parsed = Number.parseInt(match[1], 10);
  if (parsed === 0) {
    return { nextExercise: 0, currentSegmentIndex: 0 };
  }
  if (parsed >= 1 && parsed <= safeTotal) {
    return { nextExercise: parsed, currentSegmentIndex: parsed - 1 };
  }
  return { nextExercise: fallbackNext, currentSegmentIndex: fallbackSegment };
}

export function filterCourses(
  courses: readonly CourseSummary[],
  recents: readonly RecentWorkspace[],
  statusFilter: CourseStatusFilter,
  languageFilter: CourseLanguageFilter
): CourseSummary[] {
  return courses.filter((course) => {
    if (languageFilter !== "all" && course.language !== languageFilter) {
      return false;
    }
    const { completed, total } = resolveCourseProgress(course, recents);
    if (statusFilter === "active") {
      return completed > 0 && (total === 0 || completed < total);
    }
    if (statusFilter === "new") {
      return completed === 0;
    }
    return true;
  });
}
