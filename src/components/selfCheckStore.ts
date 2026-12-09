import { courseSourceKey, type LoadedCourse } from "../core/contracts";

export const SELF_CHECKS_STORAGE_KEY = "codelab.selfChecks.v1";
export const SELF_CHECK_PROGRESS_STORAGE_KEY = "codelab.selfCheckProgress.v1";

export type SelfCheckState = Record<string, true>;
export type SelfCheckProgressIndex = Record<string, string[]>;

export function loadSelfCheckState(): SelfCheckState {
  try {
    const raw = window.localStorage.getItem(SELF_CHECKS_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    const next: SelfCheckState = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (value === true) next[key] = true;
    }
    return next;
  } catch {
    return {};
  }
}

export function loadSelfCheckProgressIndex(): SelfCheckProgressIndex {
  try {
    const raw = window.localStorage.getItem(SELF_CHECK_PROGRESS_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    const next: SelfCheckProgressIndex = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (Array.isArray(value)) {
        next[key] = value.filter((item): item is string => typeof item === "string");
      }
    }
    return next;
  } catch {
    return {};
  }
}

function persistJson(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}

export function selfCheckScope(
  sourceKey: string,
  workspaceRoot: string | null,
  chapterId: string
): string {
  return `${sourceKey}:${workspaceRoot ?? "preview"}:${chapterId}`;
}

export function selfCheckProgressKey(
  sourceKey: string,
  workspaceRoot: string | null
): string {
  return `${sourceKey}::${workspaceRoot ?? "preview"}`;
}

export function computeCompletedSelfCheckChapterIds(
  course: LoadedCourse,
  workspaceRoot: string | null,
  state: SelfCheckState
): string[] {
  const sourceKey = courseSourceKey(course.source);
  const completed: string[] = [];
  for (const chapter of course.chapters) {
    if (chapter.kind !== "exercise") continue;
    const checks = chapter.threeStep?.step3Checks ?? [];
    if (checks.length === 0) continue;
    if (!checks.every((check) => check.kind === "selfCheck")) continue;
    const scope = selfCheckScope(sourceKey, workspaceRoot, chapter.chapterId);
    if (checks.every((check) => Boolean(state[`${scope}:${check.id}`]))) {
      completed.push(chapter.chapterId);
    }
  }
  return completed;
}

export function toggleSelfCheckEntry(
  currentState: SelfCheckState,
  currentProgress: SelfCheckProgressIndex,
  course: LoadedCourse,
  workspaceRoot: string | null,
  chapterId: string,
  checkId: string
): { nextState: SelfCheckState; nextProgress: SelfCheckProgressIndex } {
  const sourceKey = courseSourceKey(course.source);
  const key = `${selfCheckScope(sourceKey, workspaceRoot, chapterId)}:${checkId}`;
  const nextState: SelfCheckState = { ...currentState };
  if (nextState[key]) delete nextState[key];
  else nextState[key] = true;
  persistJson(SELF_CHECKS_STORAGE_KEY, nextState);

  const completedIds = computeCompletedSelfCheckChapterIds(
    course,
    workspaceRoot,
    nextState
  );
  const progressKey = selfCheckProgressKey(sourceKey, workspaceRoot);
  const nextProgress: SelfCheckProgressIndex = { ...currentProgress };
  if (completedIds.length > 0) {
    nextProgress[progressKey] = completedIds;
  } else {
    delete nextProgress[progressKey];
  }
  persistJson(SELF_CHECK_PROGRESS_STORAGE_KEY, nextProgress);

  return { nextState, nextProgress };
}

export function getSelfCheckCompletedCount(
  progressIndex: SelfCheckProgressIndex,
  sourceKey: string,
  workspaceRoot: string | null
): number {
  const exact = progressIndex[selfCheckProgressKey(sourceKey, workspaceRoot)]?.length ?? 0;
  if (workspaceRoot === null) return exact;
  return exact;
}
