import type { Chapter, LearningProgress, LoadedCourse } from "../core/contracts";

function isChapterCompleted(
  chapter: Chapter,
  progress: LearningProgress | null | undefined
): boolean {
  return (
    chapter.kind === "exercise" &&
    progress?.chapters[chapter.chapterId]?.completionState === "completed"
  );
}

function isIncompleteExercise(
  chapter: Chapter,
  progress: LearningProgress | null | undefined
): boolean {
  return chapter.kind === "exercise" && !isChapterCompleted(chapter, progress);
}

export function resolveResumeChapterId(
  course: Pick<LoadedCourse, "chapters">,
  lastChapterId: string | null | undefined,
  progress: LearningProgress | null | undefined
): string {
  const { chapters } = course;
  if (chapters.length === 0) {
    return "";
  }

  const normalizedLast = lastChapterId?.trim() || null;
  const lastIndex = normalizedLast
    ? chapters.findIndex((chapter) => chapter.chapterId === normalizedLast)
    : -1;
  const lastChapter = lastIndex >= 0 ? chapters[lastIndex] : null;

  if (lastChapter && !isChapterCompleted(lastChapter, progress)) {
    return lastChapter.chapterId;
  }

  if (lastChapter) {
    const nextIncomplete = chapters
      .slice(lastIndex + 1)
      .find((chapter) => isIncompleteExercise(chapter, progress));
    if (nextIncomplete) {
      return nextIncomplete.chapterId;
    }
    const firstIncomplete = chapters.find((chapter) =>
      isIncompleteExercise(chapter, progress)
    );
    if (firstIncomplete) {
      return firstIncomplete.chapterId;
    }
    return lastChapter.chapterId;
  }

  const firstIncomplete = chapters.find((chapter) =>
    isIncompleteExercise(chapter, progress)
  );
  return firstIncomplete?.chapterId ?? chapters[0].chapterId;
}
