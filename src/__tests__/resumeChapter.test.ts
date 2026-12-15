import { describe, expect, it } from "vitest";
import type { Chapter, CompletionState, LearningProgress } from "../core/contracts";
import { resolveResumeChapterId } from "../workspace/resumeChapter";

function makeChapter(chapterId: string, kind: "guide" | "exercise"): Chapter {
  return {
    chapterId,
    title: chapterId,
    kind,
    presentation: kind === "exercise" ? "threeStep" : "linearFallback",
    defaultCwd: null,
    entryFile: null,
    summaryHtml: null,
    blocks: [],
    commands: [],
    threeStep: null,
    reflectionsHtml: null,
  };
}

function makeProgress(states: Record<string, CompletionState>): LearningProgress {
  const chapters = Object.fromEntries(
    Object.entries(states).map(([id, completionState]) => [
      id,
      { completionState, lastCheckResults: [], selfChecks: {} },
    ])
  );
  const completedExercises = Object.values(states).filter((s) => s === "completed").length;
  return {
    workspaceId: 1,
    completedExercises,
    totalExercises: Object.keys(states).length,
    runningChapterId: null,
    chapters,
  };
}

describe("resolveResumeChapterId", () => {
  const course = {
    chapters: [
      makeChapter("guide-0", "guide"),
      makeChapter("ex-1", "exercise"),
      makeChapter("ex-2", "exercise"),
      makeChapter("ex-3", "exercise"),
    ],
  };

  it("lands on lastChapterId when it exists and is an incomplete exercise", () => {
    const progress = makeProgress({ "ex-1": "completed", "ex-2": "in_progress" });
    expect(resolveResumeChapterId(course, "ex-2", progress)).toBe("ex-2");
  });

  it("lands on lastChapterId when it is a guide chapter", () => {
    const progress = makeProgress({ "ex-1": "completed" });
    expect(resolveResumeChapterId(course, "guide-0", progress)).toBe("guide-0");
  });

  it("advances to the next incomplete exercise after a completed lastChapterId", () => {
    const progress = makeProgress({
      "ex-1": "completed",
      "ex-2": "completed",
      "ex-3": "not_started",
    });
    expect(resolveResumeChapterId(course, "ex-1", progress)).toBe("ex-3");
  });

  it("wraps to the first incomplete exercise when no incomplete exercises follow a completed lastChapterId", () => {
    const progress = makeProgress({
      "ex-1": "not_started",
      "ex-2": "completed",
      "ex-3": "completed",
    });
    expect(resolveResumeChapterId(course, "ex-2", progress)).toBe("ex-1");
  });

  it("returns valid lastChapterId when all exercises are completed", () => {
    const progress = makeProgress({
      "ex-1": "completed",
      "ex-2": "completed",
      "ex-3": "completed",
    });
    expect(resolveResumeChapterId(course, "ex-2", progress)).toBe("ex-2");
  });

  it("falls back to first incomplete exercise when lastChapterId is missing or deleted", () => {
    const progress = makeProgress({
      "ex-1": "completed",
      "ex-2": "not_started",
    });
    expect(resolveResumeChapterId(course, null, progress)).toBe("ex-2");
    expect(resolveResumeChapterId(course, undefined, progress)).toBe("ex-2");
    expect(resolveResumeChapterId(course, "deleted-chapter", progress)).toBe("ex-2");
  });

  it("falls back to the first chapter when all exercises are completed and lastChapterId is missing or deleted", () => {
    const progress = makeProgress({
      "ex-1": "completed",
      "ex-2": "completed",
      "ex-3": "completed",
    });
    expect(resolveResumeChapterId(course, null, progress)).toBe("guide-0");
    expect(resolveResumeChapterId(course, "deleted-chapter", progress)).toBe("guide-0");
  });

  it("handles guide-only and empty courses safely", () => {
    const guideOnly = { chapters: [makeChapter("intro", "guide"), makeChapter("setup", "guide")] };
    expect(resolveResumeChapterId(guideOnly, null, null)).toBe("intro");
    expect(resolveResumeChapterId(guideOnly, "setup", null)).toBe("setup");
    expect(resolveResumeChapterId({ chapters: [] }, "ex-1", null)).toBe("");
  });
});
