import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type {
  Chapter,
  LearningProgress,
  LoadedCourse,
  Locale,
  ThemeMode,
} from "../../core/contracts";
import { formatChapterTitle, type Messages } from "../../i18n";
import type { WorkspaceEditorSession } from "../../workspace/editorSession";
import { WorkspaceTree } from "../../workspace/WorkspaceTree";
import { ArcButton } from "../arc/ArcButton";
import { ChevronDownIcon, CloseIcon, FolderIcon, RefreshIcon } from "../Icons";
import { Landscape } from "../studio/Landscape";
import { ProgressTrack, type ProgressTrackSegment } from "../studio/ProgressTrack";
import { LanguageMark, StudioGlyph } from "../studio/StudioMarks";

export type WorkshopLeftRailMode = "chapters" | "files";

type ChapterDotState = "running" | "passed" | "failure" | "current" | "new";

export interface WorkshopLeftRailProps {
  course: LoadedCourse;
  activeChapterId: string;
  verificationProgress: LearningProgress | null;
  session: WorkspaceEditorSession | null;
  editorActivePath: string | null;
  treeVersion: number;
  busy: boolean;
  switching: boolean;
  workbenchTheme: ThemeMode;
  locale: Locale;
  messages: Messages;
  mode: WorkshopLeftRailMode;
  onModeChange: (mode: WorkshopLeftRailMode) => void;
  showFilesTab?: boolean;
  style?: CSSProperties;
  hidden?: boolean;
  onOpenCourseSwitcher?: (trigger: HTMLElement) => void;
  onSelectChapter: (chapterId: string) => void;
  onOpenFile: (path: string) => void;
  onChooseWorkspace: () => void;
  onRequestTrust: () => void;
}

function resolveChapterState(
  chapter: Chapter,
  activeChapterId: string,
  progress: LearningProgress | null
): ChapterDotState {
  if (progress?.runningChapterId === chapter.chapterId) {
    return "running";
  }
  const chProgress = progress?.chapters[chapter.chapterId];
  if (chProgress?.completionState === "completed") {
    return "passed";
  }
  if (
    chProgress?.lastCheckResults.some(
      (result) => result.status === "failed" || result.status === "timedOut"
    )
  ) {
    return "failure";
  }
  if (chapter.chapterId === activeChapterId) {
    return "current";
  }
  return "new";
}

function resolveEntryFile(chapter: Chapter): string | null {
  return chapter.entryFile ?? chapter.threeStep?.step2EntryFile ?? null;
}

export function WorkshopLeftRail({
  course,
  activeChapterId,
  verificationProgress,
  session,
  editorActivePath,
  treeVersion,
  busy,
  switching,
  workbenchTheme,
  locale,
  messages,
  mode,
  onModeChange,
  showFilesTab = true,
  style,
  hidden = false,
  onOpenCourseSwitcher,
  onSelectChapter,
  onOpenFile,
  onChooseWorkspace,
  onRequestTrust,
}: WorkshopLeftRailProps) {
  const tw = messages.workshop;
  const tb = messages.workbench;
  const w = messages.workspace;

  const selectedRef = useRef<HTMLButtonElement | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [newFilePath, setNewFilePath] = useState("");
  const [locateSignal, setLocateSignal] = useState(0);

  const effectiveMode: WorkshopLeftRailMode = showFilesTab ? mode : "chapters";

  useEffect(() => {
    if (effectiveMode !== "chapters") return;
    const node = selectedRef.current;
    if (node && typeof node.scrollIntoView === "function") {
      node.scrollIntoView({ block: "nearest" });
    }
  }, [activeChapterId, effectiveMode]);

  const exerciseSegments = useMemo<ProgressTrackSegment[]>(() => {
    return course.chapters
      .filter((ch) => ch.kind === "exercise")
      .map((ch) => {
        const chProgress = verificationProgress?.chapters[ch.chapterId];
        return {
          id: ch.chapterId,
          label: formatChapterTitle(ch, messages),
          completed: chProgress?.completionState === "completed",
          current: ch.chapterId === activeChapterId,
        };
      });
  }, [activeChapterId, course.chapters, messages, verificationProgress]);

  const completedExercises = useMemo(() => {
    if (verificationProgress) return verificationProgress.completedExercises;
    return exerciseSegments.filter((seg) => seg.completed).length;
  }, [exerciseSegments, verificationProgress]);

  const canBrowseFiles = Boolean(session && course.trusted);
  const effectiveBusy = busy || switching;

  async function handleCreateFile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !newFilePath.trim()) return;
    const created = await session.create(newFilePath.trim());
    if (created) {
      setNewFilePath("");
      setCreateOpen(false);
    }
  }

  return (
    <aside
      className="desk-chapters"
      style={style}
      hidden={hidden}
      aria-label={tw.leftRailAriaLabel}
      data-testid="workshop-left-rail"
    >
      <div className="desk-ridge" aria-hidden="true">
        <Landscape dark={workbenchTheme === "dark"} />
      </div>

      <div className="desk-rail-top">
        <button
          type="button"
          className="lab-picker desk-course-picker"
          aria-label={tw.switchCourse}
          title={tw.switchCourse}
          data-testid="workshop-course-switcher"
          disabled={!onOpenCourseSwitcher}
          onClick={(event) => onOpenCourseSwitcher?.(event.currentTarget)}
        >
          <LanguageMark language={course.language} size="sm" />
          <span className="desk-picker-title">{course.title}</span>
          {onOpenCourseSwitcher && <ChevronDownIcon size={14} />}
        </button>

        {exerciseSegments.length > 0 && (
          <div className="desk-rail-track" data-testid="workshop-progress-track">
            <ProgressTrack
              segments={exerciseSegments}
              completedCount={completedExercises}
              totalCount={course.totalExercises || exerciseSegments.length}
              ariaLabel={tw.progressAriaLabel}
              onSelectSegment={(chapterId) => onSelectChapter(chapterId)}
            />
          </div>
        )}

        {showFilesTab && (
          <div
            className="desk-rail-mode"
            role="group"
            aria-label={tw.railModeAriaLabel}
            data-testid="workshop-rail-mode"
          >
            <button
              type="button"
              className="desk-rail-mode-btn"
              aria-pressed={effectiveMode === "chapters"}
              onClick={() => onModeChange("chapters")}
            >
              {tw.railTabChapters}
            </button>
            <button
              type="button"
              className="desk-rail-mode-btn"
              aria-pressed={effectiveMode === "files"}
              onClick={() => onModeChange("files")}
            >
              {tw.railTabFiles}
            </button>
          </div>
        )}
      </div>

      {effectiveMode === "chapters" ? (
        <nav
          className="chapter-list"
          aria-label={tw.chapterListAriaLabel}
          data-testid="workshop-chapter-list"
        >
          {course.chapters.map((chapter) => {
            const isActive = chapter.chapterId === activeChapterId;
            const state = resolveChapterState(chapter, activeChapterId, verificationProgress);
            const entryFile = resolveEntryFile(chapter);
            return (
              <button
                key={chapter.chapterId}
                ref={isActive ? selectedRef : null}
                type="button"
                className="chapter-link"
                aria-current={isActive ? "step" : undefined}
                data-chapter-id={chapter.chapterId}
                data-chapter-kind={chapter.kind}
                onClick={() => onSelectChapter(chapter.chapterId)}
              >
                <span
                  className="step-dot"
                  data-state={state}
                  title={tw.chapterStates[state]}
                  aria-label={tw.chapterStates[state]}
                >
                  {state === "passed" && <StudioGlyph name="tick" size={10} />}
                  {state === "failure" && <CloseIcon size={10} />}
                </span>
                <span className="chapter-link-body">
                  <span className="chapter-link-title">
                    {formatChapterTitle(chapter, messages)}
                  </span>
                  <span className="chapter-link-meta">
                    <span className="chapter-kind-pill">
                      {chapter.kind === "guide"
                        ? tb.chapterKindGuide
                        : tb.chapterKindExercise}
                    </span>
                    {entryFile && (
                      <small className="mono chapter-entry-file" title={entryFile}>
                        {entryFile}
                      </small>
                    )}
                  </span>
                </span>
              </button>
            );
          })}
        </nav>
      ) : (
        <div className="desk-files-panel" data-testid="workshop-files-panel">
          {canBrowseFiles && session ? (
            <>
              <div className="desk-files-toolbar">
                <ArcButton
                  type="button"
                  className="btn btn--ghost btn--xs"
                  disabled={effectiveBusy}
                  onClick={() => setCreateOpen((open) => !open)}
                >
                  <StudioGlyph name="add" size={13} />
                  <span>{w.newFile}</span>
                </ArcButton>
                <div className="desk-files-toolbar-spacer" />
                <button
                  type="button"
                  className="lab-icon desk-files-icon-btn"
                  aria-label={tw.locateActiveFile}
                  title={tw.locateActiveFile}
                  disabled={!editorActivePath}
                  onClick={() => setLocateSignal((n) => n + 1)}
                >
                  <StudioGlyph name="outline" size={14} />
                </button>
                <button
                  type="button"
                  className="lab-icon desk-files-icon-btn"
                  aria-label={tw.refreshFiles}
                  title={tw.refreshFiles}
                  disabled={effectiveBusy}
                  onClick={() => void session.refresh([""])}
                >
                  <RefreshIcon size={13} />
                </button>
              </div>

              {createOpen && (
                <form className="desk-files-create-form" onSubmit={(e) => void handleCreateFile(e)}>
                  <input
                    aria-label={w.filePath}
                    placeholder={w.filePath}
                    className="text-input text-input--sm mono"
                    required
                    autoFocus
                    value={newFilePath}
                    onChange={(event) => setNewFilePath(event.target.value)}
                  />
                  <div className="desk-files-create-actions">
                    <ArcButton
                      type="submit"
                      className="btn btn--primary btn--xs"
                      disabled={effectiveBusy}
                    >
                      {w.newFile}
                    </ArcButton>
                    <ArcButton
                      type="button"
                      className="btn btn--ghost btn--xs"
                      disabled={effectiveBusy}
                      onClick={() => {
                        setCreateOpen(false);
                        setNewFilePath("");
                      }}
                    >
                      {w.cancel}
                    </ArcButton>
                  </div>
                </form>
              )}

              <div className="desk-files-tree-scroll">
                <WorkspaceTree
                  session={session}
                  version={treeVersion}
                  activePath={editorActivePath}
                  locateSignal={locateSignal}
                  onFile={onOpenFile}
                  messages={w}
                  locale={locale}
                />
              </div>
            </>
          ) : (
            <div className="desk-files-empty">
              <FolderIcon size={20} />
              <p>{course.trusted ? tw.filesLockedHint : tw.filesUntrustedHint}</p>
              <ArcButton
                type="button"
                className="btn btn--secondary btn--xs"
                disabled={switching}
                onClick={course.trusted ? onChooseWorkspace : onRequestTrust}
              >
                {course.trusted ? w.choose : w.trust}
              </ArcButton>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
