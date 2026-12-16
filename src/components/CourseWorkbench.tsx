import { useVerification } from "../verification/useVerification";
import { CheckResults } from "../verification/CheckResults";
import { WorkspaceDialog } from "../workspace/WorkspaceDialog";
import { ArcButton } from "./arc/ArcButton";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";
import type * as MonacoApi from "monaco-editor/editor/editor.api.js";
import {
  type Chapter,
  type ContextQuote,
  type GlobalSettings,
  type CommandBlock,
  type CourseSourceChangedEvent,
  type CourseLanguage,
  type LoadedCourse,
  type LocalMetricEvent,
  type MetricSelectionAction,
  type TutorSessionSnapshot,
  type UpdateSettingsPatch,
  type WorkspaceComparison,
} from "../core/contracts";
import { formatChapterTitle, interpolate, type Messages } from "../i18n";
import { SelectionAskPill } from "../tutor/SelectionAskPill";
import { TutorDrawer } from "../tutor/TutorDrawer";
import { useTutorTabIndicator } from "../tutor/tutorTabStatus";
import {
  extractDomSelectionWithin,
  formatCheckFailureQuote,
  htmlToPlainText,
  MIN_SELECTION_CHARS,
  quickPromptForSelectionAction,
  type ActiveSelection,
  type EditorCursorContext,
  type SelectionQuickAction,
  type TutorAskRequest,
} from "../tutor/contextRequest";
import { ChapterOutlineDrawer } from "./ChapterOutlineDrawer";
import type { CoreClient } from "../core/client";
import { CommandWorkbench, emptyWorkbench } from "../execution/CommandWorkbench";
import { CommandConfirmationDialog, CommandCwdDialog } from "../execution/ExecutionDialogs";
import { TerminalPanel } from "../execution/TerminalPanel";
import { CommandBlockCard } from "./CommandBlockCard";
import {
  BookOpenIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  FileCodeIcon,
  RefreshIcon,
  SparklesIcon,
} from "./Icons";

import { WorkspaceComparisonTrigger } from "../workspace/WorkspaceComparison";
import { WorkspaceEditor } from "../workspace/WorkspaceEditor";
import { editorText, type WorkspaceEditorSession } from "../workspace/editorSession";
import {
  GuidedCheckPanel,
  GuidedExerciseHeader,
  GuidedFallbackNote,
  type GuidedStage,
} from "../workspace/GuidedExercise";
import {
  groupChangeExplanationsByFile,
  isCoveredByGuidedTarget,
  resolveActiveChangeExplanations,
  type ChangeExplanationNavRequest,
  type ResolvedChangeExplanation,
} from "../workspace/changeExplanations";
import {
  ChangeExplanationFallbackBar,
  ChangeExplanationIndex,
} from "../workspace/ChangeExplanationIndex";
import { mapReferenceRangeToWorkspace } from "../workspace/referenceRange";
import {
  clamp,
  computeWorkshopBottomBounds,
  computeWorkshopLeftBounds,
  computeWorkshopRightBounds,
  DEFAULT_TERMINAL_HEIGHT_PX,
  DEFAULT_VERIFICATION_HEIGHT_PX,
  resolveWorkshopHorizontalWidths,
  WORKSHOP_SPLITTER_STEP_PX,
} from "./workshop/workshopLayout";
import { WorkshopGateCard } from "./workshop/WorkshopGateCard";
import {
  WorkshopLeftRail,
  type WorkshopLeftRailMode,
} from "./workshop/WorkshopLeftRail";
import { WorkshopRightPane } from "./workshop/WorkshopRightPane";

const ignoreExecutionError = () => {};
const staticSnapshot = () => emptyWorkbench;
const staticSubscribe = () => () => {};
const emptyEditorSnapshot = {
  tabs: [],
  activePath: null,
  treeVersion: 0,
  busy: false,
  error: null,
  executionConflict: 0,
};
const staticEditorSnapshot = () => emptyEditorSnapshot;
const LazyGuidedCodeNote = lazy(() =>
  import("../workspace/GuidedCodeNote").then((module) => ({ default: module.GuidedCodeNote }))
);
const LazyChangeExplanationEditorLayer = lazy(() =>
  import("../workspace/ChangeExplanationEditorLayer").then((module) => ({
    default: module.ChangeExplanationEditorLayer,
  }))
);

export interface CourseWorkbenchProps {
  course: LoadedCourse;
  client?: CoreClient;
  onExecutionError?: (error: unknown) => void;
  session: WorkspaceEditorSession | null;
  settings: GlobalSettings;
  switching: boolean;
  recentWorkspacePath: string | null;
  onChooseWorkspace: () => void;
  onResumeWorkspace: () => void;
  onRequestTrust: () => void;
  onRevokeTrust?: () => void;
  activeChapterId: string;
  focusMode: boolean;
  pendingReload: CourseSourceChangedEvent | null;
  reloading: boolean;
  messages: Messages;
  onSelectChapter: (chapterId: string) => void;
  onToggleFocusMode: () => void;
  onReloadCourse: () => void;
  onDismissReload: () => void;
  onCopyCommand: (commandText: string) => void;
  stage?: ReactNode;
  onReturnToDraft?: () => void;
  tutorOpen?: boolean;
  tutorSnapshot?: TutorSessionSnapshot | null;
  onTutorSnapshotChange?: (snapshot: TutorSessionSnapshot | null) => void;
  onUpdateSettings?: (patch: UpdateSettingsPatch) => void;
  onOpenRuntimeSettings?: (trigger: HTMLElement, language?: CourseLanguage) => void;
  onOpenTutorSettings?: (trigger: HTMLElement) => void;
  onOpenTutor?: () => void;
  onCloseTutor?: (options?: { restoreFocus?: boolean }) => void;
  tutorTriggerRef?: RefObject<HTMLButtonElement | null>;
  onOpenCourseSwitcher?: (trigger: HTMLElement) => void;
}

function getFileBasename(filePath: string): string {
  const parts = filePath.split(/[/\\]/);
  return parts[parts.length - 1] || filePath;
}

export function CourseWorkbench({
  course, client, onExecutionError = ignoreExecutionError,
  session,
  settings,
  switching,
  recentWorkspacePath,
  onChooseWorkspace,
  onResumeWorkspace,
  onRequestTrust,
  onRevokeTrust,
  activeChapterId,
  focusMode,
  pendingReload,
  reloading,
  messages,
  onSelectChapter,
  onToggleFocusMode,
  onReloadCourse,
  onDismissReload,
  onCopyCommand,
  stage,
  onReturnToDraft,
  tutorOpen = false,
  tutorSnapshot = null,
  onTutorSnapshotChange,
  onUpdateSettings,
  onOpenRuntimeSettings,
  onOpenTutorSettings,
  onOpenTutor,
  onCloseTutor,
  tutorTriggerRef,
  onOpenCourseSwitcher,
}: CourseWorkbenchProps) {
  const verification = useVerification(course.trusted ? client : undefined, session, onExecutionError);
  const [resultsOpen, setResultsOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [outlineOpen, setOutlineOpen] = useState(false);
  const handleCloseOutline = useCallback(() => setOutlineOpen(false), []);
  const [leftRailMode, setLeftRailMode] = useState<WorkshopLeftRailMode>("chapters");
  const externalOpenFileRef = useRef<((path: string) => Promise<void>) | null>(null);
  const [leftWidthPx, setLeftWidthPx] = useState<number | null>(null);
  const [rightWidthPx, setRightWidthPx] = useState<number | null>(null);
  const [bottomHeightPx, setBottomHeightPx] = useState<number | null>(null);
  const [terminalMaximized, setTerminalMaximized] = useState(false);
  const [dragAxis, setDragAxis] = useState<"left" | "right" | "terminal" | null>(null);
  const [wbWidth, setWbWidth] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth : 1280
  );
  const [paneCenterHeight, setPaneCenterHeight] = useState(() =>
    typeof window !== "undefined" ? Math.max(400, window.innerHeight - 54) : 720
  );
  const [stripHeight, setStripHeight] = useState(38);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const syncLayout = () => {
      const wbRect = wbRef.current?.getBoundingClientRect();
      if (wbRect && wbRect.width > 0) setWbWidth(wbRect.width);
      else setWbWidth(window.innerWidth);
      const centerRect = paneCenterRef.current?.getBoundingClientRect();
      if (centerRect && centerRect.height > 0) setPaneCenterHeight(centerRect.height);
      else setPaneCenterHeight(Math.max(400, window.innerHeight - 54));
      const measuredStrip = stripRef.current?.getBoundingClientRect().height;
      if (measuredStrip && measuredStrip > 0) setStripHeight(measuredStrip);
    };
    syncLayout();
    window.addEventListener("resize", syncLayout);
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(syncLayout);
      if (wbRef.current) observer.observe(wbRef.current);
      if (paneCenterRef.current) observer.observe(paneCenterRef.current);
      if (stripRef.current) observer.observe(stripRef.current);
    }
    return () => {
      window.removeEventListener("resize", syncLayout);
      observer?.disconnect();
    };
  }, []);
  const [cwdDialog, setCwdDialog] = useState<{ workbench: CommandWorkbench; command: CommandBlock } | null>(null);
  const [guidedToolsOpen, setGuidedToolsOpen] = useState(false);
  const [guidedManualOpen, setGuidedManualOpen] = useState(false);
  const [guidedEditor, setGuidedEditor] = useState<MonacoApi.editor.IStandaloneCodeEditor | null>(null);
  const fallbackTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const explainChangesTriggerRef = useRef<HTMLButtonElement | null>(null);
  const [chapterComparisonsState, setChapterComparisonsState] = useState<{
    key: string;
    comparisons: WorkspaceComparison[];
  }>({ key: "", comparisons: [] });
  const [rememberedSaved, setRememberedSaved] = useState<Map<string, string>>(() => new Map());
  const [explanationsOpen, setExplanationsOpen] = useState(false);
  const [explanationsFocusSeq, setExplanationsFocusSeq] = useState(0);
  const [selectedExplanationId, setSelectedExplanationId] = useState<string | null>(null);
  const [changeNavRequest, setChangeNavRequest] = useState<ChangeExplanationNavRequest | null>(null);
  const [fallbackFocusMarker, setFallbackFocusMarker] = useState<{ seq: number; entryId: string } | null>(null);
  const changeNavSeqRef = useRef(0);
  const [lastChapterComparisonKey, setLastChapterComparisonKey] = useState("");
  const [guidedBaselines, setGuidedBaselines] = useState<Record<string, string>>({});
  const [guidedLocatedKey, setGuidedLocatedKey] = useState("");
  const [guidedRevealSignal, setGuidedRevealSignal] = useState(0);
  const [guidedFocusEditSignal, setGuidedFocusEditSignal] = useState(0);
  const guidedFocusSeqRef = useRef(0);
  const [guidedVerifiedSnapshot, setGuidedVerifiedSnapshot] = useState<{ key: string; text: string } | null>(null);
  const [lastGuidedKey, setLastGuidedKey] = useState("");
  const editorState = useSyncExternalStore(
    session?.subscribe ?? staticSubscribe,
    session?.snapshot ?? staticEditorSnapshot
  );
  const workbench = useMemo(() => client && session && course.trusted ? new CommandWorkbench(client, session) : null,
    [client, course.trusted, session]);
  const execution = useSyncExternalStore(workbench?.subscribe ?? staticSubscribe, workbench?.snapshot ?? staticSnapshot);
  useEffect(() => {
    if (workbench) void workbench.loadCwd().catch(onExecutionError);
  }, [course, onExecutionError, workbench]);

  function renderCommand(command: CommandBlock) {
    return <CommandBlockCard key={command.id} command={command} messages={messages} onCopy={onCopyCommand}
      override={execution.cwd[command.id]} disabled={execution.busy || verification.busy || switching || !!verification.progress?.runningChapterId}
      onRun={workbench ? () => void workbench.run({ commandId: command.id }).catch(onExecutionError) : undefined}
      onChangeCwd={workbench ? () => setCwdDialog({ workbench, command }) : undefined} />;
  }

  const wbRef = useRef<HTMLDivElement | null>(null);
  const paneCenterRef = useRef<HTMLElement | null>(null);
  const stripRef = useRef<HTMLDivElement | null>(null);
  const manualScrollRef = useRef<HTMLDivElement | null>(null);
  const manualInnerRef = useRef<HTMLDivElement | null>(null);
  const selectionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const askSeqRef = useRef(0);
  const [selectionState, setSelectionState] = useState<{
    chapterId: string;
    selection: ActiveSelection;
  } | null>(null);
  const [editorCursor, setEditorCursor] = useState<EditorCursorContext>({
    filePath: null,
    startLine: null,
    endLine: null,
  });
  const [pendingAskRequest, setPendingAskRequest] = useState<TutorAskRequest | null>(null);
  const currentChapterIdRef = useRef(activeChapterId);
  useEffect(() => {
    currentChapterIdRef.current = activeChapterId;
  }, [activeChapterId]);

  const handleSelectionChange = useCallback((next: ActiveSelection | null) => {
    if (selectionTimerRef.current !== null) {
      clearTimeout(selectionTimerRef.current);
      selectionTimerRef.current = null;
    }
    if (!next || next.text.trim().length < MIN_SELECTION_CHARS) {
      setSelectionState(null);
      return;
    }
    const capturedChapterId = currentChapterIdRef.current;
    selectionTimerRef.current = setTimeout(() => {
      selectionTimerRef.current = null;
      setSelectionState({ chapterId: capturedChapterId, selection: next });
    }, 35);
  }, []);

  const manualDraggingRef = useRef(false);

  const handleManualSelection = useCallback(() => {
    handleSelectionChange(
      extractDomSelectionWithin(manualInnerRef.current, "manual", true)
    );
  }, [handleSelectionChange]);

  useEffect(() => {
    const handleWindowMouseUp = () => {
      if (!manualDraggingRef.current) return;
      manualDraggingRef.current = false;
      handleManualSelection();
    };
    window.addEventListener("mouseup", handleWindowMouseUp);
    return () => {
      window.removeEventListener("mouseup", handleWindowMouseUp);
      if (selectionTimerRef.current !== null) {
        clearTimeout(selectionTimerRef.current);
      }
    };
  }, [handleManualSelection]);

  const recordLocalMetric = useCallback(
    (event: LocalMetricEvent) => {
      if (!client || !session || !course.trusted) return;
      void client
        .dispatch({
          type: "recordLocalMetric",
          payload: { workspaceId: session.workspace.id, event },
        })
        .catch(() => {});
    },
    [client, course.trusted, session]
  );

  const triggerAskAI = useCallback(
    (
      quote: ContextQuote,
      initialPrompt: string,
      metricAction: MetricSelectionAction = "ask"
    ) => {
      recordLocalMetric({
        kind: "selectionAiClicked",
        zone: quote.source,
        action: metricAction,
      });
      handleSelectionChange(null);
      setPendingAskRequest({
        id: ++askSeqRef.current,
        quote,
        initialPrompt,
      });
      if (focusMode) {
        onToggleFocusMode();
      }
      onOpenTutor?.();
    },
    [focusMode, handleSelectionChange, onOpenTutor, onToggleFocusMode, recordLocalMetric]
  );

  const handleConsumeAskRequest = useCallback((consumedId: number) => {
    setPendingAskRequest((current) => (current?.id === consumedId ? null : current));
  }, []);

  const handleSelectionAction = useCallback(
    (selection: ActiveSelection, action: SelectionQuickAction) => {
      triggerAskAI(
        {
          source: selection.zone,
          filePath: selection.filePath ?? null,
          startLine: selection.startLine ?? null,
          endLine: selection.endLine ?? null,
          label: null,
          text: selection.text,
        },
        quickPromptForSelectionAction(action, messages),
        action
      );
    },
    [messages, triggerAskAI]
  );

  const activeIndex = useMemo(() => {
    const idx = course.chapters.findIndex(
      (ch) => ch.chapterId === activeChapterId
    );
    return idx >= 0 ? idx : 0;
  }, [course.chapters, activeChapterId]);

  const activeChapter: Chapter | undefined = course.chapters[activeIndex];
  const chapterProgress = activeChapter ? verification.progress?.chapters[activeChapter.chapterId] : undefined;
  const checkResults = chapterProgress?.lastCheckResults ?? [];
  const prevChapter = activeIndex > 0 ? course.chapters[activeIndex - 1] : null;
  const nextChapter =
    activeIndex + 1 < course.chapters.length
      ? course.chapters[activeIndex + 1]
      : null;

  const guidance = activeChapter?.guidance ?? null;
  const authoredChangeExplanations = useMemo(
    () => activeChapter?.changeExplanations ?? [],
    [activeChapter]
  );
  const hasAuthoredExplanations = Boolean(
    authoredChangeExplanations.length > 0 && session && workbench && course.trusted && !stage
  );
  const isGuided = Boolean(guidance && session && workbench && course.trusted && !stage);
  const guidedKey =
    isGuided && session && activeChapter && guidance
      ? `${session.workspace.id}:${activeChapter.chapterId}:${guidance.target.file}`
      : "";
  const chapterComparisonKey =
    (isGuided || hasAuthoredExplanations) && session && activeChapter
      ? `${session.workspace.id}:${activeChapter.chapterId}`
      : "";
  if (guidedKey !== lastGuidedKey) {
    setLastGuidedKey(guidedKey);
    setGuidedToolsOpen(false);
    setGuidedManualOpen(false);
  }
  if (chapterComparisonKey !== lastChapterComparisonKey) {
    setLastChapterComparisonKey(chapterComparisonKey);
    setExplanationsOpen(false);
    setSelectedExplanationId(null);
    setChangeNavRequest(null);
    setFallbackFocusMarker(null);
  }
  const hideManualForGuided = isGuided && !guidedManualOpen;
  const hideRightPane = focusMode || (hideManualForGuided && !tutorOpen);
  const useMonaco = typeof ResizeObserver !== "undefined";

  useEffect(() => {
    if (!session) return;
    const unsubscribe = session.subscribe(() => {
      const { tabs } = session.snapshot();
      setRememberedSaved((prev) => {
        let next: Map<string, string> | null = null;
        for (const { file } of tabs) {
          if (file.kind !== "text") continue;
          const key = `${session.workspace.id}:${file.path}`;
          if (prev.get(key) !== file.text) {
            if (!next) next = new Map(prev);
            next.set(key, file.text);
          }
        }
        return next ?? prev;
      });
    });
    return () => {
      unsubscribe();
    };
  }, [session]);

  const guidedTargetFile = guidance?.target.file ?? null;
  useEffect(() => {
    if (!isGuided || !session || !guidedTargetFile || !guidedKey) return;
    let active = true;
    const targetFile = guidedTargetFile;
    void session.open(targetFile).then((opened) => {
      if (!active || opened !== targetFile) return;
      const tab = session.snapshot().tabs.find(({ file }) => file.path === targetFile);
      const initial = tab ? editorText(tab) : null;
      if (initial !== null) {
        setGuidedBaselines((prev) => (guidedKey in prev ? prev : { ...prev, [guidedKey]: initial }));
      }
      setGuidedRevealSignal((n) => n + 1);
      if (typeof ResizeObserver === "undefined") {
        setGuidedLocatedKey(guidedKey);
      }
    });
    return () => {
      active = false;
    };
  }, [guidedKey, guidedTargetFile, isGuided, session]);

  useEffect(() => {
    if (!chapterComparisonKey || !session || !activeChapter) return;
    let active = true;
    void session
      .previewChapterSolution(activeChapter.chapterId)
      .then((reviews) => {
        if (!active) return;
        setChapterComparisonsState({
          key: chapterComparisonKey,
          comparisons: reviews.map(({ comparison }) => comparison),
        });
        const prefix = `${session.workspace.id}:`;
        setRememberedSaved((prev) => {
          let changed = false;
          for (const key of prev.keys()) {
            if (key.startsWith(prefix)) {
              changed = true;
              break;
            }
          }
          if (!changed) return prev;
          const next = new Map(prev);
          for (const key of Array.from(next.keys())) {
            if (key.startsWith(prefix)) next.delete(key);
          }
          return next;
        });
      })
      .catch(() => {
        if (active) {
          setChapterComparisonsState({ key: chapterComparisonKey, comparisons: [] });
        }
      });
    return () => {
      active = false;
    };
  }, [activeChapter, chapterComparisonKey, editorState.treeVersion, session]);

  const chapterComparisons = useMemo(
    () =>
      chapterComparisonsState.key === chapterComparisonKey
        ? chapterComparisonsState.comparisons
        : [],
    [chapterComparisonKey, chapterComparisonsState]
  );

  const workspaceRememberedDiskText = useMemo(() => {
    const map = new Map<string, string>();
    if (!session) return map;
    const prefix = `${session.workspace.id}:`;
    for (const [key, text] of rememberedSaved) {
      if (key.startsWith(prefix)) {
        map.set(key.slice(prefix.length), text);
      }
    }
    return map;
  }, [rememberedSaved, session]);

  const activeChangeExplanations = useMemo(
    () =>
      hasAuthoredExplanations
        ? resolveActiveChangeExplanations({
            explanations: authoredChangeExplanations,
            comparisons: chapterComparisons,
            tabs: editorState.tabs,
            rememberedDiskText: workspaceRememberedDiskText,
          })
        : [],
    [
      authoredChangeExplanations,
      chapterComparisons,
      editorState.tabs,
      hasAuthoredExplanations,
      workspaceRememberedDiskText,
    ]
  );

  const changeExplanationGroups = useMemo(
    () => groupChangeExplanationsByFile(activeChangeExplanations),
    [activeChangeExplanations]
  );

  const effectiveSelectedExplanationId = useMemo(() => {
    if (
      selectedExplanationId &&
      activeChangeExplanations.some(
        (entry) => entry.explanation.id === selectedExplanationId
      )
    ) {
      return selectedExplanationId;
    }
    const activeFileMatch = editorState.activePath
      ? activeChangeExplanations.find(
          (entry) => entry.explanation.target.file === editorState.activePath
        )
      : undefined;
    return (
      activeFileMatch?.explanation.id ??
      activeChangeExplanations[0]?.explanation.id ??
      null
    );
  }, [activeChangeExplanations, editorState.activePath, selectedExplanationId]);

  const activeFileInlineChangeEntries = useMemo(() => {
    if (!editorState.activePath) return [];
    return activeChangeExplanations.filter(
      (entry) =>
        !entry.fileMissing &&
        entry.explanation.target.file === editorState.activePath &&
        !(isGuided && isCoveredByGuidedTarget(entry.explanation, guidance))
    );
  }, [activeChangeExplanations, editorState.activePath, guidance, isGuided]);

  const navigateToChangeExplanation = useCallback(
    async (
      entry: ResolvedChangeExplanation,
      mode: "reveal" | "focusEditor" | "focusInline"
    ) => {
      setSelectedExplanationId(entry.explanation.id);
      if (!session || entry.fileMissing) return;

      const filePath = entry.explanation.target.file;
      if (session.snapshot().activePath !== filePath) {
        const opened = await session.open(filePath);
        if (opened !== filePath) return;
      }

      if (mode !== "reveal") {
        const indexPanel = document.querySelector<HTMLElement>(
          '[data-testid="explain-changes-index"]'
        );
        if (indexPanel && window.getComputedStyle(indexPanel).position === "absolute") {
          setExplanationsOpen(false);
        }
      }

      const coveredByGuided = isGuided && isCoveredByGuidedTarget(entry.explanation, guidance);
      const seq = ++changeNavSeqRef.current;

      if (typeof ResizeObserver !== "undefined") {
        setChangeNavRequest({
          seq,
          path: filePath,
          entryId: entry.explanation.id,
          startLine: entry.startLine,
          endLine: entry.endLine,
          anchorLine: entry.anchorLine,
          mode,
          coveredByGuided,
        });
      } else if (mode === "focusEditor") {
        const el = fallbackTextareaRef.current;
        if (el) {
          const lines = el.value.split("\n");
          const lineIdx = Math.max(0, Math.min(entry.anchorLine - 1, lines.length - 1));
          let start = 0;
          for (let i = 0; i < lineIdx; i++) start += lines[i].length + 1;
          const lineText = lines[lineIdx] ?? "";
          const leading = lineText.search(/\S/);
          const selStart = start + (leading >= 0 ? leading : 0);
          const selEnd = start + lineText.length;
          el.focus();
          el.setSelectionRange(selStart, selEnd);
        }
      } else if (mode === "focusInline") {
        if (coveredByGuided) {
          document
            .querySelector<HTMLButtonElement>('[data-testid="guided-note-marker"]')
            ?.focus();
        } else {
          setFallbackFocusMarker({ seq, entryId: entry.explanation.id });
        }
      }
    },
    [guidance, isGuided, session]
  );

  const handleOpenIndexForEntry = useCallback((entryId: string) => {
    setSelectedExplanationId(entryId);
    setExplanationsOpen(true);
    setExplanationsFocusSeq((seq) => seq + 1);
  }, []);

  const handleChangeNavHandled = useCallback((seq: number) => {
    setChangeNavRequest((current) => (current?.seq === seq ? null : current));
  }, []);

  const handleFallbackFocusMarkerHandled = useCallback((seq: number) => {
    setFallbackFocusMarker((current) => (current?.seq === seq ? null : current));
  }, []);

  const guidedTargetTab = guidance
    ? editorState.tabs.find(({ file }) => file.path === guidance.target.file)
    : undefined;
  const guidedTargetText = (guidedTargetTab && editorText(guidedTargetTab)) ?? "";
  const guidedReferenceText = useMemo(() => {
    if (!guidance) return null;
    return (
      chapterComparisons.find((cmp) => cmp.current.path === guidance.target.file)
        ?.proposed ?? null
    );
  }, [chapterComparisons, guidance]);
  const guidedRange = useMemo(
    () =>
      guidance
        ? mapReferenceRangeToWorkspace(guidedTargetText, guidedReferenceText, guidance.target)
        : null,
    [guidance, guidedReferenceText, guidedTargetText]
  );
  const guidedBaseline = guidedKey ? guidedBaselines[guidedKey] : undefined;
  const guidedEdited = Boolean(
    guidedTargetTab &&
      (guidedTargetTab.draft !== null ||
        (guidedBaseline !== undefined && guidedTargetText !== guidedBaseline))
  );
  const guidedLocated = Boolean(guidedKey && guidedLocatedKey === guidedKey);
  const guidedCompleted = chapterProgress?.completionState === "completed";
  const guidedBusy =
    verification.busy ||
    (activeChapter !== undefined &&
      verification.progress?.runningChapterId === activeChapter.chapterId);
  const guidedHasFailedResult = checkResults.some(
    (item) => item.status === "failed" || item.status === "timedOut"
  );
  const guidedHasPartialResult =
    !guidedCompleted &&
    !guidedHasFailedResult &&
    checkResults.some((item) => item.status === "passed" || item.status === "skipped");
  const guidedEditedAfterResult = Boolean(
    guidedVerifiedSnapshot &&
      guidedVerifiedSnapshot.key === guidedKey &&
      guidedVerifiedSnapshot.text !== guidedTargetText
  );
  const guidedStage: GuidedStage = guidedBusy
    ? "checking"
    : guidedHasFailedResult
      ? "retry"
      : guidedCompleted
        ? "complete"
        : guidedHasPartialResult || guidedEdited
          ? "verify"
          : guidedLocated
            ? "edit"
            : "find";

  const focusGuidedTarget = useCallback(async () => {
    if (!session || !guidance || !guidedKey) return;
    if (session.snapshot().activePath !== guidance.target.file) {
      await session.open(guidance.target.file);
    }
    setGuidedLocatedKey(guidedKey);
    if (typeof ResizeObserver !== "undefined") {
      guidedFocusSeqRef.current += 1;
      setGuidedFocusEditSignal(guidedFocusSeqRef.current);
    } else {
      const el = fallbackTextareaRef.current;
      if (el && guidedRange) {
        const lines = el.value.split("\n");
        const lineIdx = Math.max(0, Math.min(guidedRange.anchorLine - 1, lines.length - 1));
        let start = 0;
        for (let i = 0; i < lineIdx; i++) start += lines[i].length + 1;
        const lineText = lines[lineIdx] ?? "";
        const leading = lineText.search(/\S/);
        const selStart = start + (leading >= 0 ? leading : 0);
        const selEnd = start + lineText.length;
        el.focus();
        el.setSelectionRange(selStart, selEnd);
      }
    }
  }, [guidance, guidedKey, guidedRange, session]);

  const runGuidedVerify = useCallback(() => {
    if (!activeChapter || !guidedKey) return;
    setGuidedVerifiedSnapshot({ key: guidedKey, text: guidedTargetText });
    void verification.run(activeChapter.chapterId);
  }, [activeChapter, guidedKey, guidedTargetText, verification]);

  const handleGuidedTargetReached = useCallback(() => {
    if (guidedKey) setGuidedLocatedKey(guidedKey);
  }, [guidedKey]);

  const handleGuidedFocusEditHandled = useCallback((signal: number) => {
    setGuidedFocusEditSignal((current) => (current === signal ? 0 : current));
  }, []);

  // Scroll manual back to top when switching chapters
  useEffect(() => {
    if (manualScrollRef.current) {
      manualScrollRef.current.scrollTop = 0;
    }
  }, [activeChapter?.chapterId]);

  const visibleSelection =
    selectionState && selectionState.chapterId === activeChapterId
      ? selectionState.selection
      : null;

  const mountOutlineInCenter = isGuided && (hideManualForGuided || focusMode);
  const isOutlineVisible = outlineOpen && (!focusMode || isGuided);

  const hasOpenTerminal = execution.terminals.some(({ id }) => id === execution.active);
  const showBottomWorkbench = !isGuided || guidedToolsOpen || hasOpenTerminal;
  const effectiveTerminalMaximized = terminalMaximized && hasOpenTerminal;

  const horizontalLayout = resolveWorkshopHorizontalWidths({
    containerWidth: wbWidth,
    focusMode,
    leftWidthPx,
    rightWidthPx,
  });

  const bottomBounds = computeWorkshopBottomBounds(paneCenterHeight, stripHeight);
  const defaultBottomHeight = resultsOpen
    ? DEFAULT_VERIFICATION_HEIGHT_PX
    : DEFAULT_TERMINAL_HEIGHT_PX;
  const restoredBottomHeightPx = clamp(
    bottomHeightPx ?? defaultBottomHeight,
    bottomBounds.minPx,
    bottomBounds.maxPx
  );
  const effectiveTerminalHeightPx = effectiveTerminalMaximized
    ? bottomBounds.maximizedPx
    : restoredBottomHeightPx;

  const clampLeftWidth = useCallback(
    (clientX: number): number | null => {
      const container = wbRef.current;
      if (!container) return null;
      const rect = container.getBoundingClientRect();
      const containerWidth = rect.width || window.innerWidth || 1280;
      const { minPx, maxPx } = computeWorkshopLeftBounds(
        containerWidth,
        horizontalLayout.displayRightWidthPx
      );
      const rawPx = Math.round(clientX - rect.left);
      return clamp(rawPx, minPx, maxPx);
    },
    [horizontalLayout.displayRightWidthPx]
  );

  const handleLeftSplitterMouseDown = (
    event: React.MouseEvent<HTMLDivElement>
  ) => {
    if (focusMode) return;
    event.preventDefault();
    const measuredWidth = wbRef.current?.getBoundingClientRect().width;
    if (measuredWidth && measuredWidth > 0) setWbWidth(measuredWidth);
    setDragAxis("left");

    const handleMove = (moveEvent: MouseEvent) => {
      const clamped = clampLeftWidth(moveEvent.clientX);
      if (clamped !== null) {
        setLeftWidthPx(clamped);
      }
    };

    const handleUp = () => {
      setDragAxis(null);
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", handleUp);
    };

    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", handleUp);
  };

  const handleLeftSplitterDoubleClick = () => {
    setLeftWidthPx(null);
  };

  const handleLeftSplitterKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (focusMode) return;
    const measuredWidth = wbRef.current?.getBoundingClientRect().width;
    const containerWidth = measuredWidth || wbWidth || 1280;
    if (measuredWidth && measuredWidth > 0 && measuredWidth !== wbWidth) {
      setWbWidth(measuredWidth);
    }
    const liveLayout = resolveWorkshopHorizontalWidths({
      containerWidth,
      focusMode,
      leftWidthPx,
      rightWidthPx,
    });
    const currentPx = liveLayout.displayLeftWidthPx;
    const { minPx, maxPx } = liveLayout.leftBounds;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      setLeftWidthPx(clamp(currentPx - WORKSHOP_SPLITTER_STEP_PX, minPx, maxPx));
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      setLeftWidthPx(clamp(currentPx + WORKSHOP_SPLITTER_STEP_PX, minPx, maxPx));
    } else if (event.key === "Home" || event.key === "Enter") {
      event.preventDefault();
      setLeftWidthPx(null);
    }
  };

  const clampRightWidth = useCallback(
    (clientX: number): number | null => {
      const container = wbRef.current;
      if (!container) return null;
      const rect = container.getBoundingClientRect();
      const containerWidth = rect.width || window.innerWidth || 1280;
      const { minPx, maxPx } = computeWorkshopRightBounds(
        containerWidth,
        horizontalLayout.displayLeftWidthPx
      );
      const rawPx = Math.round(rect.right - clientX);
      return clamp(rawPx, minPx, maxPx);
    },
    [horizontalLayout.displayLeftWidthPx]
  );

  const handleRightSplitterMouseDown = (
    event: React.MouseEvent<HTMLDivElement>
  ) => {
    if (hideRightPane) return;
    event.preventDefault();
    const measuredWidth = wbRef.current?.getBoundingClientRect().width;
    if (measuredWidth && measuredWidth > 0) setWbWidth(measuredWidth);
    setDragAxis("right");

    const handleMove = (moveEvent: MouseEvent) => {
      const clamped = clampRightWidth(moveEvent.clientX);
      if (clamped !== null) {
        setRightWidthPx(clamped);
      }
    };

    const handleUp = () => {
      setDragAxis(null);
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", handleUp);
    };

    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", handleUp);
  };

  const handleRightSplitterDoubleClick = () => {
    setRightWidthPx(null);
  };

  const handleRightSplitterKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (hideRightPane) return;
    const measuredWidth = wbRef.current?.getBoundingClientRect().width;
    const containerWidth = measuredWidth || wbWidth || 1280;
    if (measuredWidth && measuredWidth > 0 && measuredWidth !== wbWidth) {
      setWbWidth(measuredWidth);
    }
    const liveLayout = resolveWorkshopHorizontalWidths({
      containerWidth,
      focusMode,
      leftWidthPx,
      rightWidthPx,
    });
    const currentPx = liveLayout.displayRightWidthPx;
    const { minPx, maxPx } = liveLayout.rightBounds;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      setRightWidthPx(clamp(currentPx + WORKSHOP_SPLITTER_STEP_PX, minPx, maxPx));
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      setRightWidthPx(clamp(currentPx - WORKSHOP_SPLITTER_STEP_PX, minPx, maxPx));
    } else if (event.key === "Home" || event.key === "Enter") {
      event.preventDefault();
      setRightWidthPx(null);
    }
  };

  const clampBottomHeight = useCallback((clientY: number): number | null => {
    const center = paneCenterRef.current;
    if (!center) return null;
    const rect = center.getBoundingClientRect();
    const measuredHeight = rect.height || paneCenterHeight || 720;
    const measuredStrip = stripRef.current?.getBoundingClientRect().height || 38;
    const { minPx, maxPx } = computeWorkshopBottomBounds(measuredHeight, measuredStrip);
    const rawPx = Math.round(rect.bottom - clientY - measuredStrip);
    return clamp(rawPx, minPx, maxPx);
  }, [paneCenterHeight]);

  const handleBottomSplitterMouseDown = (
    event: React.MouseEvent<HTMLDivElement>
  ) => {
    event.preventDefault();
    setDragAxis("terminal");
    if (effectiveTerminalMaximized) {
      setTerminalMaximized(false);
    }

    const handleMove = (moveEvent: MouseEvent) => {
      const clamped = clampBottomHeight(moveEvent.clientY);
      if (clamped !== null) {
        setTerminalMaximized(false);
        setBottomHeightPx(clamped);
      }
    };

    const handleUp = () => {
      setDragAxis(null);
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", handleUp);
    };

    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", handleUp);
  };

  const handleBottomSplitterDoubleClick = () => {
    setTerminalMaximized(false);
    setBottomHeightPx(null);
  };

  const handleBottomSplitterKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const measuredHeight = paneCenterRef.current?.getBoundingClientRect().height || paneCenterHeight || 720;
    const measuredStrip = stripRef.current?.getBoundingClientRect().height || 38;
    const { minPx, maxPx } = computeWorkshopBottomBounds(measuredHeight, measuredStrip);
    const currentPx = resultsOpen ? restoredBottomHeightPx : effectiveTerminalHeightPx;
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setTerminalMaximized(false);
      setBottomHeightPx(clamp(currentPx + WORKSHOP_SPLITTER_STEP_PX, minPx, maxPx));
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setTerminalMaximized(false);
      setBottomHeightPx(clamp(currentPx - WORKSHOP_SPLITTER_STEP_PX, minPx, maxPx));
    } else if (event.key === "Home" || event.key === "Enter") {
      event.preventDefault();
      setTerminalMaximized(false);
      setBottomHeightPx(null);
    }
  };

  const handleLeftRailModeChange = useCallback(
    (nextMode: WorkshopLeftRailMode) => {
      setLeftRailMode(nextMode);
      if (nextMode === "files") {
        recordLocalMetric({ kind: "fileTreeOpen" });
      }
    },
    [recordLocalMetric]
  );

  const handleOpenLeftRailFile = useCallback(
    (filePath: string) => {
      if (externalOpenFileRef.current) {
        void externalOpenFileRef.current(filePath);
      } else {
        void session?.open(filePath);
      }
    },
    [session]
  );

  const externalFileTreeBinding = useMemo(
    () => ({
      open: leftRailMode === "files" && !focusMode,
      onOpen: () => {
        if (focusMode) onToggleFocusMode();
        setLeftRailMode("files");
      },
      onToggle: () => {
        if (focusMode) onToggleFocusMode();
        setLeftRailMode((current) => (current === "files" ? "chapters" : "files"));
      },
      onRegisterOpenHandler: (handler: ((path: string) => Promise<void>) | null) => {
        externalOpenFileRef.current = handler;
      },
    }),
    [focusMode, leftRailMode, onToggleFocusMode]
  );

  const t = messages.workbench;
  const tw = messages.workshop;

  const exerciseOrdinal = useMemo(() => {
    if (!activeChapter || activeChapter.kind !== "exercise") return null;
    let count = 0;
    for (const ch of course.chapters) {
      if (ch.kind === "exercise") {
        count += 1;
      }
      if (ch.chapterId === activeChapter.chapterId) {
        return count;
      }
    }
    return null;
  }, [course.chapters, activeChapter]);

  const commandById = useMemo(() => {
    const map = new Map<string, CommandBlock>();
    if (activeChapter) {
      for (const cmd of activeChapter.commands) {
        map.set(cmd.id, cmd);
      }
    }
    return map;
  }, [activeChapter]);

  const leftRailStyle: CSSProperties | undefined =
    !focusMode && horizontalLayout.effectiveLeftWidthPx !== null
      ? { width: `${horizontalLayout.effectiveLeftWidthPx}px` }
      : undefined;

  const rightPaneStyle: CSSProperties | undefined =
    !focusMode && horizontalLayout.effectiveRightWidthPx !== null
      ? { width: `${horizontalLayout.effectiveRightWidthPx}px` }
      : undefined;

  const w = messages.workspace;

  const threeStep = activeChapter?.threeStep ?? null;
  const isThreeStepMode =
    activeChapter?.presentation === "threeStep" && threeStep !== null;
  const chapterFile = threeStep?.step2EntryFile;
  const referenceTrigger = course.trusted && session && activeChapter ? (
    <WorkspaceComparisonTrigger key={`${session.workspace.id}:${activeChapter.chapterId}`}
      session={session} chapterId={activeChapter.chapterId} settings={settings} messages={messages}
      disabled={switching} />
  ) : null;
  const explainChangesTrigger = hasAuthoredExplanations ? (
    <button
      ref={explainChangesTriggerRef}
      type="button"
      className="btn btn--secondary btn--xs explain-changes-trigger"
      aria-label={messages.changeExplanations.triggerAria}
      aria-expanded={explanationsOpen}
      data-testid="explain-changes-toggle"
      onClick={() => setExplanationsOpen((open) => !open)}
    >
      <BookOpenIcon size={12} />
      <span>{messages.changeExplanations.trigger}</span>
      {activeChangeExplanations.length > 0 && (
        <span
          className="mono explain-changes-count"
          data-testid="explain-changes-count"
        >
          {activeChangeExplanations.length}
        </span>
      )}
    </button>
  ) : undefined;
  const activeReflectionsHtml = isThreeStepMode
    ? threeStep.reflectionsHtml
    : (activeChapter?.reflectionsHtml ?? null);

  const visibleStepNumbers = useMemo(() => {
    if (!threeStep) {
      return { step1: null, step2: null, step3: null };
    }
    const hasStep1 = threeStep.step1CommandIds.length > 0;
    const hasStep2 =
      Boolean(threeStep.step2Html) || Boolean(threeStep.step2EntryFile) || Boolean(activeChapter?.hasReferenceHint);
    const hasStep3 =
      threeStep.step3Checks.length > 0 ||
      Boolean(threeStep.step3IntroHtml) ||
      Boolean(threeStep.requiresDaemon);

    const step1 = hasStep1 ? 1 : null;
    const step2 = hasStep2 ? (step1 ?? 0) + 1 : null;
    const step3 = hasStep3 ? (step2 ?? step1 ?? 0) + 1 : null;
    return { step1, step2, step3 };
  }, [activeChapter?.hasReferenceHint, threeStep]);

  const secondaryCommands = useMemo(() => {
    if (!threeStep) return [];
    return threeStep.secondaryCommandIds
      .map((id) => commandById.get(id))
      .filter((cmd): cmd is CommandBlock => cmd !== undefined);
  }, [threeStep, commandById]);

  const reloadFileLabel = pendingReload?.changedPaths[0]
    ? getFileBasename(pendingReload.changedPaths[0])
    : course.title;

  const pendingConfirmation = execution.confirmation;
  const isResizingX = dragAxis === "left" || dragAxis === "right";
  const isResizingY = dragAxis === "terminal";
  const tutorAvailable = Boolean(
    onOpenTutor &&
      onCloseTutor &&
      onTutorSnapshotChange &&
      onUpdateSettings &&
      onOpenTutorSettings
  );
  const tutorIndicator = useTutorTabIndicator(
    tutorSnapshot,
    tutorAvailable && tutorOpen && !hideRightPane,
    session?.workspace.id ?? null
  );

  const instructionsContent = (
    <>
      {course.source.kind === "gitPack" && (
        <div className="git-course-actions">
          <ArcButton
            type="button"
            className="btn btn--secondary btn--xs"
            disabled={reloading || switching}
            onClick={onReloadCourse}
          >
            <RefreshIcon size={12} />
            {reloading ? messages.coursePack.gitLoading : messages.coursePack.gitRefresh}
          </ArcButton>
        </div>
      )}

      {pendingReload ? (
        <div
          className="reload-banner"
          role="status"
          data-testid="hot-reload-banner"
        >
          <div className="reload-copy">
            <strong>{t.reloadTitle}</strong>
            <span>
              {interpolate(t.reloadDetail, { file: reloadFileLabel })}
            </span>
          </div>
          <div className="reload-actions">
            <ArcButton
              type="button"
              className="btn btn--primary btn--xs btn--pill"
              disabled={reloading}
              onClick={onReloadCourse}
            >
              <RefreshIcon size={12} />
              <span>{t.reloadAction}</span>
            </ArcButton>
            <ArcButton
              type="button"
              className="btn btn--ghost btn--xs"
              onClick={onDismissReload}
            >
              {t.reloadDismiss}
            </ArcButton>
          </div>
        </div>
      ) : null}

      <div
        ref={manualScrollRef}
        className="manual-scroll"
        onMouseDown={() => {
          manualDraggingRef.current = true;
        }}
        onMouseUp={() => {
          manualDraggingRef.current = false;
          handleManualSelection();
        }}
        onKeyUp={(event) => {
          if (event.key !== "Escape") handleManualSelection();
        }}
        onScroll={() => handleSelectionChange(null)}
      >
        {activeChapter ? (
          <div ref={manualInnerRef} className="manual-inner">
            {activeIndex === 0 && course.introHtml ? (
              <div
                className="course-intro md-prose"
                data-testid="course-intro"
                dangerouslySetInnerHTML={{ __html: course.introHtml }}
              />
            ) : null}

            <header className="manual-hero">
              <div className="manual-hero-meta">
                <span
                  className={`badge ${
                    activeChapter.kind === "guide"
                      ? "badge--neutral"
                      : "badge--accent"
                  }`}
                  data-testid="chapter-kind-badge"
                >
                  {activeChapter.kind === "guide"
                    ? t.chapterKindGuide
                    : t.chapterKindExercise}
                </span>
                <span className="mono chapter-id-chip">
                  #{activeChapter.chapterId}
                </span>
              </div>
              <h2>{formatChapterTitle(activeChapter, messages)}</h2>
              {isThreeStepMode && activeChapter.summaryHtml ? (
                <div
                  className="md-prose md-prose--summary"
                  dangerouslySetInnerHTML={{
                    __html: activeChapter.summaryHtml,
                  }}
                />
              ) : null}
            </header>

            {isThreeStepMode ? (
              <div
                className="three-step-flow"
                data-testid="three-step-flow"
              >
                {visibleStepNumbers.step1 !== null ? (
                  <section
                    className="step-section"
                    data-testid="step-1-section"
                  >
                    <div className="step-head">
                      <span className="step-num">
                        {visibleStepNumbers.step1}
                      </span>
                      <h3>{t.step1Title}</h3>
                    </div>
                    {threeStep.step1IntroHtml ? (
                      <div
                        className="md-prose"
                        dangerouslySetInnerHTML={{
                          __html: threeStep.step1IntroHtml,
                        }}
                      />
                    ) : null}
                    {threeStep.step1CommandIds.map((cmdId) => {
                      const cmd = commandById.get(cmdId);
                      if (!cmd) return null;
                      return renderCommand(cmd);
                    })}
                  </section>
                ) : null}

                {visibleStepNumbers.step2 !== null ? (
                  <section
                    className="step-section"
                    data-testid="step-2-section"
                  >
                    <div className="step-head">
                      <span className="step-num">
                        {visibleStepNumbers.step2}
                      </span>
                      <h3>{t.step2Title}</h3>
                      {chapterFile ? (
                        course.trusted && session ? (
                          <button
                            type="button"
                            className="file-pill mono workspace-chapter-file"
                            aria-label={interpolate(w.openChapterFile, { path: chapterFile })}
                            disabled={switching}
                            onClick={() => void session.open(chapterFile)}
                          >
                            <FileCodeIcon size={12} />
                            <span>{chapterFile}</span>
                          </button>
                        ) : (
                          <span className="file-pill mono">{chapterFile}</span>
                        )
                      ) : null}
                    </div>
                    {referenceTrigger}
                    {threeStep.step2Html ? (
                      <div
                        className="md-prose"
                        dangerouslySetInnerHTML={{
                          __html: threeStep.step2Html,
                        }}
                      />
                    ) : null}
                  </section>
                ) : null}

                {visibleStepNumbers.step2 === null &&
                  course.source.kind !== "localMarkdown" &&
                  referenceTrigger}

                {visibleStepNumbers.step3 !== null ? (
                  <section
                    className="step-section"
                    data-testid="step-3-section"
                  >
                    <div className="step-head">
                      <span className="step-num">
                        {visibleStepNumbers.step3}
                      </span>
                      <h3>{t.step3Title}</h3>
                    </div>

                    <div className="verify-card">
                      {threeStep.requiresDaemon ? (
                        <div className="daemon-req-note">
                          <span className="dot dot--ok" aria-hidden="true" />
                          <span>
                            {interpolate(t.requiresDaemonLabel, {
                              label: threeStep.requiresDaemon.label,
                              port: threeStep.requiresDaemon.port,
                            })}
                          </span>
                        </div>
                      ) : null}

                      {threeStep.step3IntroHtml ? (
                        <div
                          className="md-prose"
                          dangerouslySetInnerHTML={{
                            __html: threeStep.step3IntroHtml,
                          }}
                        />
                      ) : null}

                      {threeStep.step3Checks.map((check) => {
                        const result = checkResults.find((r) => r.checkId === check.id);
                        const isFailed =
                          result?.status === "failed" || result?.status === "timedOut";
                        return (
                          <div key={check.id} className="v-item">
                            <div className="v-row">
                              {check.kind === "selfCheck" ? (
                                <input
                                  type="checkbox"
                                  className="arc-checkbox"
                                  aria-label={check.title}
                                  disabled={!session || switching || verification.busy}
                                  checked={chapterProgress?.selfChecks[check.id] ?? false}
                                  onChange={(event) =>
                                    session &&
                                    void verification.update({
                                      type: "setSelfCheck",
                                      payload: {
                                        workspaceId: session.workspace.id,
                                        chapterId: activeChapter.chapterId,
                                        checkId: check.id,
                                        checked: event.target.checked,
                                      },
                                    })
                                  }
                                />
                              ) : (
                                <span
                                  className={`badge badge--${
                                    result?.status === "passed"
                                      ? "success"
                                      : result?.status === "failed" ||
                                          result?.status === "timedOut"
                                        ? "danger"
                                        : "neutral"
                                  }`}
                                >
                                  {result
                                    ? messages.verification.status[result.status]
                                    : t.checkKinds[check.kind]}
                                </span>
                              )}
                              <span className="v-text">
                                {check.title}
                                {check.kind === "selfCheck" && check.required && (
                                  <span className="badge badge--neutral">
                                    {messages.verification.required}
                                  </span>
                                )}
                              </span>
                              {result && <span className="mono">{result.durationMs} ms</span>}
                              {isFailed && result && (
                                <button
                                  type="button"
                                  className="btn btn--ai-soft btn--xs btn--pill"
                                  aria-label={interpolate(
                                    messages.tutor.context.askAiCheckFailure,
                                    { title: check.title }
                                  )}
                                  data-testid={`step3-check-ask-ai-${check.id}`}
                                  onClick={() =>
                                    triggerAskAI(
                                      {
                                        source: "checkFailure",
                                        label: check.title,
                                        text: formatCheckFailureQuote(
                                          check,
                                          result,
                                          messages,
                                          settings.locale
                                        ),
                                      },
                                      messages.tutor.quickPrompts.checkFailure,
                                      "diagnoseError"
                                    )
                                  }
                                >
                                  <SparklesIcon size={11} />
                                  <span>{messages.tutor.context.askAiAction}</span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                      <div className="verification-actions">
                        {threeStep.step3Checks.some((c) => c.kind !== "selfCheck") ? (
                          <ArcButton
                            className="btn btn--primary btn--sm"
                            type="button"
                            disabled={
                              !session ||
                              switching ||
                              verification.busy ||
                              !!verification.progress?.runningChapterId
                            }
                            onClick={() => {
                              setResultsOpen(true);
                              void verification.run(activeChapter.chapterId);
                            }}
                          >
                            {verification.progress?.runningChapterId ===
                            activeChapter.chapterId
                              ? messages.verification.running
                              : messages.verification.run}
                          </ArcButton>
                        ) : (
                          <ArcButton
                            className="btn btn--secondary btn--sm"
                            type="button"
                            disabled={
                              !session ||
                              switching ||
                              verification.busy ||
                              chapterProgress?.completionState === "completed"
                            }
                            onClick={() =>
                              session &&
                              void verification.update({
                                type: "completeExercise",
                                payload: {
                                  workspaceId: session.workspace.id,
                                  chapterId: activeChapter.chapterId,
                                },
                              })
                            }
                          >
                            {messages.verification.complete}
                          </ArcButton>
                        )}
                        {chapterProgress?.completionState === "completed" && (
                          <span className="verification-completed">
                            {messages.verification.completed}
                          </span>
                        )}
                      </div>
                    </div>
                  </section>
                ) : null}

                {secondaryCommands.length > 0 ? (
                  <details
                    className="disclosure"
                    data-testid="secondary-commands-details"
                  >
                    <summary>
                      <span>
                        {interpolate(t.secondaryCommandsTitle, {
                          count: secondaryCommands.length,
                        })}
                      </span>
                    </summary>
                    <div className="disclosure-body">
                      {secondaryCommands.map((cmd) => renderCommand(cmd))}
                    </div>
                  </details>
                ) : null}
              </div>
            ) : (
              <div
                className="linear-flow"
                data-testid="linear-fallback-flow"
              >
                {!course.isBuiltin && activeChapter.kind === "guide" ? (
                  <div className="fallback-note">
                    <BookOpenIcon size={13} />
                    <span>{t.linearFallbackNotice}</span>
                  </div>
                ) : null}

                {activeChapter.hasReferenceHint ||
                (course.source.kind !== "localMarkdown" &&
                  activeChapter.kind === "exercise")
                  ? referenceTrigger
                  : null}
                {activeChapter.blocks.map((block, blockIdx) => {
                  if (block.kind === "prose") {
                    return (
                      <div
                        key={`prose-${blockIdx}`}
                        className="md-prose"
                        dangerouslySetInnerHTML={{ __html: block.html }}
                      />
                    );
                  }
                  const cmd = commandById.get(block.commandId);
                  if (!cmd) return null;
                  return renderCommand(cmd);
                })}
                {activeChapter.kind === "exercise" && (
                  <div className="verification-actions">
                    <ArcButton
                      type="button"
                      className="btn btn--secondary btn--sm"
                      disabled={
                        !session ||
                        switching ||
                        chapterProgress?.completionState === "completed"
                      }
                      onClick={() =>
                        session &&
                        void verification.update({
                          type: "completeExercise",
                          payload: {
                            workspaceId: session.workspace.id,
                            chapterId: activeChapter.chapterId,
                          },
                        })
                      }
                    >
                      {messages.verification.complete}
                    </ArcButton>
                    {chapterProgress?.completionState === "completed" && (
                      <span className="verification-completed">
                        {messages.verification.completed}
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}

            {activeReflectionsHtml ? (
              <details
                className="disclosure"
                data-testid="reflections-details"
              >
                <summary>
                  <span>{t.reflectionsTitle}</span>
                </summary>
                <div className="disclosure-body">
                  <div
                    className="reflect-box md-prose"
                    dangerouslySetInnerHTML={{
                      __html: activeReflectionsHtml,
                    }}
                  />
                  <div className="reflect-actions">
                    <button
                      type="button"
                      className="btn btn--ai-soft btn--xs btn--pill"
                      data-testid="reflections-ask-ai"
                      onClick={() =>
                        triggerAskAI(
                          {
                            source: "reflection",
                            label: t.reflectionsTitle,
                            text: htmlToPlainText(activeReflectionsHtml),
                          },
                          messages.tutor.quickPrompts.reflection
                        )
                      }
                    >
                      <SparklesIcon size={12} />
                      <span>{messages.tutor.context.askAiReflection}</span>
                    </button>
                  </div>
                </div>
              </details>
            ) : null}

            <footer className="manual-foot-nav">
              <ArcButton
                type="button"
                className="btn btn--secondary btn--sm manual-foot-btn"
                disabled={!prevChapter}
                onClick={() => {
                  if (prevChapter) onSelectChapter(prevChapter.chapterId);
                }}
              >
                <ChevronLeftIcon size={13} />
                <span>
                  {prevChapter
                    ? formatChapterTitle(prevChapter, messages)
                    : t.prevChapter}
                </span>
              </ArcButton>
              <ArcButton
                type="button"
                className="btn btn--secondary btn--sm manual-foot-btn"
                disabled={!nextChapter}
                onClick={() => {
                  if (nextChapter) onSelectChapter(nextChapter.chapterId);
                }}
              >
                <span>
                  {nextChapter
                    ? formatChapterTitle(nextChapter, messages)
                    : t.nextChapter}
                </span>
                <ChevronRightIcon size={13} />
              </ArcButton>
            </footer>
          </div>
        ) : null}
      </div>
    </>
  );

  const tutorContent =
    tutorAvailable &&
    onCloseTutor &&
    onTutorSnapshotChange &&
    onUpdateSettings &&
    onOpenTutorSettings ? (
      <TutorDrawer
        open={tutorOpen && !hideRightPane}
        client={client}
        course={course}
        activeChapterId={activeChapter?.chapterId ?? ""}
        session={session}
        editorCursor={editorCursor}
        verificationProgress={verification.progress}
        terminalRevision={execution.outputVersion}
        askRequest={pendingAskRequest}
        onConsumeAskRequest={handleConsumeAskRequest}
        settings={settings}
        messages={messages}
        snapshot={tutorSnapshot}
        onSnapshotChange={onTutorSnapshotChange}
        onUpdateSettings={onUpdateSettings}
        onOpenTutorSettings={onOpenTutorSettings}
        onRequestTrust={onRequestTrust}
        onChooseWorkspace={onChooseWorkspace}
        onClose={() => {
          setPendingAskRequest(null);
          onCloseTutor({ restoreFocus: true });
        }}
        onError={onExecutionError}
      />
    ) : null;

  return (
    <section
      ref={wbRef}
      className={`wb wb--workshop${focusMode ? " is-focus" : ""}${isResizingX ? " is-resizing" : ""}${isResizingY ? " is-resizing-y" : ""}${isGuided ? " is-guided" : ""}${hideManualForGuided ? " is-guided-focused" : ""}`}
      aria-label={isGuided ? messages.guided.regionLabel : t.ariaLabel}
      data-testid="course-workbench"
      data-focus={focusMode ? "true" : "false"}
      data-guided={isGuided ? "true" : undefined}
    >
      {/* Column 1: Left Rail (Mini Landscape + Course Switcher + Progress Track + Chapters / Files) */}
      <WorkshopLeftRail
        course={course}
        activeChapterId={activeChapter?.chapterId ?? ""}
        verificationProgress={verification.progress}
        session={session}
        editorActivePath={editorState.activePath}
        treeVersion={editorState.treeVersion}
        busy={editorState.busy}
        switching={switching}
        workbenchTheme={settings.workbenchTheme}
        locale={settings.locale}
        messages={messages}
        mode={leftRailMode}
        onModeChange={handleLeftRailModeChange}
        style={leftRailStyle}
        hidden={focusMode}
        onOpenCourseSwitcher={onOpenCourseSwitcher}
        onSelectChapter={onSelectChapter}
        onOpenFile={handleOpenLeftRailFile}
        onChooseWorkspace={onChooseWorkspace}
        onRequestTrust={onRequestTrust}
      />

      {/* Splitter 1: Left Rail <-> Center */}
      <div
        className={`split-x split-x--left${dragAxis === "left" ? " is-drag" : ""}`}
        role="separator"
        aria-orientation="vertical"
        aria-label={tw.leftSplitterAriaLabel}
        aria-valuenow={horizontalLayout.displayLeftWidthPx}
        aria-valuemin={horizontalLayout.leftBounds.minPx}
        aria-valuemax={horizontalLayout.leftBounds.maxPx}
        tabIndex={focusMode ? -1 : 0}
        title={tw.leftSplitterTitle}
        data-testid="left-splitter"
        hidden={focusMode}
        onMouseDown={handleLeftSplitterMouseDown}
        onDoubleClick={handleLeftSplitterDoubleClick}
        onKeyDown={handleLeftSplitterKeyDown}
      />

      {/* Column 2: Center Editor + Bottom Checks / Terminal (or Central Gate Card) */}
      <section ref={paneCenterRef} className="pane-center desk-writing" aria-label={t.stageAriaLabel}>
        {stage ?? (session && workbench ? (
          <>
            {mountOutlineInCenter && (
              <ChapterOutlineDrawer
                open={isOutlineVisible}
                chapters={course.chapters}
                totalExercises={course.totalExercises}
                activeChapterId={activeChapter?.chapterId ?? ""}
                messages={messages}
                onSelectChapter={onSelectChapter}
                onClose={handleCloseOutline}
              />
            )}
            {isGuided && guidance && guidedRange && (
              <GuidedExerciseHeader
                guidance={guidance}
                exerciseOrdinal={exerciseOrdinal}
                totalExercises={course.totalExercises}
                targetStartLine={guidedRange.startLine}
                targetEndLine={guidedRange.endLine}
                located={guidedLocated}
                edited={guidedEdited}
                completed={guidedCompleted}
                stage={guidedStage}
                busy={guidedBusy || switching}
                toolsOpen={guidedToolsOpen}
                outlineOpen={isOutlineVisible}
                prevChapter={prevChapter}
                nextChapter={nextChapter}
                messages={messages}
                explainChangesControl={explainChangesTrigger}
                onToggleOutline={() => setOutlineOpen((open) => !open)}
                onSelectChapter={onSelectChapter}
                onFocusTarget={() => void focusGuidedTarget()}
                onVerify={runGuidedVerify}
                onToggleTools={() => setGuidedToolsOpen((open) => !open)}
              />
            )}
            <WorkspaceEditor
              key={session.workspace.id}
              session={session}
              settings={settings}
              messages={messages}
              switching={switching}
              tutorOpen={tutorOpen}
              externalFileTree={externalFileTreeBinding}
              hideChrome={isGuided && !guidedToolsOpen}
              extraControls={
                isGuided ? (
                  <>
                    {referenceTrigger}
                    <button
                      type="button"
                      className="btn btn--ghost btn--xs"
                      aria-expanded={guidedManualOpen}
                      onClick={() => {
                        if (!guidedManualOpen && focusMode) {
                          onToggleFocusMode();
                        }
                        setGuidedManualOpen((open) => !open);
                      }}
                    >
                      {guidedManualOpen ? messages.guided.hideManual : messages.guided.showManual}
                    </button>
                  </>
                ) : (
                  explainChangesTrigger
                )
              }
              sidePanel={
                hasAuthoredExplanations ? (
                  <ChangeExplanationIndex
                    open={explanationsOpen}
                    groups={changeExplanationGroups}
                    selectedId={effectiveSelectedExplanationId}
                    focusRequestSeq={explanationsFocusSeq}
                    messages={messages}
                    triggerRef={explainChangesTriggerRef}
                    onSelectEntry={(entry) =>
                      void navigateToChangeExplanation(entry, "reveal")
                    }
                    onGoToCode={(entry) =>
                      void navigateToChangeExplanation(entry, "focusEditor")
                    }
                    onFocusInlineNote={(entry) =>
                      void navigateToChangeExplanation(entry, "focusInline")
                    }
                    onClose={() => setExplanationsOpen(false)}
                  />
                ) : undefined
              }
              fallbackTextareaRef={fallbackTextareaRef}
              onEditorReady={setGuidedEditor}
              editorOverlay={
                <>
                  {isGuided &&
                  guidance &&
                  guidedRange &&
                  editorState.activePath === guidance.target.file ? (
                    useMonaco ? (
                      guidedEditor ? (
                        <Suspense fallback={null}>
                          <LazyGuidedCodeNote
                            editor={guidedEditor}
                            path={guidance.target.file}
                            targetStartLine={guidedRange.startLine}
                            targetEndLine={guidedRange.endLine}
                            anchorLine={guidedRange.anchorLine}
                            guidance={guidance}
                            messages={messages}
                            revealSignal={guidedRevealSignal}
                            focusEditSignal={guidedFocusEditSignal}
                            onTargetReached={handleGuidedTargetReached}
                            onFocusEditHandled={handleGuidedFocusEditHandled}
                          />
                        </Suspense>
                      ) : null
                    ) : (
                      <GuidedFallbackNote
                        guidance={guidance}
                        targetStartLine={guidedRange.startLine}
                        targetEndLine={guidedRange.endLine}
                        messages={messages}
                        onReturnFocus={() => {
                          fallbackTextareaRef.current?.focus();
                        }}
                      />
                    )
                  ) : null}
                  {hasAuthoredExplanations && editorState.activePath ? (
                    useMonaco ? (
                      guidedEditor &&
                      (activeFileInlineChangeEntries.length > 0 ||
                        changeNavRequest !== null) ? (
                        <Suspense fallback={null}>
                          <LazyChangeExplanationEditorLayer
                            editor={guidedEditor}
                            path={editorState.activePath}
                            entries={activeFileInlineChangeEntries}
                            selectedId={effectiveSelectedExplanationId}
                            messages={messages}
                            navRequest={changeNavRequest}
                            onSelectEntry={setSelectedExplanationId}
                            onOpenIndexForEntry={handleOpenIndexForEntry}
                            onNavHandled={handleChangeNavHandled}
                          />
                        </Suspense>
                      ) : null
                    ) : (
                      <ChangeExplanationFallbackBar
                        entries={activeFileInlineChangeEntries}
                        messages={messages}
                        onSelectEntry={setSelectedExplanationId}
                        onOpenIndexForEntry={handleOpenIndexForEntry}
                        onReturnFocus={() => fallbackTextareaRef.current?.focus()}
                        focusMarkerId={fallbackFocusMarker}
                        onFocusMarkerHandled={handleFallbackFocusMarkerHandled}
                      />
                    )
                  ) : null}
                </>
              }
              onChangeWorkspace={onReturnToDraft ?? onChooseWorkspace}
              workspaceActionLabel={onReturnToDraft ? messages.coursePack.returnDraft : undefined}
              workspaceLabel={onReturnToDraft ? messages.coursePack.trialTitle : undefined}
              onOpenRuntimeSettings={onOpenRuntimeSettings}
              onUpdateSettings={onUpdateSettings}
              onFileTreeOpen={() => recordLocalMetric({ kind: "fileTreeOpen" })}
              onRevokeTrust={course.isBuiltin ? undefined : onRevokeTrust}
              onSelectionChange={handleSelectionChange}
              onCursorContextChange={setEditorCursor}
            />
            {isGuided && (
              <GuidedCheckPanel
                stage={guidedStage}
                busy={guidedBusy || switching}
                edited={guidedEdited}
                editedAfterResult={guidedEditedAfterResult}
                chapterProgress={chapterProgress}
                checks={activeChapter?.threeStep?.step3Checks ?? []}
                results={checkResults}
                completedExercises={verification.progress?.completedExercises ?? 0}
                totalExercises={course.totalExercises}
                nextChapter={nextChapter}
                locale={settings.locale}
                messages={messages}
                onVerify={runGuidedVerify}
                onReturnToEdit={() => void focusGuidedTarget()}
                onSelectChapter={onSelectChapter}
                onToggleSelfCheck={
                  activeChapter
                    ? (checkId, checked) =>
                        void verification.update({
                          type: "setSelfCheck",
                          payload: {
                            workspaceId: session.workspace.id,
                            chapterId: activeChapter.chapterId,
                            checkId,
                            checked,
                          },
                        })
                    : undefined
                }
                onAskFailure={(check, result) =>
                  triggerAskAI(
                    {
                      source: "checkFailure",
                      label: check?.title ?? result.checkId,
                      text: formatCheckFailureQuote(check, result, messages, settings.locale),
                    },
                    messages.tutor.quickPrompts.checkFailure,
                    "diagnoseError"
                  )
                }
              />
            )}
            {showBottomWorkbench && (hasOpenTerminal || resultsOpen) && (
              <div
                className={`split-y${dragAxis === "terminal" ? " is-drag" : ""}`}
                role="separator"
                aria-orientation="horizontal"
                aria-label={t.terminalSplitterAriaLabel}
                aria-valuenow={resultsOpen ? restoredBottomHeightPx : effectiveTerminalHeightPx}
                aria-valuemin={bottomBounds.minPx}
                aria-valuemax={bottomBounds.maxPx}
                tabIndex={0}
                title={t.terminalSplitterTitle}
                data-testid="terminal-splitter"
                onMouseDown={handleBottomSplitterMouseDown}
                onDoubleClick={handleBottomSplitterDoubleClick}
                onKeyDown={handleBottomSplitterKeyDown}
              />
            )}
            {showBottomWorkbench && (
              <div ref={stripRef} className="verification-strip">
                <div className="verification-tabs" role="tablist" aria-label={messages.verification.results} onKeyDown={event=>{
                  if (!["ArrowLeft","ArrowRight","Home","End"].includes(event.key) || (event.target as HTMLElement).getAttribute("role") !== "tab") return;
                  event.preventDefault(); const next = event.key === "Home" ? false : event.key === "End" ? true : !resultsOpen;
                  setResultsOpen(next); document.getElementById(next ? "verification-results-tab" : "execution-terminal-tab")?.focus();
                }}>
                  <button type="button" role="tab" id="execution-terminal-tab" aria-selected={!resultsOpen} tabIndex={resultsOpen ? -1 : 0} aria-controls="execution-terminal-panel" onClick={()=>setResultsOpen(false)}>{messages.execution.terminal}</button>
                  <button type="button" role="tab" id="verification-results-tab" aria-selected={resultsOpen} tabIndex={resultsOpen ? 0 : -1} aria-controls="verification-results-panel" onClick={()=>setResultsOpen(true)}>{messages.verification.results} <span className="mono">{checkResults.filter(r=>r.status==="passed").length}/{checkResults.length}</span></button>
                </div>
                <div className="verification-record-actions">
                  <ArcButton className="btn btn--ghost btn--xs" type="button" onClick={()=>void verification.exportRecord()}>{messages.verification.export}</ArcButton>
                  <ArcButton className="btn btn--ghost btn--xs" type="button" onClick={()=>setResetOpen(true)}>{messages.verification.reset}</ArcButton>
                </div>
              </div>
            )}
            <div
              role="tabpanel"
              id="verification-results-panel"
              aria-labelledby="verification-results-tab"
              hidden={!showBottomWorkbench || !resultsOpen}
              className="verification-panel"
              style={bottomHeightPx !== null ? { height: `${restoredBottomHeightPx}px` } : undefined}
            >
              <CheckResults
                checks={activeChapter?.threeStep?.step3Checks ?? []}
                results={checkResults}
                messages={messages}
                locale={settings.locale}
                onAskCheck={(check, result) =>
                  triggerAskAI(
                    {
                      source: "checkFailure",
                      label: check?.title ?? result.checkId,
                      text: formatCheckFailureQuote(check, result, messages, settings.locale),
                    },
                    messages.tutor.quickPrompts.checkFailure,
                    "diagnoseError"
                  )
                }
                onAskAll={() => {
                  const specs = activeChapter?.threeStep?.step3Checks ?? [];
                  const failing = checkResults.filter(
                    (r) => r.status === "failed" || r.status === "timedOut"
                  );
                  const targets = failing.length > 0 ? failing : checkResults;
                  const summaryText = targets
                    .map((result) =>
                      formatCheckFailureQuote(
                        specs.find((s) => s.id === result.checkId),
                        result,
                        messages,
                        settings.locale
                      )
                    )
                    .join("\n\n");
                  triggerAskAI(
                    {
                      source: "verificationPanel",
                      label: messages.verification.results,
                      text: summaryText,
                    },
                    messages.tutor.quickPrompts.verificationPanel,
                    "diagnoseError"
                  );
                }}
              />
            </div>
            <div
              role="tabpanel"
              className={`execution-terminal-container${effectiveTerminalMaximized ? " execution-terminal-container--maximized" : ""}`}
              id="execution-terminal-panel"
              aria-labelledby="execution-terminal-tab"
              hidden={!showBottomWorkbench || resultsOpen}
              style={hasOpenTerminal ? { height: `${effectiveTerminalHeightPx}px` } : undefined}
            >
              <TerminalPanel
                key={`terminal-${session.workspace.id}`}
                workbench={workbench}
                state={execution}
                messages={messages}
                settings={settings}
                disabled={switching}
                maximized={effectiveTerminalMaximized}
                onToggleMaximize={() => setTerminalMaximized((value) => !value)}
                onCloseLastTerminal={() => setTerminalMaximized(false)}
                onError={onExecutionError}
                onSelectionChange={handleSelectionChange}
                onAskAI={({ port, text }) =>
                  triggerAskAI(
                    {
                      source: "portConflict",
                      label:
                        port !== null
                          ? interpolate(messages.execution.port, { port })
                          : messages.execution.portConflict,
                      text,
                    },
                    messages.tutor.quickPrompts.portConflict,
                    "diagnoseError"
                  )
                }
              />
            </div>
          </>
        ) : (
          <WorkshopGateCard
            course={course}
            recentWorkspacePath={recentWorkspacePath}
            switching={switching}
            messages={messages}
            onChooseWorkspace={onChooseWorkspace}
            onResumeWorkspace={onResumeWorkspace}
            onRequestTrust={onRequestTrust}
            onRevokeTrust={onRevokeTrust}
            onReturnToDraft={onReturnToDraft}
          />
        ))}
      </section>

      {/* Splitter 2: Center <-> Right Pane */}
      <div
        className={`split-x split-x--right${dragAxis === "right" ? " is-drag" : ""}`}
        role="separator"
        aria-orientation="vertical"
        aria-label={tw.rightSplitterAriaLabel}
        aria-valuenow={horizontalLayout.displayRightWidthPx}
        aria-valuemin={horizontalLayout.rightBounds.minPx}
        aria-valuemax={horizontalLayout.rightBounds.maxPx}
        tabIndex={hideRightPane ? -1 : 0}
        title={tw.rightSplitterTitle}
        data-testid="right-splitter"
        hidden={hideRightPane}
        onMouseDown={handleRightSplitterMouseDown}
        onDoubleClick={handleRightSplitterDoubleClick}
        onKeyDown={handleRightSplitterKeyDown}
      />

      {/* Column 3: Right Pane (Instructions / AI Tutor dual tabs) */}
      <WorkshopRightPane
        messages={messages}
        tutorAvailable={tutorAvailable}
        tutorOpen={tutorOpen}
        tutorIndicator={tutorIndicator}
        tutorTabRef={tutorTriggerRef}
        onSelectInstructions={() => {
          handleSelectionChange(null);
          setPendingAskRequest(null);
          onCloseTutor?.({ restoreFocus: false });
        }}
        onSelectTutor={() => {
          handleSelectionChange(null);
          onOpenTutor?.();
        }}
        instructionsContent={instructionsContent}
        tutorContent={tutorContent}
        style={rightPaneStyle}
        hidden={hideRightPane}
      />
      <SelectionAskPill
        selection={visibleSelection}
        messages={messages}
        onAction={handleSelectionAction}
        onDismiss={() => handleSelectionChange(null)}
      />
      {verification.confirmation && <CommandConfirmationDialog detail={verification.confirmation.detail} messages={messages}
        onCancel={() => {
          recordLocalMetric({ kind: "cmdRiskModalCancelled", source: "verification" });
          verification.dismiss();
        }}
        onConfirm={()=>{ const pending=verification.confirmation!; void verification.run(pending.chapterId,pending.detail.token); }} />}
      {resetOpen && session && <WorkspaceDialog title={messages.verification.resetTitle} detail={messages.verification.resetDetail}
        cancel={messages.workspace.cancel} onCancel={()=>setResetOpen(false)}>
        <ArcButton className="btn btn--danger btn--sm execution-danger-button" type="button" onClick={()=>{setResetOpen(false); void verification.update({type:"resetProgress",payload:{workspaceId:session.workspace.id}});}}>{messages.verification.reset}</ArcButton>
      </WorkspaceDialog>}
      {workbench && pendingConfirmation && (
        <CommandConfirmationDialog detail={pendingConfirmation.detail} messages={messages}
          onCancel={() => {
            recordLocalMetric({ kind: "cmdRiskModalCancelled", source: "commandBlock" });
            workbench.dismissConfirmation();
          }}
          onConfirm={() => {
            const { request, detail } = pendingConfirmation;
            void workbench.run({ ...request, confirmation: detail.token }).catch(onExecutionError);
          }} />
      )}
      {workbench && cwdDialog?.workbench === workbench && (
        <CommandCwdDialog key={cwdDialog.command.id} command={cwdDialog.command} override={execution.cwd[cwdDialog.command.id]}
          messages={messages} locale={settings.locale} onCancel={() => setCwdDialog(null)}
          onSave={(value) => workbench.setCwd(cwdDialog.command.id, value)} />
      )}
    </section>
  );
}
