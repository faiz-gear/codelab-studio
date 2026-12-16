import { describe, expect, it } from "vitest";
import {
  EMPTY_LEARNING_ACTIVITY,
  type CourseSummary,
  type RecentWorkspace,
} from "../core/contracts";
import {
  buildHeatmapCells,
  filterCourses,
  findMostRecentWorkspaceForCourse,
  resolveHeroCourse,
  resolveHeroTargetExercise,
} from "../components/camp/campModel";

const BUILTIN_GO: CourseSummary = {
  courseId: "go-goframe-practice",
  title: "Go & GoFrame Lab",
  description: "Build a local HTTP service.",
  language: "Go",
  source: { kind: "builtin", courseId: "go-goframe-practice" },
  totalChapters: 3,
  totalExercises: 2,
  isBuiltin: true,
};

const BUILTIN_TS: CourseSummary = {
  courseId: "ts-data-pipeline",
  title: "TypeScript Data Pipeline Lab",
  description: "Build an async data pipeline.",
  language: "JS/TS",
  source: { kind: "builtin", courseId: "ts-data-pipeline" },
  totalChapters: 9,
  totalExercises: 8,
  isBuiltin: true,
};

const IMPORTED_PACK: CourseSummary = {
  courseId: "local-rust-pack",
  title: "Local Pack Course",
  description: "Imported local pack.",
  language: "Python",
  source: { kind: "localPack", path: "/courses/python-pack" },
  totalChapters: 4,
  totalExercises: 4,
  isBuiltin: false,
};

describe("campModel", () => {
  it("builds an 18-week local-date heatmap ending on today with clamped heat levels 0..4", () => {
    // 2026-12-16 is a Wednesday (getDay() = 3, mondayIndex = 2 -> 17*7 + 3 = 122 days)
    const today = new Date(2026, 11, 16, 12, 0, 0);
    const cells = buildHeatmapCells(
      {
        days: [
          { date: "2026-12-16", completedCount: 6 },
          { date: "2026-12-15", completedCount: 2 },
          { date: "2026-12-14", completedCount: 1 },
        ],
        currentStreakDays: 3,
        totalCompleted: 9,
      },
      today
    );

    expect(cells).toHaveLength(122);
    expect(cells[cells.length - 1]).toMatchObject({
      date: "2026-12-16",
      month: 12,
      day: 16,
      completedCount: 6,
      heat: 4,
    });
    expect(cells[cells.length - 2]).toMatchObject({
      date: "2026-12-15",
      completedCount: 2,
      heat: 2,
    });
    expect(cells[cells.length - 3]).toMatchObject({
      date: "2026-12-14",
      completedCount: 1,
      heat: 1,
    });
    expect(cells[0].completedCount).toBe(0);
    expect(cells[0].heat).toBe(0);

    // Empty activity has zero filled cells
    const emptyCells = buildHeatmapCells(EMPTY_LEARNING_ACTIVITY, today);
    expect(emptyCells.every((cell) => cell.heat === 0 && cell.completedCount === 0)).toBe(true);
  });

  it("matches the most recent workspace for both built-in and imported courses", () => {
    const recents: RecentWorkspace[] = [
      {
        workspacePath: "/work/ts-latest",
        courseId: "ts-data-pipeline",
        courseTitle: "TypeScript Data Pipeline Lab",
        language: "JS/TS",
        courseSource: { kind: "builtin", courseId: "ts-data-pipeline" },
        completedExercises: 5,
        totalExercises: 8,
        lastOpenedAt: "2026-12-16T08:00:00.000Z",
        lastChapterId: "ex-6",
      },
      {
        workspacePath: "/work/ts-older",
        courseId: "ts-data-pipeline",
        courseTitle: "TypeScript Data Pipeline Lab",
        language: "JS/TS",
        courseSource: { kind: "builtin", courseId: "ts-data-pipeline" },
        completedExercises: 1,
        totalExercises: 8,
        lastOpenedAt: "2026-12-10T08:00:00.000Z",
        lastChapterId: "ex-2",
      },
      {
        workspacePath: "/work/local-pack",
        courseId: "local-rust-pack",
        courseTitle: "Local Pack Course",
        language: "Python",
        courseSource: { kind: "localPack", path: "/courses/python-pack" },
        completedExercises: 2,
        totalExercises: 4,
        lastOpenedAt: "2026-12-15T08:00:00.000Z",
      },
    ];

    expect(findMostRecentWorkspaceForCourse(BUILTIN_TS, recents)?.workspacePath).toBe(
      "/work/ts-latest"
    );
    expect(findMostRecentWorkspaceForCourse(IMPORTED_PACK, recents)?.workspacePath).toBe(
      "/work/local-pack"
    );
    expect(findMostRecentWorkspaceForCourse(BUILTIN_GO, recents)).toBeNull();
  });

  it("resolves Hero course from latest recent workspace or falls back to first built-in course", () => {
    const fallback = resolveHeroCourse([BUILTIN_GO, BUILTIN_TS], [], []);
    expect(fallback?.course.courseId).toBe("go-goframe-practice");
    expect(fallback?.recent).toBeNull();

    const recentTs: RecentWorkspace = {
      workspacePath: "/work/ts-latest",
      courseId: "ts-data-pipeline",
      courseTitle: "Old Title",
      language: "JS/TS",
      courseSource: { kind: "builtin", courseId: "ts-data-pipeline" },
      completedExercises: 3,
      totalExercises: 8,
      lastOpenedAt: "2026-12-16T08:00:00.000Z",
      lastChapterId: "ex-4",
    };

    const resolved = resolveHeroCourse([BUILTIN_GO, BUILTIN_TS], [], [recentTs]);
    expect(resolved?.course.courseId).toBe("ts-data-pipeline");
    // Uses localized title from builtin course summary rather than stale recent title
    expect(resolved?.course.title).toBe("TypeScript Data Pipeline Lab");
    expect(resolved?.recent?.workspacePath).toBe("/work/ts-latest");

    // External recent not yet in importedCourses synthesizes a summary cleanly
    const externalRecent: RecentWorkspace = {
      workspacePath: "/work/ext",
      courseId: "git-course",
      courseTitle: "External Git Course",
      language: "Java",
      courseSource: { kind: "gitPack", url: "https://example.org/course.git" },
      completedExercises: 1,
      totalExercises: 5,
      lastOpenedAt: "2026-12-16T09:00:00.000Z",
    };
    const resolvedExternal = resolveHeroCourse([BUILTIN_GO], [], [externalRecent]);
    expect(resolvedExternal?.course.title).toBe("External Git Course");
    expect(resolvedExternal?.course.source).toEqual(externalRecent.courseSource);
    expect(resolvedExternal?.recent?.workspacePath).toBe("/work/ext");
  });

  it("filters courses by completion status and language independently", () => {
    const recents: RecentWorkspace[] = [
      {
        workspacePath: "/work/ts-latest",
        courseId: "ts-data-pipeline",
        courseTitle: "TypeScript Data Pipeline Lab",
        language: "JS/TS",
        courseSource: { kind: "builtin", courseId: "ts-data-pipeline" },
        completedExercises: 3,
        totalExercises: 8,
        lastOpenedAt: "2026-12-16T08:00:00.000Z",
      },
      {
        workspacePath: "/work/go-done",
        courseId: "go-goframe-practice",
        courseTitle: "Go & GoFrame Lab",
        language: "Go",
        courseSource: { kind: "builtin", courseId: "go-goframe-practice" },
        completedExercises: 2,
        totalExercises: 2,
        lastOpenedAt: "2026-12-15T08:00:00.000Z",
      },
    ];

    const courses = [BUILTIN_GO, BUILTIN_TS, IMPORTED_PACK];
    expect(filterCourses(courses, recents, "active", "all").map((c) => c.courseId)).toEqual([
      "ts-data-pipeline",
    ]);
    expect(filterCourses(courses, recents, "new", "all").map((c) => c.courseId)).toEqual([
      "local-rust-pack",
    ]);
    expect(filterCourses(courses, recents, "all", "Go").map((c) => c.courseId)).toEqual([
      "go-goframe-practice",
    ]);
    expect(filterCourses(courses, recents, "new", "Python").map((c) => c.courseId)).toEqual([
      "local-rust-pack",
    ]);
    expect(filterCourses(courses, recents, "active", "Python")).toEqual([]);
  });

  it("resolves hero target exercise from lastChapterId and degrades safely for non-numbered or out-of-range IDs", () => {
    expect(resolveHeroTargetExercise("ex-5", 1, 8)).toEqual({
      nextExercise: 5,
      currentSegmentIndex: 4,
    });
    expect(resolveHeroTargetExercise("ex-0", 0, 10)).toEqual({
      nextExercise: 0,
      currentSegmentIndex: 0,
    });
    expect(resolveHeroTargetExercise("exercise-3", 0, 6)).toEqual({
      nextExercise: 3,
      currentSegmentIndex: 2,
    });
    expect(resolveHeroTargetExercise("workspace-setup", 2, 8)).toEqual({
      nextExercise: 3,
      currentSegmentIndex: 2,
    });
    expect(resolveHeroTargetExercise("ex-99", 2, 8)).toEqual({
      nextExercise: 3,
      currentSegmentIndex: 2,
    });
    expect(resolveHeroTargetExercise(null, 0, 8)).toEqual({
      nextExercise: 1,
      currentSegmentIndex: 0,
    });
  });
});
