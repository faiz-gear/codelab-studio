import { ArcButton } from "./components/arc/ArcButton";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  closeActiveCourse,
  dispatchPreflight,
  expectResponse,
  fetchBootstrap,
  openCourse,
  reloadActiveCourse,
  updateSettings,
  type CoreClient,
} from "./core/client";
import {
  CoreCommandError,
  courseSourceKey,
  courseSourceLocation,
  EMPTY_LEARNING_ACTIVITY,
  type CourseDraft,
  type CourseLanguage,
  type DraftPreview,
  type LearningActivitySummary,
  type TrustSource,
  openRequestFromSource,
  type CourseSourceChangedEvent,
  type CourseSummary,
  type DomainError,
  type GlobalSettings,
  type LearningProgress,
  type LoadedCourse,
  type LocalPathPickKind,
  type OpenCourseRequest,
  type PreflightCommand,
  type PreflightReport,
  type RecentWorkspace,
  type TrustEntry,
  type TutorSessionSnapshot,
  type UpdateSettingsPatch,
  type WorkspaceSummary,
} from "./core/contracts";
import { DraftWorkbench, type DraftNavigation } from "./authoring/DraftWorkbench";
import { CourseWorkbench } from "./components/CourseWorkbench";
import { ImportCourseModal, type DraftOpenCommand, type ImportMode } from "./components/ImportCourseModal";
import { RuntimeSettingsDialog, type SettingsTab } from "./components/RuntimeSettingsDialog";
import {
  ToastStack,
  type ToastMessage,
  type ToastTone,
} from "./components/ToastStack";
import { CampHome } from "./components/camp/CampHome";
import { findMostRecentWorkspaceForCourse } from "./components/camp/campModel";
import { CommandPalette, type CommandPaletteMode } from "./components/studio/CommandPalette";
import {
  hasBlockingModalOverlay,
  hasFocusModeEscapeBlocker,
  isCodeEditorInput,
} from "./components/studio/overlayGuard";
import { ShortcutsModal } from "./components/studio/ShortcutsModal";
import { runSurfaceViewTransition } from "./components/studio/viewTransition";
import { WorkshopTopBar } from "./components/workshop/WorkshopTopBar";
import { WorkspaceDialog } from "./workspace/WorkspaceDialog";
import { domainError, WorkspaceEditorSession } from "./workspace/editorSession";
import { resolveResumeChapterId } from "./workspace/resumeChapter";
import { useWorkspaceNavigation } from "./workspace/useWorkspaceNavigation";
import { formatDomainError, getMessages, interpolate } from "./i18n";
import {
  applySettingsToDocument,
  applySurfaceToDocument,
  readCachedSettings,
  type AppSurface,
} from "./theme/applyTheme";

export interface AppProps {
  client: CoreClient;
}

function toCourseSummary(course: LoadedCourse): CourseSummary {
  return {
    courseId: course.courseId,
    title: course.title,
    description: course.description,
    language: course.language,
    source: course.source,
    totalChapters: course.chapters.length,
    totalExercises: course.totalExercises,
    isBuiltin: course.isBuiltin,
  };
}

interface CourseOpenOptions {
  exerciseIndex?: number;
  openChaptersPalette?: boolean;
}

function resolveExerciseChapterId(
  course: LoadedCourse,
  exerciseIndex: number
): string | undefined {
  const exercises = course.chapters.filter((ch) => ch.kind === "exercise");
  return (exercises[exerciseIndex] ?? course.chapters[exerciseIndex])?.chapterId;
}

export function App({ client }: AppProps) {
  const [settings, setSettings] = useState<GlobalSettings>(readCachedSettings);
  const [recents, setRecents] = useState<RecentWorkspace[]>([]);
  const [trustEntries, setTrustEntries] = useState<TrustEntry[]>([]);
  const [activity, setActivity] = useState<LearningActivitySummary>(EMPTY_LEARNING_ACTIVITY);
  const [builtinCourses, setBuiltinCourses] = useState<CourseSummary[]>([]);
  const [importedCourses, setImportedCourses] = useState<CourseSummary[]>([]);
  const [activeCourse, setActiveCourse] = useState<LoadedCourse | null>(null);
  const [workspace, setWorkspace] = useState<WorkspaceEditorSession | null>(null);
  const [resumePath, setResumePath] = useState<string | null>(null);
  const [trustPrompt, setTrustPrompt] = useState(false);
  const [trialTrustPrompt, setTrialTrustPrompt] = useState<{ draftId: number; source: TrustSource } | null>(null);
  const workspaceRef = useRef<WorkspaceEditorSession | null>(null);
  const pendingChapterSelectionRef = useRef<{ courseKey: string; chapterId: string } | null>(null);
  const [activeChapterId, setActiveChapterId] = useState<string>("");
  const [focusMode, setFocusMode] = useState(false);
  const [pendingReload, setPendingReload] =
    useState<CourseSourceChangedEvent | null>(null);
  const [reloadingCourse, setReloadingCourse] = useState(false);

  const [runtimeSettingsOpen, setRuntimeSettingsOpen] = useState(false);
  const [commandPaletteMode, setCommandPaletteMode] = useState<CommandPaletteMode | null>(null);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<SettingsTab>("runtime");
  const [settingsFocusLanguage, setSettingsFocusLanguage] = useState<CourseLanguage | undefined>();
  const [tutorOpen, setTutorOpen] = useState(false);
  const [tutorSnapshot, setTutorSnapshot] = useState<TutorSessionSnapshot | null>(null);
  const [preflight, setPreflight] = useState<PreflightReport | null>(null);
  const [preflightError, setPreflightError] = useState<DomainError | null>(null);
  const [importMode, setImportMode] = useState<ImportMode | null>(null);
  const [draft, setDraft] = useState<CourseDraft | null>(null);
  const [trial, setTrial] = useState(false);
  const [draftGuard, setDraftGuard] = useState<DraftNavigation | null>(null);
  const authoring = draft !== null && !trial;
  const activeSurface: AppSurface = activeCourse || authoring ? "workshop" : "camp";
  const activeSurfaceRef = useRef<AppSurface>(activeSurface);
  const [importSubmitting, setImportSubmitting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const tutorTriggerRef = useRef<HTMLButtonElement | null>(null);
  const runtimeSettingsTrigger = useRef<HTMLElement | null>(null);
  const importTriggerRef = useRef<HTMLElement | null>(null);
  const paletteTriggerRef = useRef<HTMLElement | null>(null);
  const shortcutsTriggerRef = useRef<HTMLElement | null>(null);
  const nextToastId = useRef(1);
  const localeRef = useRef(settings.locale);
  const activeCourseRef = useRef<LoadedCourse | null>(null);
  const recentsRef = useRef<RecentWorkspace[]>([]);
  const trialRef = useRef(false);
  const setTrialMode = useCallback((next: boolean) => {
    trialRef.current = next;
    setTrial(next);
  }, []);

  useEffect(() => {
    localeRef.current = settings.locale;
  }, [settings.locale]);

  useEffect(() => {
    activeSurfaceRef.current = activeSurface;
    applySurfaceToDocument(activeSurface, settings);
  }, [activeSurface, settings]);

  useEffect(() => {
    recentsRef.current = recents;
  }, [recents]);

  const handleDraftPreviewChange = useCallback(
    (draftId: number, preview: DraftPreview) => {
      setDraft((current) =>
        current?.id === draftId ? { ...current, preview } : current
      );
      setActiveChapterId((currentId) => {
        const chapters = preview.course?.chapters ?? [];
        if (chapters.length === 0) return "";
        if (currentId && chapters.some((ch) => ch.chapterId === currentId)) {
          return currentId;
        }
        return chapters[0].chapterId;
      });
    },
    []
  );

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback((text: string, tone: ToastTone = "info") => {
    const id = nextToastId.current++;
    setToasts((prev) => [...prev.slice(-1), { id, tone, text }]);
  }, []);

  const handleExecutionError = useCallback((error: unknown) => {
    const err = domainError(error);
    if (
      !activeCourseRef.current &&
      (err.code === "NO_ACTIVE_COURSE" || err.code === "NO_ACTIVE_WORKSPACE")
    ) {
      return;
    }
    pushToast(formatDomainError(err, localeRef.current), "err");
  }, [pushToast]);

  const applyLoadedCourse = useCallback(
    (loaded: LoadedCourse, addToLibrary = true, preferredChapterId?: string) => {
      const prevCourse = activeCourseRef.current;
      const isSameCourse = prevCourse && courseSourceKey(prevCourse.source) === courseSourceKey(loaded.source);

      if (!isSameCourse) {
        workspaceRef.current?.setTrusted(false);
        workspaceRef.current = null;
        setWorkspace(null);
        setTutorSnapshot(null);
        setTutorOpen(false);
        setResumePath(null);
      }
      activeCourseRef.current = loaded;
      setActiveCourse(loaded);
      setPendingReload(null);
      setActiveChapterId((currentId) => {
        if (preferredChapterId && loaded.chapters.some((ch) => ch.chapterId === preferredChapterId)) {
          return preferredChapterId;
        }
        if (
          isSameCourse &&
          currentId &&
          loaded.chapters.some((ch) => ch.chapterId === currentId)
        ) {
          return currentId;
        }
        return resolveResumeChapterId(loaded, null, null);
      });

      if (addToLibrary && !loaded.isBuiltin) {
        const summary = toCourseSummary(loaded);
        const key = courseSourceKey(summary.source);
        setImportedCourses((prev) => [
          summary,
          ...prev.filter((item) => courseSourceKey(item.source) !== key),
        ]);
      }
    },
    []
  );

  const acceptPreflight = useCallback((report: PreflightReport) => {
    // A streamed update can arrive ahead of the response to the command that started it.
    setPreflight((current) => !current || report.revision > current.revision ? report : current);
  }, []);

  const runPreflight = useCallback(async (command: PreflightCommand) => {
    setPreflightError(null);
    try {
      acceptPreflight(await dispatchPreflight(client, command));
    } catch (err) {
      setPreflightError(err instanceof CoreCommandError ? err.domainError : { code: "UNEXPECTED_ERROR" });
    }
  }, [acceptPreflight, client]);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | null = null;

    void (async () => {
      try {
        unsubscribe = await client.subscribe((event) => {
          if (!active) return;
          if (event.type === "settingsUpdated") {
            setSettings(event.payload);
            applySettingsToDocument(event.payload, {
              disableTransitions: true,
              surface: activeSurfaceRef.current,
            });
          } else if (event.type === "recentsUpdated") {
            setRecents(event.payload);
          } else if (event.type === "trustUpdated") {
            setTrustEntries(event.payload);
          } else if (event.type === "activityUpdated") {
            setActivity(event.payload);
          } else if (event.type === "builtinCoursesUpdated") {
            setBuiltinCourses(event.payload);
          } else if (event.type === "courseLoaded") {
            const current = activeCourseRef.current;
            if (
              current &&
              courseSourceKey(current.source) === courseSourceKey(event.payload.source)
            ) {
              const loaded = event.payload;
              activeCourseRef.current = loaded;
              setActiveCourse(loaded);
              setActiveChapterId((currentId) =>
                currentId && loaded.chapters.some((ch) => ch.chapterId === currentId)
                  ? currentId
                  : resolveResumeChapterId(loaded, null, null)
              );
              if (trialRef.current) {
                setDraft((currentDraft) =>
                  currentDraft
                    ? {
                        ...currentDraft,
                        preview: { course: { ...loaded, trusted: false }, diagnostics: [] },
                      }
                    : currentDraft
                );
              }
              if (!loaded.isBuiltin) {
                const summary = toCourseSummary(loaded);
                const key = courseSourceKey(summary.source);
                setImportedCourses((prev) =>
                  prev.map((item) =>
                    courseSourceKey(item.source) === key ? summary : item
                  )
                );
              }
            }
          } else if (event.type === "preflightUpdated") {
            acceptPreflight(event.payload);
          } else if (event.type === "workspaceFilesChanged") {
            const editor = workspaceRef.current;
            if (editor?.workspace.id === event.payload.workspaceId) {
              void editor.refresh(event.payload.paths);
            }
          } else if (event.type === "languageStatusChanged" || event.type === "languageDiagnostics") {
            workspaceRef.current?.language.handle(event);
          } else if (event.type === "tutorSessionUpdated") {
            if (workspaceRef.current?.workspace.id === event.payload.workspaceId) {
              setTutorSnapshot(event.payload);
            }
          } else if (event.type === "courseTrustChanged") {
            const course = activeCourseRef.current;
            if (course && courseSourceKey(course.source) === courseSourceKey(event.payload.source)) {
              const updated = { ...course, trusted: event.payload.trusted };
              activeCourseRef.current = updated;
              setActiveCourse(updated);
              workspaceRef.current?.setTrusted(updated.trusted);
            }
          } else if (event.type === "courseSourceChanged") {
            if (activeCourseRef.current?.courseId === event.payload.courseId) {
              setPendingReload(event.payload);
            }
          }
        });

        if (!active) {
          unsubscribe();
          return;
        }
        void runPreflight({ type: "refreshPreflight" });
        const bootstrap = await fetchBootstrap(client);
        if (!active) return;
        setSettings(bootstrap.settings);
        setRecents(bootstrap.recents);
        setTrustEntries(bootstrap.trustEntries);
        setActivity(bootstrap.activity);
        setBuiltinCourses(bootstrap.builtinCourses);
        applySettingsToDocument(bootstrap.settings, {
          disableTransitions: true,
          surface: activeSurfaceRef.current,
        });

        for (const notice of bootstrap.recoveryNotices) {
          pushToast(
            formatDomainError(
              { code: notice.errorCode, details: { store: notice.store } },
              bootstrap.settings.locale
            ),
            "warn"
          );
        }
      } catch (err) {
        if (!active) return;
        if (err instanceof CoreCommandError) {
          pushToast(formatDomainError(err.domainError, localeRef.current), "err");
        }
      }
    })();

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [acceptPreflight, client, pushToast, runPreflight]);

  // Global shortcuts: ⌘/Ctrl + K Quick Find everywhere; ⌘/Ctrl + B Focus Mode & Escape restore in Workshop
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing || event.defaultPrevented || event.altKey) return;
      const key = event.key.toLowerCase();

      if (key === "escape" && focusMode && (activeCourse || authoring)) {
        if (
          importMode ||
          runtimeSettingsOpen ||
          commandPaletteMode ||
          shortcutsOpen ||
          trustPrompt ||
          trialTrustPrompt ||
          hasFocusModeEscapeBlocker()
        ) {
          return;
        }
        const activeEl = document.activeElement;
        if (
          !isCodeEditorInput(activeEl) &&
          (activeEl instanceof HTMLInputElement ||
            activeEl instanceof HTMLTextAreaElement ||
            (activeEl instanceof HTMLElement && activeEl.isContentEditable))
        ) {
          return;
        }
        event.preventDefault();
        setFocusMode(false);
        return;
      }

      if (!(event.metaKey || event.ctrlKey)) return;

      if (key === "k") {
        if (
          importMode ||
          runtimeSettingsOpen ||
          shortcutsOpen ||
          (!commandPaletteMode && hasBlockingModalOverlay()) ||
          document.querySelector("dialog[open], .modal-scrim") !== null
        ) {
          return;
        }
        event.preventDefault();
        if (commandPaletteMode) {
          setCommandPaletteMode(null);
          const trigger = paletteTriggerRef.current;
          if (trigger?.isConnected) {
            queueMicrotask(() => trigger.focus());
          }
        } else {
          paletteTriggerRef.current =
            document.activeElement instanceof HTMLElement ? document.activeElement : null;
          setCommandPaletteMode("all");
        }
        return;
      }

      if (key === "b" && (activeCourse || authoring)) {
        if (
          importMode ||
          runtimeSettingsOpen ||
          commandPaletteMode ||
          shortcutsOpen ||
          hasBlockingModalOverlay()
        ) {
          return;
        }
        event.preventDefault();
        setFocusMode((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    activeCourse,
    authoring,
    focusMode,
    importMode,
    runtimeSettingsOpen,
    commandPaletteMode,
    shortcutsOpen,
    trustPrompt,
    trialTrustPrompt,
  ]);

  const messages = getMessages(settings.locale);
  const runtimePanel = {
    report: preflight,
    error: preflightError,
    messages,
    locale: settings.locale,
    onCommand: (command: PreflightCommand) => void runPreflight(command),
    focusLanguage: settingsFocusLanguage,
  };

  function openQuickFind(mode: CommandPaletteMode = "all", trigger?: HTMLElement | null) {
    paletteTriggerRef.current =
      trigger ??
      (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    setCommandPaletteMode(mode);
  }

  const closeQuickFind = useCallback(() => {
    setCommandPaletteMode(null);
    const trigger = paletteTriggerRef.current;
    if (trigger?.isConnected) {
      queueMicrotask(() => trigger.focus());
    }
  }, []);

  function openShortcutsModal(trigger?: HTMLElement | null) {
    shortcutsTriggerRef.current =
      trigger ??
      (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    setShortcutsOpen(true);
  }

  const closeShortcutsModal = useCallback(() => {
    setShortcutsOpen(false);
    const trigger = shortcutsTriggerRef.current;
    if (trigger?.isConnected) {
      queueMicrotask(() => trigger.focus());
    }
  }, []);

  function openSettingsDialog(trigger: HTMLElement, tab: SettingsTab = "runtime", language?: CourseLanguage) {
    runtimeSettingsTrigger.current = trigger;
    setSettingsInitialTab(tab);
    setSettingsFocusLanguage(language);
    setRuntimeSettingsOpen(true);
  }

  function closeRuntimeSettings() {
    setRuntimeSettingsOpen(false);
    setSettingsFocusLanguage(undefined);
    queueMicrotask(() => runtimeSettingsTrigger.current?.focus());
  }

  const handleCloseTutor = useCallback(
    (options?: { restoreFocus?: boolean }) => {
      setTutorOpen(false);
      if (options?.restoreFocus !== false) {
        queueMicrotask(() => {
          tutorTriggerRef.current?.focus();
        });
      }
    },
    []
  );

  const handleUpdateSettings = useCallback(
    async (patch: UpdateSettingsPatch) => {
      try {
        const updated = await updateSettings(client, patch);
        setSettings(updated);
        applySettingsToDocument(updated, {
          disableTransitions: true,
          surface: activeSurfaceRef.current,
        });
      } catch (err) {
        if (err instanceof CoreCommandError) {
          pushToast(formatDomainError(err.domainError, localeRef.current), "err");
        }
      }
    },
    [client, pushToast]
  );

  const handleRevokeTrustEntry = useCallback(
    async (source: TrustSource) => {
      try {
        const response = await client.dispatch({
          type: "revokeTrust",
          payload: source,
        });
        setTrustEntries(expectResponse(response, "trustEntries").payload);
        pushToast(messages.settings.privacy.trustRevokedToast, "ok");
      } catch (error) {
        pushToast(formatDomainError(domainError(error), localeRef.current), "err");
      }
    },
    [client, messages.settings.privacy.trustRevokedToast, pushToast]
  );

  const handleClearTutorHistory = useCallback(
    async (workspaceId: number) => {
      try {
        const response = await client.dispatch({
          type: "clearTutorSession",
          payload: { workspaceId },
        });
        setTutorSnapshot(expectResponse(response, "tutorSession").payload);
        pushToast(messages.settings.privacy.clearTutorToast, "ok");
      } catch (error) {
        pushToast(formatDomainError(domainError(error), localeRef.current), "err");
      }
    },
    [client, messages.settings.privacy.clearTutorToast, pushToast]
  );

  const handleResetWorkspaceProgress = useCallback(
    async (workspaceId: number) => {
      try {
        const response = await client.dispatch({
          type: "resetProgress",
          payload: { workspaceId },
        });
        expectResponse(response, "progress");
        pushToast(messages.settings.privacy.resetProgressToast, "ok");
      } catch (error) {
        pushToast(formatDomainError(domainError(error), localeRef.current), "err");
      }
    },
    [client, messages.settings.privacy.resetProgressToast, pushToast]
  );

  const handleClearLearningActivity = useCallback(async () => {
    try {
      const response = await client.dispatch({ type: "clearLearningActivity" });
      const updated = expectResponse(response, "activityUpdated").payload;
      setActivity(updated);
      pushToast(messages.settings.privacy.clearActivityToast, "ok");
    } catch (error) {
      pushToast(formatDomainError(domainError(error), localeRef.current), "err");
    }
  }, [client, messages.settings.privacy.clearActivityToast, pushToast]);

  const navigation = useWorkspaceNavigation(workspace ?? (authoring ? draftGuard : null), (error) => {
    pushToast(formatDomainError(domainError(error), localeRef.current), "err");
  });

  function applyBoundWorkspace(bound: WorkspaceSummary | null) {
    const editor = bound ? new WorkspaceEditorSession(client, bound) : null;
    workspaceRef.current?.setTrusted(false);
    workspaceRef.current = editor;
    setWorkspace(editor);
    setTutorSnapshot(null);
    for (const notice of bound?.recoveryNotices ?? []) {
      pushToast(formatDomainError({ code: notice.errorCode, details: { store: notice.store } }, settings.locale), "warn");
    }
  }

  function handleOpenCourseRequest(
    request: OpenCourseRequest,
    fromImportModal = false,
    options?: CourseOpenOptions
  ) {
    return navigation.navigate(async () => {
      if (fromImportModal) {
        setImportSubmitting(true);
        setImportError(null);
      }
      try {
        const loaded = await openCourse(client, request);
        const preferredChapterId =
          options?.exerciseIndex !== undefined
            ? resolveExerciseChapterId(loaded, options.exerciseIndex)
            : undefined;
        pendingChapterSelectionRef.current = preferredChapterId
          ? { courseKey: courseSourceKey(loaded.source), chapterId: preferredChapterId }
          : null;
        const surfaceChanged = activeSurfaceRef.current !== "workshop";
        runSurfaceViewTransition(surfaceChanged, () => {
          applyLoadedCourse(loaded, true, preferredChapterId);
          if (trial) applyBoundWorkspace(null);
          setDraft(null);
          setTrialMode(false);
          setFocusMode(false);
          if (fromImportModal) setImportMode(null);
          if (options?.openChaptersPalette) {
            setCommandPaletteMode("chapters");
          }
        });
      } catch (error) {
        if (!fromImportModal) throw error;
        setImportError(formatDomainError(domainError(error), localeRef.current));
      } finally {
        if (fromImportModal) setImportSubmitting(false);
      }
    }, Boolean(draft) || !activeCourse || courseSourceKey(activeCourse.source) !== courseSourceKey(request));
  }

  function handleSelectCourseSummary(summary: CourseSummary, options?: CourseOpenOptions) {
    const matchedRecent = findMostRecentWorkspaceForCourse(summary, recentsRef.current);
    if (matchedRecent) {
      handleOpenRecentWorkspace(matchedRecent.workspacePath, options);
      return;
    }
    void handleOpenCourseRequest(openRequestFromSource(summary.source), false, options);
  }

  async function fetchWorkspaceProgress(workspaceId: number): Promise<LearningProgress | null> {
    try {
      const response = await client.dispatch({
        type: "getProgress",
        payload: { workspaceId },
      });
      return expectResponse(response, "progress").payload;
    } catch {
      return null;
    }
  }

  const handleSelectChapter = useCallback(
    (chapterId: string) => {
      setActiveChapterId(chapterId);
      if (workspaceRef.current && !trialRef.current && chapterId) {
        pendingChapterSelectionRef.current = null;
        void client
          .dispatch({ type: "setWorkspaceChapter", payload: { chapterId } })
          .catch(() => {});
      } else if (!workspaceRef.current && activeCourseRef.current && chapterId) {
        pendingChapterSelectionRef.current = {
          courseKey: courseSourceKey(activeCourseRef.current.source),
          chapterId,
        };
      }
    },
    [client]
  );

  async function bindWorkspace(path: string) {
    const response = await client.dispatch({ type: "bindWorkspace", payload: { path } });
    const bound = expectResponse(response, "workspaceBound").payload;
    const progress = await fetchWorkspaceProgress(bound.id);
    applyBoundWorkspace(bound);
    setResumePath(null);
    const course = activeCourseRef.current;
    const pendingSelection = pendingChapterSelectionRef.current;
    pendingChapterSelectionRef.current = null;
    if (course) {
      const lastChapterId =
        bound.lastChapterId ??
        recentsRef.current.find((item) => item.workspacePath === bound.root)?.lastChapterId ??
        null;
      const preservedChapterId =
        !lastChapterId &&
        pendingSelection &&
        pendingSelection.courseKey === courseSourceKey(course.source) &&
        course.chapters.some((ch) => ch.chapterId === pendingSelection.chapterId)
          ? pendingSelection.chapterId
          : null;
      if (preservedChapterId) {
        setActiveChapterId(preservedChapterId);
        void client
          .dispatch({ type: "setWorkspaceChapter", payload: { chapterId: preservedChapterId } })
          .catch(() => {});
      } else {
        setActiveChapterId(resolveResumeChapterId(course, lastChapterId, progress));
      }
    }
  }

  async function chooseWorkspace() {
    try {
      const course = activeCourseRef.current;
      const path = await client.pickLocalPath?.("workspaceDir");
      if (path && course === activeCourseRef.current && path !== workspaceRef.current?.workspace.root) {
        await navigation.navigate(() => bindWorkspace(path));
      }
    } catch (error) {
      pushToast(formatDomainError(domainError(error), localeRef.current), "err");
    }
  }

  function handleOpenRecentWorkspace(path: string, options?: CourseOpenOptions) {
    void navigation.navigate(async () => {
      const response = await client.dispatch({ type: "openRecentWorkspace", payload: { path } });
      const opened = expectResponse(response, "recentWorkspaceOpened").payload;
      const progress = opened.workspace
        ? await fetchWorkspaceProgress(opened.workspace.id)
        : null;
      const lastChapterId =
        opened.workspace?.lastChapterId ??
        recentsRef.current.find((item) => item.workspacePath === path)?.lastChapterId ??
        null;
      const explicitChapterId =
        options?.exerciseIndex !== undefined
          ? resolveExerciseChapterId(opened.course, options.exerciseIndex)
          : undefined;
      pendingChapterSelectionRef.current =
        explicitChapterId && !opened.workspace
          ? { courseKey: courseSourceKey(opened.course.source), chapterId: explicitChapterId }
          : null;
      const targetChapterId =
        explicitChapterId ??
        (opened.workspace
          ? resolveResumeChapterId(opened.course, lastChapterId, progress)
          : undefined);
      const surfaceChanged = activeSurfaceRef.current !== "workshop";
      runSurfaceViewTransition(surfaceChanged, () => {
        applyLoadedCourse(opened.course, true, targetChapterId);
        applyBoundWorkspace(opened.workspace);
        setDraft(null);
        setTrialMode(false);
        setResumePath(opened.workspace ? null : path);
        setFocusMode(false);
        if (options?.openChaptersPalette) {
          setCommandPaletteMode("chapters");
        }
      });
      if (explicitChapterId && opened.workspace) {
        void client
          .dispatch({ type: "setWorkspaceChapter", payload: { chapterId: explicitChapterId } })
          .catch(() => {});
      }
    });
  }

  function setCourseTrust(trust: boolean) {
    const course = activeCourseRef.current;
    if (!course || course.source.kind === "builtin") return;
    const source: TrustSource = {
      sourceKind: course.source.kind === "gitPack" ? "gitRepo" : "localPath",
      source: courseSourceLocation(course.source),
    };
    void navigation.navigate(async () => {
      try {
        const response = await client.dispatch({ type: trust ? "grantTrust" : "revokeTrust", payload: source });
        expectResponse(response, trust ? "trustState" : "trustEntries");
      } finally {
        setTrustPrompt(false);
      }
    }, false);
  }

  function handleGoHome() {
    if (!activeCourseRef.current && !draft) {
      window.scrollTo({ top: 0 });
      return;
    }
    void navigation.navigate(async () => {
      const previousCourse = activeCourseRef.current;
      activeCourseRef.current = null;
      try {
        await closeActiveCourse(client);
      } catch (error) {
        activeCourseRef.current = previousCourse;
        throw error;
      }
      const surfaceChanged = activeSurfaceRef.current !== "camp";
      runSurfaceViewTransition(surfaceChanged, () => {
        pendingChapterSelectionRef.current = null;
        applyBoundWorkspace(null);
        setActiveCourse(null);
        setTrialMode(false);
        setDraft(null);
        setResumePath(null);
        setActiveChapterId("");
        setPendingReload(null);
        setFocusMode(false);
        setTutorOpen(false);
        setTutorSnapshot(null);
        setCommandPaletteMode(null);
      });
    });
  }

  function handleReloadCourse() {
    return navigation.navigate(async () => {
      setReloadingCourse(true);
      try {
        const reloaded = activeCourseRef.current?.source.kind === "gitPack"
          ? expectResponse(await client.dispatch({ type: "refreshGitCourse" }), "loadedCourse").payload
          : await reloadActiveCourse(client);
        const activeWorkspace = workspaceRef.current;
        let preferredChapterId: string | undefined;
        if (
          activeWorkspace &&
          !reloaded.chapters.some((ch) => ch.chapterId === activeChapterId)
        ) {
          const progress = await fetchWorkspaceProgress(activeWorkspace.workspace.id);
          preferredChapterId = resolveResumeChapterId(reloaded, null, progress);
        }
        applyLoadedCourse(reloaded, true, preferredChapterId);
        pushToast(interpolate(messages.workbench.reloadedToast, { title: reloaded.title }), "ok");
      } finally {
        setReloadingCourse(false);
      }
    }, false);
  }

  function handleOpenDraft(command: DraftOpenCommand) {
    return navigation.navigate(async () => {
      setImportSubmitting(true);
      setImportError(null);
      try {
        const response = await client.dispatch(command);
        const loadedDraft = expectResponse(response, "courseDraft").payload;
        const surfaceChanged = activeSurfaceRef.current !== "workshop";
        runSurfaceViewTransition(surfaceChanged, () => {
          setDraft(loadedDraft);
          setTrialMode(false);
          activeCourseRef.current = null;
          setActiveCourse(null);
          applyBoundWorkspace(null);
          setActiveChapterId(loadedDraft.preview.course?.chapters[0]?.chapterId ?? "");
          setFocusMode(false);
          setPendingReload(null);
          setImportMode(null);
        });
      } catch (error) {
        setImportError(formatDomainError(domainError(error), localeRef.current));
      } finally {
        setImportSubmitting(false);
      }
    });
  }

  async function startTrial(id: number) {
    const response = await client.dispatch({ type: "startTrialWorkspace", payload: { draftId: id } });
    if (response.type === "trialTrustRequired") {
      setTrialTrustPrompt({ draftId: id, source: response.payload });
      return;
    }
    const opened = expectResponse(response, "trialWorkspaceOpened").payload;
    applyLoadedCourse(opened.course, false);
    applyBoundWorkspace(opened.workspace);
    setTrialMode(true);
    setFocusMode(false);
    setDraft((current) => current?.id === id ? {
      ...current, preview: { course: { ...opened.course, trusted: false }, diagnostics: [] },
    } : current);
  }

  function grantTrialTrust() {
    if (!trialTrustPrompt) return;
    const { draftId, source } = trialTrustPrompt;
    void navigation.navigate(async () => {
      const result = await client.dispatch({ type: "grantTrust", payload: source });
      expectResponse(result, "trustState");
      setTrialTrustPrompt(null);
      await startTrial(draftId);
    }, false);
  }

  function handleReturnToDraft() {
    return navigation.navigate(async () => {
      const trialCourse = activeCourseRef.current;
      activeCourseRef.current = null;
      try {
        await closeActiveCourse(client);
      } catch (error) {
        activeCourseRef.current = trialCourse;
        throw error;
      }
      if (trialCourse) {
        setDraft((current) =>
          current
            ? {
                ...current,
                preview: { course: { ...trialCourse, trusted: false }, diagnostics: [] },
              }
            : current
        );
      }
      setActiveCourse(null);
      applyBoundWorkspace(null);
      setTrialMode(false);
      setFocusMode(false);
    });
  }

  function showImport(mode: ImportMode, trigger?: HTMLElement | null) {
    importTriggerRef.current =
      trigger ??
      (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    setImportError(null);
    setImportMode(mode);
  }

  function closeImportModal() {
    setImportMode(null);
    setImportError(null);
    const trigger = importTriggerRef.current;
    if (trigger?.isConnected) {
      queueMicrotask(() => trigger.focus());
    }
  }

  const handleCopyCommand = useCallback(
    async (commandText: string) => {
      try {
        if (!navigator.clipboard?.writeText) {
          throw new Error("clipboard unavailable");
        }
        await navigator.clipboard.writeText(commandText);
        pushToast(messages.workbench.copiedCommandToast, "ok");
      } catch {
        pushToast(messages.workbench.copyFailedToast, "warn");
      }
    },
    [
      messages.workbench.copiedCommandToast,
      messages.workbench.copyFailedToast,
      pushToast,
    ]
  );

  const handleBrowsePath = useCallback(
    async (kind: LocalPathPickKind): Promise<string | null> => {
      if (!client.pickLocalPath) {
        return null;
      }
      return client.pickLocalPath(kind);
    },
    [client]
  );

  const workshopCourse = authoring ? draft.preview.course : activeCourse;

  return (
    <div className="app-shell">
      <a href="#mainView" className="skip-link">
        {messages.skipToMain}
      </a>

      {(activeCourse || authoring) && (
        <WorkshopTopBar
          messages={messages}
          workbenchTheme={settings.workbenchTheme}
          focusMode={focusMode}
          chapters={workshopCourse?.chapters ?? []}
          activeChapterId={activeChapterId}
          totalExercises={workshopCourse?.totalExercises ?? 0}
          courseLanguage={workshopCourse?.language ?? null}
          runtimePanel={runtimePanel}
          onGoHome={handleGoHome}
          onOpenQuickFind={(trigger) => openQuickFind("all", trigger)}
          onOpenChapterPicker={(trigger) => openQuickFind("chapters", trigger)}
          onSelectChapter={handleSelectChapter}
          onToggleFocusMode={() => setFocusMode((prev) => !prev)}
          onToggleWorkshopTheme={(workbenchTheme) =>
            void handleUpdateSettings({ workbenchTheme })
          }
          onOpenRuntimeSettings={(trigger) => openSettingsDialog(trigger, "runtime")}
          onOpenSettings={(trigger) => openSettingsDialog(trigger, "runtime")}
        />
      )}

      <main
        className={
          activeSurface === "camp"
            ? "view-host view-host--camp"
            : "view-host view-host--workshop"
        }
        id="mainView"
      >
        {authoring ? (
          <DraftWorkbench key={draft.id} draft={draft} client={client} settings={settings}
            messages={messages} switching={navigation.switching} focusMode={focusMode}
            activeChapterId={activeChapterId}
            onSelectChapter={setActiveChapterId}
            onToggleFocusMode={() => setFocusMode((prev) => !prev)} onGuard={setDraftGuard}
            onPreviewChange={handleDraftPreviewChange}
            onOpenCourseSwitcher={(trigger) => openQuickFind("courses", trigger)}
            onTrial={() => navigation.navigate(() => startTrial(draft.id), false)} onCopyCommand={(text) => void handleCopyCommand(text)} />
        ) : activeCourse ? (
          <CourseWorkbench
            client={client}
            onExecutionError={handleExecutionError}
            course={activeCourse}
            session={workspace}
            settings={settings}
            switching={navigation.switching}
            recentWorkspacePath={resumePath}
            onChooseWorkspace={() => void chooseWorkspace()}
            onResumeWorkspace={() => {
              if (resumePath) void navigation.navigate(() => bindWorkspace(resumePath));
            }}
            onRequestTrust={() => setTrustPrompt(true)}
            onRevokeTrust={!trial || draft?.requiresRegistryTrust ? () => setCourseTrust(false) : undefined}
            onReturnToDraft={trial ? () => void handleReturnToDraft() : undefined}
            activeChapterId={activeChapterId}
            focusMode={focusMode}
            pendingReload={pendingReload}
            reloading={reloadingCourse}
            messages={messages}
            onSelectChapter={handleSelectChapter}
            onToggleFocusMode={() => setFocusMode((prev) => !prev)}
            onReloadCourse={() => void handleReloadCourse()}
            onDismissReload={() => setPendingReload(null)}
            onCopyCommand={(text) => void handleCopyCommand(text)}
            tutorOpen={tutorOpen}
            tutorSnapshot={tutorSnapshot}
            onTutorSnapshotChange={setTutorSnapshot}
            onUpdateSettings={(patch) => void handleUpdateSettings(patch)}
            onOpenRuntimeSettings={(trigger, language) => openSettingsDialog(trigger, "runtime", language)}
            onOpenTutorSettings={(trigger) => openSettingsDialog(trigger, "tutor")}
            onOpenTutor={() => setTutorOpen(true)}
            onCloseTutor={handleCloseTutor}
            tutorTriggerRef={tutorTriggerRef}
            onOpenCourseSwitcher={(trigger) => openQuickFind("courses", trigger)}
            onGoHome={handleGoHome}
          />
        ) : (
          <CampHome
            messages={messages}
            settings={settings}
            builtinCourses={builtinCourses}
            importedCourses={importedCourses}
            recents={recents}
            activity={activity}
            runtimePanel={runtimePanel}
            onSelectCourse={handleSelectCourseSummary}
            onOpenRecentWorkspace={handleOpenRecentWorkspace}
            onOpenQuickFind={(trigger) => openQuickFind("all", trigger)}
            onOpenImportModal={(trigger) => showImport("localMarkdown", trigger)}
            onOpenAuthorModal={(trigger) => showImport("author", trigger)}
            onOpenShortcuts={(trigger) => openShortcutsModal(trigger)}
            onToggleHomeTheme={(homeTheme) => void handleUpdateSettings({ homeTheme })}
            onOpenSettings={(trigger) => openSettingsDialog(trigger, "runtime")}
          />
        )}
      </main>

      {commandPaletteMode && (
        <CommandPalette
          mode={commandPaletteMode}
          messages={messages}
          activeCourse={authoring ? draft.preview.course : activeCourse}
          activeChapterId={activeChapterId}
          workspace={workspace}
          builtinCourses={builtinCourses}
          importedCourses={importedCourses}
          recents={recents}
          onSelectChapter={handleSelectChapter}
          onOpenWorkspaceFile={(filePath) => {
            void workspace?.open(filePath);
          }}
          onOpenCourse={(course) => handleSelectCourseSummary(course)}
          onOpenRecentWorkspace={(workspacePath) => handleOpenRecentWorkspace(workspacePath)}
          onClose={closeQuickFind}
        />
      )}

      {shortcutsOpen && (
        <ShortcutsModal messages={messages} onClose={closeShortcutsModal} />
      )}

      {importMode && <ImportCourseModal
        initialMode={importMode}
        messages={messages}
        errorText={importError}
        submitting={importSubmitting}
        onClose={closeImportModal}
        onBrowsePath={handleBrowsePath}
        onSubmit={(request) => handleOpenCourseRequest(request, true)}
        onOpenDraft={handleOpenDraft}
        onClearError={() => setImportError(null)}
      />}

      {navigation.pending && (
        <WorkspaceDialog title={messages.workspace.switchTitle} cancel={messages.workspace.cancel}
          busy={navigation.switching} onCancel={navigation.cancel}>
          <ArcButton type="button" className="btn btn--secondary btn--sm" disabled={navigation.switching}
            onClick={() => navigation.decide(false)}>{messages.workspace.discard}</ArcButton>
          <ArcButton type="button" className="btn btn--primary btn--sm" disabled={navigation.switching || (!authoring && !activeCourse?.trusted)}
            onClick={() => navigation.decide(true)}>{messages.workspace.saveAndSwitch}</ArcButton>
        </WorkspaceDialog>
      )}

      {((trustPrompt && activeCourse) || trialTrustPrompt) && (
        <WorkspaceDialog
          title={activeCourse?.source.kind === "gitPack" ? messages.coursePack.gitTrustTitle : messages.workspace.trustTitle}
          detail={<>{messages.workspace.trustDetail}<span className="mono workspace-dialog-path">{trialTrustPrompt?.source.source ?? (activeCourse && courseSourceLocation(activeCourse.source))}</span></>}
          cancel={messages.workspace.cancel}
          busy={navigation.switching}
          onCancel={() => { setTrustPrompt(false); setTrialTrustPrompt(null); }}
        >
          <ArcButton type="button" className="btn btn--primary btn--sm" disabled={navigation.switching}
            onClick={() => trialTrustPrompt ? grantTrialTrust() : setCourseTrust(true)}>{messages.workspace.trust}</ArcButton>
        </WorkspaceDialog>
      )}

      {runtimeSettingsOpen && (
        <RuntimeSettingsDialog
          {...runtimePanel}
          client={client}
          settings={settings}
          initialTab={settingsInitialTab}
          trustEntries={trustEntries}
          activity={activity}
          activeWorkspace={workspace?.workspace ?? null}
          activeCourseTrusted={Boolean(activeCourse?.trusted)}
          onUpdateSettings={handleUpdateSettings}
          onSavedTutorConfig={() => pushToast(messages.tutor.savedConfigToast, "ok")}
          onRevokeTrustEntry={handleRevokeTrustEntry}
          onClearLearningActivity={handleClearLearningActivity}
          onClearTutorHistory={handleClearTutorHistory}
          onResetWorkspaceProgress={handleResetWorkspaceProgress}
          onClose={closeRuntimeSettings}
        />
      )}

      <ToastStack
        toasts={toasts}
        dismissLabel={messages.dismissToast}
        onDismiss={dismissToast}
      />
    </div>
  );
}
