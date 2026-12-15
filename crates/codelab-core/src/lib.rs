mod activity;
mod app;
mod course;
mod error;
mod execution;
mod filesystem;
mod lsp;
mod model;
mod runtime;
mod storage;
mod tutor;
mod workspace;

pub use app::{
    App, AppCommand, AppConfig, AppEvent, AppResponse, CleanupHook, CourseTrustChanged,
    EventSubscription, RecentWorkspaceOpened,
};
pub use course::authoring::{
    CourseDraft, CourseDraftRequest, DraftDiagnostic, DraftEdit, DraftFilePath, DraftFileWrite,
    DraftPreview, DraftPreviewRequest, TrialWorkspaceOpened,
};
pub use course::{
    ChangeExplanation, Chapter, ChapterKind, ChapterPresentation, CheckKind, CommandBlock,
    CommandMode, ContentBlock, CourseCheckSpec, CourseSource, CourseSourceChangedEvent,
    CourseSummary, DaemonRequirement, ExerciseGuidance, GitFetchAdapter, HttpExpectation,
    LoadedCourse, MAX_MARKDOWN_BYTES, OpenCourseRequest, ReferenceCodeRange, ThreeStepProjection,
    ValueOrigin,
};
pub use error::{DomainError, ErrorCode};
pub use execution::model::*;
pub use execution::verification::model::*;
pub use lsp::{
    CompletionTextEdit, DiagnosticCode, LanguageCompletion, LanguageCompletionItem,
    LanguageDiagnostic, LanguageDiagnostics, LanguageDocument, LanguageDocumentUpdate,
    LanguageDocumentVersion, LanguageFeature, LanguageFeatureRequest, LanguageFeatureResult,
    LanguageHover, LanguageMarkup, LanguagePosition, LanguageRange, LanguageStatus,
    LanguageStatusChanged, LanguageTextEdit,
};
pub use model::{
    AccentPreset, AppBootstrap, CourseLanguage, DEFAULT_CODE_FONT_SIZE, DailyActivity,
    GLOBAL_DATA_SCHEMA_VERSION, GlobalSettings, LearningActivitySummary, Locale,
    MAX_CODE_FONT_SIZE, MIN_CODE_FONT_SIZE, RecentWorkspace, RecordRecentWorkspaceInput,
    ShutdownReport, StorageRecoveryNotice, StoreKind, ThemeMode, TrustEntry, TrustSource,
    TrustSourceKind, TrustState, UpdateSettingsPatch,
};
pub use runtime::{
    HostProbeResult, HostTool, HostToolchainProbe, HttpRuntimeDownloader, InstallProgress,
    LanguagePreflight, ManagedRuntime, PreflightReport, ProbeProblem, ProbeStatus, RuntimeAdapters,
    RuntimeArtifact, RuntimeDownloadAdapter, RuntimePreference, RuntimeSource, ToolCheck,
};
pub use tutor::{
    AcpAgentPreset, AcpStdioBackend, BackendEvent, BackendEventSink, BackendPermissionPrompt,
    ContextChip, ContextChipPreview, ContextDimension, ContextQuote, ContextQuoteSource,
    ContextSnapshot, ContextSnapshotInput, ContextVerificationFailedTest,
    ContextVerificationPreviewItem, ContextVerificationRawOutput, MAX_CONTEXT_INPUT_TOKENS,
    PermissionPolicy, RespondTutorPermission, SendTutorPrompt, TeachingStyle, TutorBackend,
    TutorBackendSession, TutorFileChange, TutorHandshakeRequest, TutorHandshakeResult,
    TutorHistory, TutorLaunchSpec, TutorMessage, TutorMessageStatus, TutorPermissionKind,
    TutorPermissionRequest, TutorPermissionStatus, TutorRole, TutorSessionSnapshot,
    TutorSessionStatus, TutorSettings, TutorSettingsPatch, TutorTurnInput, WorkspaceTutorRequest,
};
pub use workspace::{
    ExternalIde, LocalMetricEvent, LocalMetricRecord, MAX_RETAINED_METRIC_EVENTS,
    MAX_WORKSPACE_TEXT_BYTES, MetricCompletionTrigger, MetricCourseKind, MetricEventDetail,
    MetricEventName, MetricPermissionDecision, MetricRiskDecision, MetricRiskSource,
    MetricSelectionAction, MetricSelectionZone, RecordLocalMetric, ReferenceRangeAssociation,
    WorkspaceComparison, WorkspaceEntry, WorkspaceEntryKind, WorkspaceFile, WorkspaceFileContents,
    WorkspaceFileRename, WorkspaceFileWrite, WorkspaceFilesChanged, WorkspaceIdeRequest,
    WorkspaceMetrics, WorkspacePath, WorkspaceSummary,
};
