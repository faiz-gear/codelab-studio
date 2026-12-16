import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  courseSourceKey,
  type CourseSummary,
  type LoadedCourse,
  type RecentWorkspace,
} from "../../core/contracts";
import { formatChapterTitle, type Messages } from "../../i18n";
import type { WorkspaceEditorSession } from "../../workspace/editorSession";
import { CloseIcon, FileCodeIcon, FolderIcon } from "../Icons";
import { trapFocusOnTab } from "../focusTrap";
import { resolveRecentTitle } from "../camp/campModel";
import { LanguageMark, StudioGlyph } from "./StudioMarks";

export type CommandPaletteMode = "all" | "chapters" | "courses";

export interface CommandPaletteProps {
  mode: CommandPaletteMode;
  messages: Messages;
  activeCourse: LoadedCourse | null;
  activeChapterId: string;
  workspace: WorkspaceEditorSession | null;
  builtinCourses: readonly CourseSummary[];
  importedCourses: readonly CourseSummary[];
  recents: readonly RecentWorkspace[];
  onSelectChapter: (chapterId: string) => void;
  onOpenWorkspaceFile: (path: string) => void;
  onOpenCourse: (course: CourseSummary) => void;
  onOpenRecentWorkspace: (workspacePath: string) => void;
  onClose: () => void;
}

type PaletteGroupKey = "chapters" | "files" | "courses" | "recents" | "switchCourse";

interface PaletteItem {
  id: string;
  group: PaletteGroupKey;
  title: string;
  subtitle?: string;
  badge?: string;
  searchText: string;
  kind: "chapter" | "file" | "course" | "recent";
  course?: CourseSummary;
  chapterId?: string;
  filePath?: string;
  workspacePath?: string;
  isCurrent?: boolean;
}

const IGNORED_WORKSPACE_DIRS = new Set([
  ".git",
  ".codelab",
  "node_modules",
  "target",
  "dist",
]);

async function collectWorkspaceFilePaths(
  workspace: WorkspaceEditorSession,
  maxDepth = 8,
  maxFiles = 250
): Promise<string[]> {
  const collected: string[] = [];
  const seen = new Set<string>();

  for (const tab of workspace.snapshot().tabs) {
    if (!seen.has(tab.file.path)) {
      seen.add(tab.file.path);
      collected.push(tab.file.path);
    }
  }

  const queue: { dir: string; depth: number }[] = [{ dir: "", depth: 0 }];
  while (queue.length > 0 && collected.length < maxFiles) {
    const next = queue.shift();
    if (!next) break;
    try {
      const entries = await workspace.list(next.dir);
      for (const entry of entries) {
        if (collected.length >= maxFiles) break;
        if (entry.kind === "file") {
          if (!seen.has(entry.path)) {
            seen.add(entry.path);
            collected.push(entry.path);
          }
        } else if (
          entry.kind === "directory" &&
          next.depth < maxDepth &&
          !entry.name.startsWith(".") &&
          !IGNORED_WORKSPACE_DIRS.has(entry.name)
        ) {
          queue.push({ dir: entry.path, depth: next.depth + 1 });
        }
      }
    } catch {
      // Ignore transient directory listing failures while searching.
    }
  }

  return collected;
}

export function CommandPalette({
  mode,
  messages,
  activeCourse,
  activeChapterId,
  workspace,
  builtinCourses,
  importedCourses,
  recents,
  onSelectChapter,
  onOpenWorkspaceFile,
  onOpenCourse,
  onOpenRecentWorkspace,
  onClose,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [workspaceFiles, setWorkspaceFiles] = useState<string[]>([]);

  const cardRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const titleId = useId();
  const listId = useId();
  const t = messages.commandPalette;

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const canSearchWorkspaceFiles = Boolean(
    workspace && activeCourse?.trusted && mode === "all"
  );

  useEffect(() => {
    if (!canSearchWorkspaceFiles || !workspace) return;
    let cancelled = false;
    void collectWorkspaceFilePaths(workspace).then((paths) => {
      if (!cancelled) setWorkspaceFiles(paths);
    });
    return () => {
      cancelled = true;
    };
  }, [canSearchWorkspaceFiles, workspace]);

  const effectiveWorkspaceFiles = useMemo(
    () => (canSearchWorkspaceFiles ? workspaceFiles : []),
    [canSearchWorkspaceFiles, workspaceFiles]
  );

  const allCourses = useMemo(
    () => [...importedCourses, ...builtinCourses],
    [builtinCourses, importedCourses]
  );

  const items = useMemo<PaletteItem[]>(() => {
    const normalized = query.trim().toLowerCase();
    const matches = (searchText: string) =>
      !normalized || searchText.toLowerCase().includes(normalized);

    const list: PaletteItem[] = [];

    if (mode === "courses") {
      const activeKey = activeCourse ? courseSourceKey(activeCourse.source) : null;
      for (const course of allCourses) {
        const searchText = [
          course.title,
          course.description,
          course.language ?? "",
          course.courseId,
        ].join(" ");
        if (!matches(searchText)) continue;
        const isCurrentCourse = activeKey !== null && courseSourceKey(course.source) === activeKey;
        list.push({
          id: `switch:${courseSourceKey(course.source)}`,
          group: "switchCourse",
          title: course.title,
          subtitle: course.description || undefined,
          badge: isCurrentCourse ? t.currentChapterTag : (course.language ?? undefined),
          searchText,
          kind: "course",
          course,
          isCurrent: isCurrentCourse,
        });
      }
      return list;
    }

    if (activeCourse) {
      // 1. Current course chapters first
      for (const chapter of activeCourse.chapters) {
        const formattedTitle = formatChapterTitle(chapter, messages);
        const searchText = [
          formattedTitle,
          chapter.title,
          chapter.chapterId,
          chapter.entryFile ?? "",
        ].join(" ");
        if (!matches(searchText)) continue;
        list.push({
          id: `chapter:${chapter.chapterId}`,
          group: "chapters",
          title: formattedTitle,
          subtitle: chapter.entryFile ?? undefined,
          badge:
            chapter.chapterId === activeChapterId
              ? t.currentChapterTag
              : chapter.kind === "guide"
                ? t.guideChapterTag
                : t.exerciseChapterTag,
          searchText,
          kind: "chapter",
          chapterId: chapter.chapterId,
          isCurrent: chapter.chapterId === activeChapterId,
        });
      }

      if (mode !== "chapters") {
        // 2. Bound workspace files
        for (const filePath of effectiveWorkspaceFiles) {
          if (!matches(filePath)) continue;
          list.push({
            id: `file:${filePath}`,
            group: "files",
            title: filePath,
            searchText: filePath,
            kind: "file",
            filePath,
          });
        }

        // 3. Quick switch to other courses
        const activeKey = courseSourceKey(activeCourse.source);
        for (const course of allCourses) {
          if (courseSourceKey(course.source) === activeKey) continue;
          const searchText = [
            course.title,
            course.description,
            course.language ?? "",
            course.courseId,
          ].join(" ");
          if (!matches(searchText)) continue;
          list.push({
            id: `switch:${courseSourceKey(course.source)}`,
            group: "switchCourse",
            title: course.title,
            subtitle: course.description || undefined,
            badge: course.language ?? undefined,
            searchText,
            kind: "course",
            course,
          });
        }
      }
    } else {
      // Home surface: Courses + Recent Workspaces
      for (const course of allCourses) {
        const searchText = [
          course.title,
          course.description,
          course.language ?? "",
          course.courseId,
        ].join(" ");
        if (!matches(searchText)) continue;
        list.push({
          id: `course:${courseSourceKey(course.source)}`,
          group: "courses",
          title: course.title,
          subtitle: course.description || undefined,
          badge: course.language ?? undefined,
          searchText,
          kind: "course",
          course,
        });
      }

      for (const recent of recents) {
        const resolvedTitle = resolveRecentTitle(recent, builtinCourses, importedCourses);
        const searchText = [
          resolvedTitle,
          recent.courseTitle,
          recent.workspacePath,
          recent.language ?? "",
          recent.courseId,
        ].join(" ");
        if (!matches(searchText)) continue;
        list.push({
          id: `recent:${recent.workspacePath}`,
          group: "recents",
          title: resolvedTitle,
          subtitle: recent.workspacePath,
          badge: `${recent.completedExercises} / ${recent.totalExercises}`,
          searchText,
          kind: "recent",
          workspacePath: recent.workspacePath,
        });
      }
    }

    return list;
  }, [
    activeChapterId,
    activeCourse,
    allCourses,
    builtinCourses,
    importedCourses,
    messages,
    mode,
    query,
    recents,
    t.currentChapterTag,
    t.exerciseChapterTag,
    t.guideChapterTag,
    effectiveWorkspaceFiles,
  ]);

  const clampedIndex =
    items.length === 0 ? -1 : Math.min(activeIndex, items.length - 1);

  useEffect(() => {
    if (clampedIndex < 0) return;
    const node = itemRefs.current[clampedIndex];
    if (node && typeof node.scrollIntoView === "function") {
      node.scrollIntoView({ block: "nearest" });
    }
  }, [clampedIndex]);

  const activateItem = (item: PaletteItem | undefined) => {
    if (!item) return;
    onClose();
    if (item.kind === "chapter" && item.chapterId) {
      onSelectChapter(item.chapterId);
    } else if (item.kind === "file" && item.filePath) {
      onOpenWorkspaceFile(item.filePath);
    } else if (item.kind === "course" && item.course) {
      onOpenCourse(item.course);
    } else if (item.kind === "recent" && item.workspacePath) {
      onOpenRecentWorkspace(item.workspacePath);
    }
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      } else if (event.key === "Tab") {
        trapFocusOnTab(cardRef.current, event);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const grouped = useMemo(() => {
    const map = new Map<PaletteGroupKey, { item: PaletteItem; flatIndex: number }[]>();
    items.forEach((item, flatIndex) => {
      const bucket = map.get(item.group) ?? [];
      bucket.push({ item, flatIndex });
      map.set(item.group, bucket);
    });
    return Array.from(map.entries());
  }, [items]);

  const headingText =
    mode === "chapters"
      ? t.chaptersTitle
      : mode === "courses"
        ? t.coursesTitle
        : t.title;
  const placeholderText =
    mode === "chapters"
      ? t.placeholderChapters
      : mode === "courses"
        ? t.placeholderCourses
        : activeCourse
          ? t.placeholderWorkbench
          : t.placeholderHome;

  return (
    <div
      className="studio-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={cardRef}
        className="studio-modal-card studio-palette-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-testid="command-palette"
      >
        <header className="studio-modal-head">
          <h2 id={titleId}>{headingText}</h2>
          <button
            type="button"
            className="lab-icon"
            aria-label={t.close}
            onClick={onClose}
          >
            <CloseIcon size={18} />
          </button>
        </header>

        <div className="lab-input">
          <StudioGlyph name="search" size={19} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            placeholder={placeholderText}
            aria-label={headingText}
            aria-controls={listId}
            aria-activedescendant={
              clampedIndex >= 0 ? `${listId}-item-${clampedIndex}` : undefined
            }
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                if (items.length > 0) {
                  setActiveIndex((current) => (current + 1) % items.length);
                }
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                if (items.length > 0) {
                  setActiveIndex((current) => (current - 1 + items.length) % items.length);
                }
              } else if (event.key === "Enter") {
                event.preventDefault();
                activateItem(items[clampedIndex]);
              }
            }}
          />
          <kbd className="mono">Esc</kbd>
        </div>

        <div
          id={listId}
          className="lab-found"
          role="listbox"
          aria-label={t.resultsAriaLabel}
        >
          {items.length === 0 ? (
            <p className="lab-found-empty">{t.emptyResults}</p>
          ) : (
            grouped.map(([groupKey, groupItems]) => (
              <section key={groupKey} className="lab-found-group">
                <h3 className="lab-found-group-title">{t.groups[groupKey]}</h3>
                {groupItems.map(({ item, flatIndex }) => {
                  const active = flatIndex === clampedIndex;
                  return (
                    <button
                      key={item.id}
                      id={`${listId}-item-${flatIndex}`}
                      ref={(node) => {
                        itemRefs.current[flatIndex] = node;
                      }}
                      type="button"
                      role="option"
                      aria-selected={active}
                      className={`lab-result${active ? " is-active" : ""}`}
                      onMouseEnter={() => setActiveIndex(flatIndex)}
                      onClick={() => activateItem(item)}
                    >
                      <span className="lab-result-icon" aria-hidden="true">
                        {item.kind === "course" && item.course ? (
                          <LanguageMark language={item.course.language} size="sm" />
                        ) : item.kind === "recent" ? (
                          <FolderIcon size={16} />
                        ) : item.kind === "file" ? (
                          <FileCodeIcon size={16} />
                        ) : (
                          <span
                            className="step-dot"
                            data-state={item.isCurrent ? "current" : "new"}
                          />
                        )}
                      </span>
                      <span className="lab-result-copy">
                        <span className="lab-result-title">{item.title}</span>
                        {item.subtitle ? (
                          <span className="lab-result-sub mono">{item.subtitle}</span>
                        ) : null}
                      </span>
                      {item.badge ? (
                        <span className="lab-result-badge">{item.badge}</span>
                      ) : null}
                    </button>
                  );
                })}
              </section>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
