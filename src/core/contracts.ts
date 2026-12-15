export type ThemeMode = "light" | "dark";

export type AccentPreset =
  | "neutral"
  | "violet"
  | "blue"
  | "green"
  | "amber"
  | "orange"
  | "coral"
  | "rose";

export const ACCENT_PRESETS: readonly AccentPreset[] = [
  "neutral",
  "violet",
  "blue",
  "green",
  "amber",
  "orange",
  "coral",
  "rose",
] as const;

export type Locale = "zh-CN" | "en-US";

export type CourseLanguage = "Go" | "JS/TS" | "Python" | "Java";

export const COURSE_LANGUAGES: readonly CourseLanguage[] = [
  "Go",
  "JS/TS",
  "Python",
  "Java",
] as const;

export const CODE_FONT_SIZE_PRESETS = [12.5, 13.5, 15] as const;

export const ERROR_CODES = [
  "INVALID_CODE_FONT_SIZE",
  "INVALID_WORKSPACE_PATH",
  "INVALID_COURSE_METADATA",
  "INVALID_PROGRESS_COUNT",
  "INVALID_TRUST_SOURCE",
  "COURSE_NOT_FOUND",
  "COURSE_PATH_INVALID",
  "COURSE_MARKDOWN_TOO_LARGE",
  "COURSE_MARKDOWN_INVALID",
  "COURSE_MANIFEST_INVALID",
  "COURSE_CHECKS_INVALID",
  "TEST_SUITE_ADAPTER_UNAVAILABLE",
  "JAVA_TOOLCHAIN_UNAVAILABLE",
  "JAVA_JUNIT_LAUNCHER_UNAVAILABLE",
  "JAVA_SOURCES_NOT_FOUND",
  "GIT_COURSE_FETCH_FAILED",
  "GIT_COURSE_CACHE_FAILED",
  "NO_ACTIVE_GIT_COURSE",
  "NO_ACTIVE_DRAFT",
  "INVALID_DRAFT_PATH",
  "DRAFT_DIRECTORY_NOT_EMPTY",
  "DRAFT_WRITE_FAILED",
  "TRIAL_WORKSPACE_FAILED",
  "NO_ACTIVE_COURSE",
  "COURSE_UNTRUSTED",
  "NO_ACTIVE_WORKSPACE",
  "WORKSPACE_PATH_OUTSIDE_ROOT",
  "WORKSPACE_BOUND_TO_ANOTHER_COURSE",
  "WORKSPACE_FILE_NOT_FOUND",
  "WORKSPACE_FILE_EXISTS",
  "WORKSPACE_FILE_READ_FAILED",
  "WORKSPACE_FILE_WRITE_FAILED",
  "WORKSPACE_FILE_NOT_TEXT",
  "WORKSPACE_WATCH_FAILED",
  "WORKSPACE_STARTER_FAILED",
  "EXTERNAL_IDE_OPEN_FAILED",
  "STORAGE_READ_FAILED",
  "STORAGE_WRITE_FAILED",
  "STORAGE_CORRUPTED",
  "RUNTIME_TASK_START_FAILED",
  "RUNTIME_PLATFORM_UNSUPPORTED",
  "RUNTIME_DOWNLOAD_FAILED",
  "RUNTIME_INTEGRITY_FAILED",
  "RUNTIME_INSTALL_FAILED",
  "EXECUTION_FAILED",
  "VERIFICATION_BUSY",
  "CHECK_NOT_FOUND",
  "EXERCISE_COMPLETION_BLOCKED",
  "DAEMON_PORT_CONFLICT",
  "DAEMON_NOT_READY",
  "COMMAND_BLOCK_NOT_FOUND",
  "COMMAND_CWD_INVALID",
  "COMMAND_SHELL_UNAVAILABLE",
  "TERMINAL_NOT_FOUND",
  "ACP_COMMAND_INVALID",
  "ACP_ADAPTER_NOT_FOUND",
  "ACP_AGENT_START_FAILED",
  "ACP_AUTH_REQUIRED",
  "ACP_HANDSHAKE_FAILED",
  "ACP_PROTOCOL_ERROR",
  "ACP_PROCESS_EXITED",
  "TUTOR_PROMPT_EMPTY",
  "TUTOR_BUSY",
  "TUTOR_PERMISSION_NOT_FOUND",
  "SHUTDOWN_FAILED",
  "IPC_UNAVAILABLE",
  "UNEXPECTED_ERROR",
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

const KNOWN_ERROR_CODES = new Set<string>(ERROR_CODES);

export interface DomainError {
  code: ErrorCode;
  details?: Record<string, string>;
}

export type AcpAgentPreset =
  | "claudeCode"
  | "geminiCli"
  | "codexCli"
  | "openCode"
  | "custom";

export const ACP_AGENT_PRESETS: readonly {
  id: AcpAgentPreset;
  label: string;
  defaultCommand: string;
}[] = [
  { id: "claudeCode", label: "Claude Code", defaultCommand: "claude-agent-acp" },
  { id: "geminiCli", label: "Gemini CLI", defaultCommand: "gemini --acp" },
  { id: "codexCli", label: "Codex CLI", defaultCommand: "codex-acp" },
  { id: "openCode", label: "OpenCode", defaultCommand: "opencode acp" },
  { id: "custom", label: "Custom", defaultCommand: "" },
] as const;

export type PermissionPolicy = "guided_readonly" | "strict_ask_all";
export type TeachingStyle = "socratic" | "direct";

export interface TutorSettings {
  preset: AcpAgentPreset;
  command: string;
  permissionPolicy: PermissionPolicy;
  teachingStyle: TeachingStyle;
}

export const DEFAULT_TUTOR_SETTINGS: TutorSettings = {
  preset: "claudeCode",
  command: "claude-agent-acp",
  permissionPolicy: "guided_readonly",
  teachingStyle: "socratic",
};

export interface TutorSettingsPatch {
  preset?: AcpAgentPreset;
  command?: string;
  permissionPolicy?: PermissionPolicy;
  teachingStyle?: TeachingStyle;
}

export type ExternalIde = "vsCode" | "cursor" | "goLand" | "intelliJIdea";

export const EXTERNAL_IDES: readonly {
  id: ExternalIde;
  label: string;
}[] = [
  { id: "vsCode", label: "VS Code" },
  { id: "cursor", label: "Cursor" },
  { id: "goLand", label: "GoLand" },
  { id: "intelliJIdea", label: "IntelliJ IDEA" },
] as const;

export interface GlobalSettings {
  theme: ThemeMode;
  accent: AccentPreset;
  homeTheme: ThemeMode;
  workbenchTheme: ThemeMode;
  codeFontSize: number;
  locale: Locale;
  preferredIde: ExternalIde;
  tutor: TutorSettings;
}

export const DEFAULT_SETTINGS: GlobalSettings = {
  theme: "light",
  accent: "neutral",
  homeTheme: "light",
  workbenchTheme: "dark",
  codeFontSize: 13.5,
  locale: "zh-CN",
  preferredIde: "vsCode",
  tutor: DEFAULT_TUTOR_SETTINGS,
};

export interface UpdateSettingsPatch {
  theme?: ThemeMode;
  accent?: AccentPreset;
  homeTheme?: ThemeMode;
  workbenchTheme?: ThemeMode;
  codeFontSize?: number;
  locale?: Locale;
  preferredIde?: ExternalIde;
  tutor?: TutorSettingsPatch;
}

export interface RecentWorkspace {
  workspacePath: string;
  courseId: string;
  courseTitle: string;
  language: CourseLanguage | null;
  courseSource?: CourseSource | null;
  completedExercises: number;
  totalExercises: number;
  lastOpenedAt: string;
  lastChapterId?: string | null;
}

export interface RecordRecentWorkspaceInput {
  workspacePath: string;
  courseId: string;
  courseTitle: string;
  language: CourseLanguage;
  completedExercises: number;
  totalExercises: number;
}

export type TrustSourceKind = "localPath" | "gitRepo";

export interface TrustSource {
  sourceKind: TrustSourceKind;
  source: string;
}

export interface TrustEntry {
  sourceKind: TrustSourceKind;
  normalizedSource: string;
  trustedAt: string;
}

export interface TrustState {
  sourceKind: TrustSourceKind;
  normalizedSource: string;
  trusted: boolean;
  trustedAt: string | null;
}

export type ProbeStatus = "ok" | "warn" | "missing";
export type ProbeProblem = "versionTooOld" | "timedOut" | "failed" | "proxyDisabled" | "invalidProxy";
export type HostTool =
  | "bun" | "node" | "go" | "javac" | "python3" | "python" | "uv" | "uvPython"
  | "git" | "curl" | "typeScriptLanguageServer" | "gopls" | "jdtls" | "pyright" | "goProxy";

export type OptionalLsp = "typeScriptLanguageServer" | "gopls" | "jdtls" | "pyright";

export interface ToolCheck {
  tool: HostTool;
  status: ProbeStatus;
  value: string | null;
  executable: string | null;
  problem: ProbeProblem | null;
}

export interface ManagedRuntime {
  version: string;
  executable: string;
  testExecutor: string;
  uv: string | null;
  languageServer: string | null;
}

export type InstallProgress =
  | { phase: "preparing" }
  | { phase: "downloading"; artifact: string; receivedBytes: number; totalBytes: number | null }
  | { phase: "extracting"; artifact: string }
  | { phase: "installed" }
  | { phase: "failed"; error: DomainError };

export interface RuntimePreference {
  language: CourseLanguage;
  preferManaged: boolean;
}

export interface LanguagePreflight extends RuntimePreference {
  status: ProbeStatus;
  system: ToolCheck[];
  lsp: (ToolCheck & { tool: OptionalLsp }) | null;
  managed: ManagedRuntime | null;
  selected: { source: "system"; tool: HostTool } | { source: "managed" } | null;
  canInstall: boolean;
  install: InstallProgress | null;
}

export interface PreflightReport {
  revision: number;
  checked: boolean;
  probing: boolean;
  installingCount: number;
  languages: LanguagePreflight[];
  tools: ToolCheck[];
  goProxy: ToolCheck | null;
  installDir: string;
}

export type StoreKind =
  | "settings"
  | "runtimePreferences"
  | "recents"
  | "trust"
  | "activity"
  | "workspace"
  | "progress"
  | "metrics"
  | "tutorHistory";

export interface DailyActivity {
  date: string;
  completedCount: number;
}

export interface LearningActivitySummary {
  days: DailyActivity[];
  currentStreakDays: number;
  totalCompleted: number;
}

export const EMPTY_LEARNING_ACTIVITY: LearningActivitySummary = {
  days: [],
  currentStreakDays: 0,
  totalCompleted: 0,
};

export type StoreDetailKey = StoreKind | "dataDir";

export interface StorageRecoveryNotice {
  store: StoreKind;
  errorCode: ErrorCode;
  backupPath: string | null;
}

export interface ShutdownReport {
  alreadyShutDown: boolean;
  hooksExecuted: number;
}

export type CourseSource =
  | { kind: "builtin"; courseId: string }
  | { kind: "localMarkdown"; path: string }
  | { kind: "localPack"; path: string }
  | { kind: "gitPack"; url: string };

export type OpenCourseRequest = CourseSource;

export function courseSourceKey(source: CourseSource): string {
  return source.kind === "builtin" ? `builtin:${source.courseId}` : `${source.kind}:${courseSourceLocation(source)}`;
}

export function courseSourceLocation(source: CourseSource): string {
  if (source.kind === "builtin") return `builtin://${source.courseId}`;
  return source.kind === "gitPack" ? source.url : source.path;
}

export function openRequestFromSource(source: CourseSource): OpenCourseRequest {
  return source;
}

export interface CourseDraftRequest {
  path: string;
  title: string;
  language: CourseLanguage;
  referenceSolution: boolean;
}

export interface DraftDiagnostic {
  path: string;
  error: DomainError;
}

export interface DraftPreview {
  course: LoadedCourse | null;
  diagnostics: DraftDiagnostic[];
}

export interface CourseDraft {
  id: number;
  root: string;
  files: string[];
  preview: DraftPreview;
  requiresRegistryTrust: boolean;
}

export interface DraftFilePath {
  draftId: number;
  path: string;
}

export interface DraftEdit {
  path: string;
  text: string;
}

export type ChapterKind = "guide" | "exercise";

export type ChapterPresentation = "threeStep" | "linearFallback";

export type CommandMode = "oneshot" | "daemon";

export type ValueOrigin =
  | "explicit"
  | "inferred"
  | "chapterDefault"
  | "workspaceRoot";

export interface CommandBlock {
  id: string;
  shell: string;
  command: string;
  cwd: string | null;
  cwdOrigin: ValueOrigin;
  mode: CommandMode;
  modeOrigin: ValueOrigin;
  label: string | null;
  port: number | null;
  isSecondary: boolean;
}

export type CheckKind =
  | "httpAssert"
  | "commandTest"
  | "testSuite"
  | "selfCheck";

export interface DaemonRequirement {
  label: string;
  port: number;
  serviceKey: string | null;
}

export interface CourseCheckSpec {
  id: string;
  title: string;
  kind: CheckKind;
  required: boolean;
  cwd: string | null;
  command: string | null;
  method: string | null;
  url: string | null;
  headers?: Record<string, string>;
  body?: string | null;
  expect?: { status?: number | null; headers: Record<string, string>; bodyContains?: string | null; bodyEquals?: string | null };
  timeoutSec?: number | null;
  expectExitCode?: number | null;
  forbidOutput?: string[];
  requireTests?: string[];
}

export type ContentBlock =
  | { kind: "prose"; html: string }
  | { kind: "command"; commandId: string };

export interface ThreeStepProjection {
  step1IntroHtml: string | null;
  step1CommandIds: string[];
  step2EntryFile: string | null;
  step2Html: string | null;
  step3IntroHtml: string | null;
  step3Checks: CourseCheckSpec[];
  requiresDaemon: DaemonRequirement | null;
  secondaryCommandIds: string[];
  reflectionsHtml: string | null;
}

export interface ReferenceCodeRange {
  file: string;
  startLine: number;
  endLine: number;
}

export interface ChangeExplanation {
  id: string;
  title: string;
  target: ReferenceCodeRange;
  what: string;
  why: string;
  resultingBehavior: string;
}

export interface ExerciseGuidance {
  objective: string;
  instruction: string;
  target: ReferenceCodeRange;
  what: string;
  why: string;
  resultingBehavior?: string | null;
}

export interface Chapter {
  chapterId: string;
  title: string;
  hasFallbackTitle?: boolean;
  kind: ChapterKind;
  presentation: ChapterPresentation;
  hasReferenceHint?: boolean;
  defaultCwd: string | null;
  entryFile: string | null;
  summaryHtml: string | null;
  blocks: ContentBlock[];
  commands: CommandBlock[];
  threeStep: ThreeStepProjection | null;
  reflectionsHtml: string | null;
  guidance?: ExerciseGuidance | null;
  changeExplanations?: ChangeExplanation[];
}

export interface CourseSummary {
  courseId: string;
  title: string;
  description: string;
  language: CourseLanguage | null;
  source: CourseSource;
  totalChapters: number;
  totalExercises: number;
  isBuiltin: boolean;
}

export interface LoadedCourse {
  courseId: string;
  title: string;
  description: string;
  language: CourseLanguage | null;
  version: string | null;
  author: string | null;
  dependencies: string[];
  source: CourseSource;
  entryMarkdownPath: string | null;
  isBuiltin: boolean;
  trusted: boolean;
  introHtml: string | null;
  totalExercises: number;
  chapters: Chapter[];
}

export interface CourseSourceChangedEvent {
  courseId: string;
  changedPaths: string[];
  detectedAt: string;
}

export interface AppBootstrap {
  settings: GlobalSettings;
  recents: RecentWorkspace[];
  trustEntries: TrustEntry[];
  recoveryNotices: StorageRecoveryNotice[];
  builtinCourses: CourseSummary[];
  activity: LearningActivitySummary;
}

export interface WorkspaceSummary {
  id: number;
  root: string;
  recoveryNotices: StorageRecoveryNotice[];
  lastChapterId?: string | null;
}

export interface WorkspacePath {
  workspaceId: number;
  path: string;
}

export interface WorkspaceEntry {
  path: string;
  name: string;
  kind: "directory" | "file";
}

export type WorkspaceFile = {
  path: string;
  sizeBytes: number;
  revision: string | null;
} & ({ kind: "text"; text: string } | { kind: "binary" | "tooLarge" | "missing" });

export interface ReferenceRangeAssociation {
  id: string;
  referenceStartLine: number;
  referenceEndLine: number;
  workspaceStartLine: number;
  workspaceEndLine: number;
  overlapsDiff: boolean;
}

export interface WorkspaceComparison {
  current: WorkspaceFile;
  proposed: string;
  rangeAssociations?: ReferenceRangeAssociation[];
}

export interface WorkspaceFilesChanged {
  workspaceId: number;
  paths: string[];
}

export const METRIC_EVENT_NAMES = [
  "app_launched",
  "course_opened",
  "preflight_executed",
  "runtime_installed",
  "cmd_block_clicked",
  "cmd_risk_modal_action",
  "cmd_finished",
  "file_tree_open",
  "selection_ai_clicked",
  "ai_mode_switched",
  "acp_permission_decision",
  "verify_chapter_clicked",
  "chapter_marked_done",
] as const;

export type MetricEventName = (typeof METRIC_EVENT_NAMES)[number];

export type MetricCourseKind = "builtin" | "localMarkdown" | "localPack" | "gitPack";
export type MetricRiskSource = "commandBlock" | "verification";
export type MetricRiskDecision = "confirm" | "cancel";
export type MetricSelectionZone =
  | "manual"
  | "editor"
  | "terminal"
  | "checkFailure"
  | "verificationPanel"
  | "reflection"
  | "portConflict";
export type MetricSelectionAction =
  | "explainConcept"
  | "explainCode"
  | "checkIssues"
  | "diagnoseError"
  | "ask";
export type MetricPermissionDecision =
  | "approved"
  | "denied"
  | "autoAllowed"
  | "blockedSensitive";
export type MetricCompletionTrigger = "verification" | "selfCheck" | "manual";

export type MetricEventDetail =
  | { detailKind: "appLaunched" }
  | { detailKind: "courseOpened"; courseKind: MetricCourseKind; language: CourseLanguage | null }
  | { detailKind: "preflightExecuted"; readyCount: number; totalLanguages: number }
  | { detailKind: "runtimeInstalled"; language: CourseLanguage; succeeded: boolean; errorCode?: ErrorCode | null }
  | { detailKind: "cmdBlockClicked"; mode: CommandMode; isRestart: boolean }
  | { detailKind: "cmdRiskModalAction"; source: MetricRiskSource; decision: MetricRiskDecision }
  | { detailKind: "cmdFinished"; mode: CommandMode | null; exitCode: number; stopped: boolean; durationMs: number }
  | { detailKind: "fileTreeOpen" }
  | { detailKind: "selectionAiClicked"; zone: MetricSelectionZone; action: MetricSelectionAction }
  | { detailKind: "aiModeSwitched"; from: TeachingStyle; to: TeachingStyle }
  | {
      detailKind: "acpPermissionDecision";
      kind: TutorPermissionKind;
      decision: MetricPermissionDecision;
      policy: PermissionPolicy;
      outsideWorkspace: boolean;
      highRisk: boolean;
      sensitive: boolean;
    }
  | { detailKind: "verifyChapterClicked"; checkCount: number; requiresDaemon: boolean }
  | {
      detailKind: "chapterMarkedDone";
      trigger: MetricCompletionTrigger;
      completedExercises: number;
      totalExercises: number;
    };

export type LocalMetricEvent =
  | { kind: "fileTreeOpen" }
  | { kind: "selectionAiClicked"; zone: MetricSelectionZone; action: MetricSelectionAction }
  | { kind: "cmdRiskModalCancelled"; source: MetricRiskSource };

export interface RecordLocalMetric {
  workspaceId: number;
  event: LocalMetricEvent;
}

export type LocalMetricRecord = {
  event: MetricEventName;
  recordedAt: string;
} & MetricEventDetail;

export interface WorkspaceMetrics {
  courseOpened: number;
  counts: Partial<Record<MetricEventName, number>>;
  events: LocalMetricRecord[];
}


export interface WorkspaceTerminalRequest {
  workspaceId: number;
}

export interface TerminalTarget extends WorkspaceTerminalRequest {
  terminalId: number;
}

export interface CommandDraft {
  path: string;
  text: string;
  expectedRevision: string | null;
}

export interface RunCommandBlock extends WorkspaceTerminalRequest {
  commandId: string;
  confirmation?: number;
  restartTerminalId?: number;
  drafts: CommandDraft[];
}

export interface CommandConfirmation {
  token: number;
  cwd: string;
  command: string;
}

export interface TerminalSummary {
  id: number;
  commandId: string | null;
  label: string | null;
  mode: CommandMode | null;
  cwd: string;
  startedAt: string;
  port: number | null;
  running: boolean;
  exitCode: number | null;
  portConflict: boolean;
}

export interface TerminalOutput {
  cursor: number;
  reset: boolean;
  data: string;
  more: boolean;
}

export interface TerminalUpdates {
  terminals: TerminalSummary[];
  output: TerminalOutput | null;
  recentErrors: string[];
}

export type CommandCwdOverrides = Record<string, string>;

export interface ExerciseTarget extends WorkspaceTerminalRequest { chapterId: string }
export interface RunChecks extends ExerciseTarget { drafts: CommandDraft[]; confirmation?: number }
export type CheckStatus = "running" | "passed" | "failed" | "timedOut" | "skipped";
export type CompletionState = "not_started" | "in_progress" | "completed";
export interface CheckDiff {
  label: string;
  expected: string;
  actual: string;
}
export interface CheckResult {
  checkId: string; status: CheckStatus; durationMs: number;
  diffs: CheckDiff[];
  rawOutput: string;
  testCases: { name: string; status: CheckStatus; durationMs: number; output: string }[];
  error: DomainError | null;
}
export interface ChapterProgress {
  completionState: CompletionState;
  lastCheckResults: CheckResult[];
  selfChecks: Record<string, boolean>;
}
export interface LearningProgress {
  workspaceId: number; completedExercises: number; totalExercises: number;
  runningChapterId: string | null; chapters: Record<string, ChapterProgress>;
}

export type TutorRole = "user" | "assistant";
export type TutorMessageStatus = "streaming" | "completed" | "cancelled" | "failed";
export type TutorPermissionKind = "read" | "write" | "execute";
export type TutorPermissionStatus =
  | "pending"
  | "autoAllowed"
  | "approved"
  | "denied"
  | "blockedSensitive"
  | "cancelled";

export interface TutorPermissionRequest {
  id: string;
  turnId: string;
  kind: TutorPermissionKind;
  title: string;
  targetPath: string | null;
  command: string | null;
  outsideWorkspace: boolean;
  sensitive: boolean;
  highRisk: boolean;
  status: TutorPermissionStatus;
  createdAt: string;
  resolvedAt: string | null;
}

export interface TutorFileChange {
  path: string;
  beforeText: string | null;
  afterText: string;
  createdAt: string;
}

export const MAX_CONTEXT_INPUT_TOKENS = 6_000;

export type ContextDimension =
  | "chapter"
  | "activeFile"
  | "terminalErrors"
  | "verification";

export type ContextQuoteSource =
  | "manual"
  | "editor"
  | "terminal"
  | "checkFailure"
  | "verificationPanel"
  | "reflection"
  | "portConflict";

export interface ContextQuote {
  source: ContextQuoteSource;
  filePath?: string | null;
  startLine?: number | null;
  endLine?: number | null;
  label?: string | null;
  text: string;
}

export interface ContextSnapshotInput {
  workspaceId: number;
  chapterId?: string | null;
  activeFilePath?: string | null;
  activeFileText?: string | null;
  activeFileStartLine?: number | null;
  activeFileEndLine?: number | null;
  quote?: ContextQuote | null;
  excludedDimensions?: ContextDimension[];
  prompt?: string | null;
  teachingStyle?: TeachingStyle | null;
}

export interface ContextVerificationFailedTest {
  name: string;
  lines?: string[];
}

export interface ContextVerificationPreviewItem {
  title: string;
  status?: CheckStatus | null;
  durationMs?: number | null;
  diffs?: CheckDiff[];
  failedTests?: ContextVerificationFailedTest[];
}

export interface ContextVerificationRawOutput {
  title: string;
  lines: string[];
}

export type ContextChipPreview =
  | {
      dimension: "chapter";
      chapterId: string;
      title: string;
      hasFallbackTitle?: boolean;
      kind: ChapterKind;
      entryFile?: string | null;
      body: string;
      checks?: string[];
      dropped?: boolean;
    }
  | {
      dimension: "activeFile";
      path: string;
      lineRange?: string | null;
      lines: string;
      dropped?: boolean;
    }
  | {
      dimension: "terminalErrors";
      lineCount: number;
      lines: string;
    }
  | {
      dimension: "verification";
      chapterId: string;
      completionState: CompletionState;
      items: ContextVerificationPreviewItem[];
      rawOutputs?: ContextVerificationRawOutput[];
      dropped?: boolean;
    };

export interface ContextChip {
  dimension: ContextDimension;
  label: string;
  detail?: string | null;
  preview: string;
  previewData?: ContextChipPreview | null;
  estimatedTokens: number;
  truncated: boolean;
}

export interface ContextSnapshot {
  workspaceId: number;
  chapterId: string | null;
  quote: ContextQuote | null;
  chips: ContextChip[];
  excludedDimensions: ContextDimension[];
  estimatedTokens: number;
  maxTokens: number;
  truncated: boolean;
  sensitiveFiltered: boolean;
  renderedPreamble: string;
}

export interface TutorMessage {
  id: string;
  turnId: string;
  role: TutorRole;
  content: string;
  teachingStyle: TeachingStyle;
  status: TutorMessageStatus;
  error: DomainError | null;
  quote?: ContextQuote | null;
  contextDimensions?: ContextDimension[];
  permissions: TutorPermissionRequest[];
  fileChanges: TutorFileChange[];
  createdAt: string;
}

export type TutorSessionStatus =
  | "idle"
  | "starting"
  | "ready"
  | "streaming"
  | "awaitingPermission"
  | "error";

export interface TutorSessionSnapshot {
  workspaceId: number;
  status: TutorSessionStatus;
  processRunning: boolean;
  sessionReused: boolean;
  preset: AcpAgentPreset;
  command: string;
  agentName: string | null;
  permissionPolicy: PermissionPolicy;
  teachingStyle: TeachingStyle;
  activeTurnId: string | null;
  lastError: DomainError | null;
  canRetry: boolean;
  messages: TutorMessage[];
}

export interface TutorHandshakeRequest {
  preset: AcpAgentPreset;
  command: string;
}

export interface TutorHandshakeResult {
  preset: AcpAgentPreset;
  command: string;
  protocolVersion: string | null;
  agentName: string | null;
  agentVersion: string | null;
}

export interface SendTutorPrompt {
  workspaceId: number;
  prompt: string;
  teachingStyle?: TeachingStyle;
  contextPreamble?: string;
  context?: ContextSnapshotInput;
}

export interface RespondTutorPermission {
  workspaceId: number;
  requestId: string;
  allow: boolean;
}

export interface WorkspaceTutorRequest {
  workspaceId: number;
}

export type LanguageDocument = { path: string; text: string };
export type LanguageDocumentVersion = WorkspacePath & { version: number };
export type LanguageStatus = "starting" | "ready" | "missing" | "degraded";
export type LanguageStatusChanged = LanguageDocumentVersion & { language: CourseLanguage; status: LanguageStatus };
export type LanguageDiagnostics = LanguageDocumentVersion & { diagnostics: LanguageDiagnostic[] };
export type LanguageFeature = "completion" | "hover";

export type LanguagePosition = { line: number; character: number };
export type LanguageRange = { start: LanguagePosition; end: LanguagePosition };
export type LanguageMarkup = string | { kind: string; value: string } | { language: string; value: string };
export type LanguageDiagnostic = {
  range: LanguageRange; message: string; severity?: number | null; source?: string | null; code?: string | number | null;
};
export type LanguageCompletionItem = {
  label: string;
  kind?: number | null;
  detail?: string | null;
  documentation?: LanguageMarkup | null;
  filterText?: string | null;
  sortText?: string | null;
  insertText?: string | null;
  insertTextFormat?: number | null;
  textEdit?: { newText: string; range?: LanguageRange | null; insert?: LanguageRange | null; replace?: LanguageRange | null } | null;
  additionalTextEdits?: { range: LanguageRange; newText: string }[];
};
export type LanguageFeatureResult =
  | { kind: "completion"; value: { items: LanguageCompletionItem[]; isIncomplete?: boolean } }
  | { kind: "hover"; value: { contents: LanguageMarkup[]; range?: LanguageRange | null } };

export type AppCommand =
  | { type: "bootstrap" }
  | { type: "getSettings" }
  | { type: "updateSettings"; payload: UpdateSettingsPatch }
  | { type: "listRecents" }
  | { type: "recordRecentWorkspace"; payload: RecordRecentWorkspaceInput }
  | { type: "removeRecentWorkspace"; payload: { workspacePath: string } }
  | { type: "listTrustEntries" }
  | { type: "checkTrust"; payload: TrustSource }
  | { type: "grantTrust"; payload: TrustSource }
  | { type: "revokeTrust"; payload: TrustSource }
  | { type: "listBuiltinCourses" }
  | { type: "openCourse"; payload: OpenCourseRequest }
  | { type: "reloadActiveCourse" }
  | { type: "refreshGitCourse" }
  | { type: "createCourseDraft"; payload: CourseDraftRequest }
  | { type: "openCourseDraft"; payload: { path: string } }
  | { type: "readCourseDraftFile"; payload: DraftFilePath }
  | { type: "writeCourseDraftFile"; payload: DraftFilePath & { text: string; expectedRevision: string | null } }
  | { type: "previewCourseDraft"; payload: { draftId: number; edits: DraftEdit[] } }
  | { type: "startTrialWorkspace"; payload: { draftId: number } }
  | { type: "closeActiveCourse" }
  | { type: "bindWorkspace"; payload: { path: string } }
  | { type: "openRecentWorkspace"; payload: { path: string } }
  | { type: "setWorkspaceChapter"; payload: { chapterId: string } }
  | { type: "listWorkspaceFiles"; payload: WorkspacePath }
  | { type: "readWorkspaceFile"; payload: WorkspacePath }
  | { type: "syncLanguageDocument"; payload: { workspaceId: number; version: number; document: LanguageDocument | null } }
  | { type: "requestLanguageFeature"; payload: { workspaceId: number; version: number; feature: LanguageFeature; line: number; character: number } }
  | { type: "writeWorkspaceFile"; payload: WorkspacePath & { text: string; expectedRevision: string | null } }
  | { type: "previewChapterSolution"; payload: { workspaceId: number; chapterId: string } }
  | { type: "listStarterFiles"; payload: { workspaceId: number } }
  | { type: "previewStarterFile"; payload: WorkspacePath }
  | { type: "applyWorkspaceComparison"; payload: WorkspacePath & { text: string; expectedRevision: string | null } }
  | { type: "createWorkspaceFile"; payload: WorkspacePath }
  | { type: "renameWorkspaceFile"; payload: WorkspacePath & { newPath: string } }
  | { type: "openWorkspaceIde"; payload: WorkspacePath & { ide: ExternalIde } }
  | { type: "openTerminal"; payload: WorkspaceTerminalRequest }
  | { type: "readTerminals"; payload: WorkspaceTerminalRequest & { terminalId?: number; cursor?: number; includeRecentErrors?: boolean } }
  | { type: "writeTerminal"; payload: TerminalTarget & { text: string } }
  | { type: "resizeTerminal"; payload: TerminalTarget & { cols: number; rows: number } }
  | { type: "stopTerminal"; payload: TerminalTarget }
  | { type: "closeTerminal"; payload: TerminalTarget }
  | { type: "runCommandBlock"; payload: RunCommandBlock }
  | { type: "getCommandCwdOverrides"; payload: WorkspaceTerminalRequest }
  | { type: "setCommandCwdOverride"; payload: WorkspaceTerminalRequest & { commandId: string; cwd: string | null } }
  | { type: "runChecks"; payload: RunChecks }
  | { type: "getProgress"; payload: WorkspaceTerminalRequest }
  | { type: "resetProgress"; payload: WorkspaceTerminalRequest }
  | { type: "exportLearningRecord"; payload: WorkspaceTerminalRequest }
  | { type: "clearLearningActivity" }
  | { type: "setSelfCheck"; payload: ExerciseTarget & { checkId: string; checked: boolean } }
  | { type: "completeExercise"; payload: ExerciseTarget }
  | { type: "getPreflight" }
  | { type: "refreshPreflight" }
  | { type: "setRuntimePreference"; payload: RuntimePreference }
  | { type: "installManagedRuntime"; payload: { language: CourseLanguage } }
  | { type: "testTutorHandshake"; payload: TutorHandshakeRequest }
  | { type: "getTutorSession"; payload: WorkspaceTutorRequest }
  | { type: "buildTutorContext"; payload: ContextSnapshotInput }
  | { type: "sendTutorPrompt"; payload: SendTutorPrompt }
  | { type: "stopTutorTurn"; payload: WorkspaceTutorRequest }
  | { type: "retryTutorTurn"; payload: WorkspaceTutorRequest }
  | { type: "respondTutorPermission"; payload: RespondTutorPermission }
  | { type: "clearTutorSession"; payload: WorkspaceTutorRequest }
  | { type: "getWorkspaceMetrics"; payload: WorkspaceTerminalRequest }
  | { type: "recordLocalMetric"; payload: RecordLocalMetric }
  | { type: "shutdown" };

export type PreflightCommand = Extract<
  AppCommand,
  { type: "getPreflight" | "refreshPreflight" | "setRuntimePreference" | "installManagedRuntime" }
>;

export type AppResponse =
  | { type: "bootstrap"; payload: AppBootstrap }
  | { type: "settings"; payload: GlobalSettings }
  | { type: "recents"; payload: RecentWorkspace[] }
  | { type: "trustEntries"; payload: TrustEntry[] }
  | { type: "trustState"; payload: TrustState }
  | { type: "builtinCourses"; payload: CourseSummary[] }
  | { type: "loadedCourse"; payload: LoadedCourse }
  | { type: "courseDraft"; payload: CourseDraft }
  | { type: "draftPreview"; payload: DraftPreview }
  | { type: "trialTrustRequired"; payload: TrustSource }
  | { type: "trialWorkspaceOpened"; payload: { course: LoadedCourse; workspace: WorkspaceSummary } }
  | { type: "courseClosed" }
  | { type: "workspaceBound"; payload: WorkspaceSummary }
  | { type: "recentWorkspaceOpened"; payload: { course: LoadedCourse; workspace: WorkspaceSummary | null } }
  | { type: "workspaceChapterUpdated" }
  | { type: "workspaceEntries"; payload: WorkspaceEntry[] }
  | { type: "workspaceFile"; payload: WorkspaceFile }
  | { type: "languageDocumentSynced" }
  | { type: "languageFeature"; payload: LanguageFeatureResult | null }
  | { type: "workspaceFileConflict"; payload: WorkspaceFile }
  | { type: "workspaceComparisons"; payload: WorkspaceComparison[] }
  | { type: "starterFiles"; payload: string[] }
  | { type: "workspaceIdeOpened" }
  | { type: "terminalOpened"; payload: TerminalSummary }
  | { type: "terminals"; payload: TerminalUpdates }
  | { type: "terminalUpdated" }
  | { type: "commandCwdOverrides"; payload: CommandCwdOverrides }
  | { type: "commandConfirmationRequired"; payload: CommandConfirmation }
  | { type: "commandSaveConflict"; payload: { file: WorkspaceFile; saved: WorkspaceFile[] } }
  | { type: "commandFailed"; payload: { error: DomainError; saved: WorkspaceFile[] } }
  | { type: "commandStarted"; payload: { terminal: TerminalSummary; saved: WorkspaceFile[] } }
  | { type: "verificationStarted"; payload: { progress: LearningProgress; saved: WorkspaceFile[] } }
  | { type: "progress"; payload: LearningProgress }
  | { type: "learningRecord"; payload: Record<string, unknown> }
  | { type: "activityUpdated"; payload: LearningActivitySummary }
  | { type: "preflight"; payload: PreflightReport }
  | { type: "tutorHandshake"; payload: TutorHandshakeResult }
  | { type: "tutorContext"; payload: ContextSnapshot }
  | { type: "tutorSession"; payload: TutorSessionSnapshot }
  | { type: "workspaceMetrics"; payload: WorkspaceMetrics }
  | { type: "shutdown"; payload: ShutdownReport };

export type AppEvent =
  | { type: "progressUpdated"; payload: LearningProgress }
  | { type: "activityUpdated"; payload: LearningActivitySummary }
  | { type: "settingsUpdated"; payload: GlobalSettings }
  | { type: "recentsUpdated"; payload: RecentWorkspace[] }
  | { type: "trustUpdated"; payload: TrustEntry[] }
  | { type: "builtinCoursesUpdated"; payload: CourseSummary[] }
  | { type: "courseLoaded"; payload: LoadedCourse }
  | { type: "courseSourceChanged"; payload: CourseSourceChangedEvent }
  | { type: "courseTrustChanged"; payload: { source: CourseSource; trusted: boolean } }
  | { type: "workspaceFilesChanged"; payload: WorkspaceFilesChanged }
  | { type: "languageStatusChanged"; payload: LanguageStatusChanged }
  | { type: "languageDiagnostics"; payload: LanguageDiagnostics }
  | { type: "preflightUpdated"; payload: PreflightReport }
  | { type: "tutorSessionUpdated"; payload: TutorSessionSnapshot }
  | { type: "shutdownCompleted"; payload: ShutdownReport };

export type LocalPathPickKind = "markdownFile" | "coursePackDir" | "workspaceDir";

export class CoreCommandError extends Error {
  readonly domainError: DomainError;

  constructor(domainError: DomainError) {
    super(domainError.code);
    this.name = "CoreCommandError";
    this.domainError = domainError;
  }
}

export function isDomainError(value: unknown): value is DomainError {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as { code?: unknown; details?: unknown };
  if (
    typeof candidate.code !== "string" ||
    !KNOWN_ERROR_CODES.has(candidate.code)
  ) {
    return false;
  }
  if (
    candidate.details !== undefined &&
    (typeof candidate.details !== "object" || candidate.details === null)
  ) {
    return false;
  }
  return true;
}
