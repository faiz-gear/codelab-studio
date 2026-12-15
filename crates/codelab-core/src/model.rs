use serde::{Deserialize, Serialize};

use crate::course::{CourseSource, CourseSummary};
use crate::error::ErrorCode;

pub const GLOBAL_DATA_SCHEMA_VERSION: u32 = 1;
pub const MIN_CODE_FONT_SIZE: f32 = 11.0;
pub const MAX_CODE_FONT_SIZE: f32 = 20.0;
pub const DEFAULT_CODE_FONT_SIZE: f32 = 13.5;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum ThemeMode {
    #[default]
    Light,
    Dark,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum AccentPreset {
    #[default]
    Neutral,
    Violet,
    Blue,
    Green,
    Amber,
    Orange,
    Coral,
    Rose,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
pub enum Locale {
    #[default]
    #[serde(rename = "zh-CN")]
    ZhCn,
    #[serde(rename = "en-US")]
    EnUs,
}

impl Locale {
    pub(crate) const fn code(self) -> &'static str {
        match self {
            Self::ZhCn => "zh-CN",
            Self::EnUs => "en-US",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum CourseLanguage {
    #[serde(rename = "Go")]
    Go,
    #[serde(rename = "JS/TS")]
    JsTs,
    #[serde(rename = "Python")]
    Python,
    #[serde(rename = "Java")]
    Java,
}

impl CourseLanguage {
    pub(crate) fn from_token(raw: &str) -> Option<Self> {
        match raw.trim().to_ascii_lowercase().as_str() {
            "go" | "golang" => Some(Self::Go),
            "js/ts" | "js" | "jsx" | "ts" | "tsx" | "javascript" | "typescript" => Some(Self::JsTs),
            "python" | "py" => Some(Self::Python),
            "java" => Some(Self::Java),
            _ => None,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", from = "GlobalSettingsWire")]
pub struct GlobalSettings {
    pub theme: ThemeMode,
    pub accent: AccentPreset,
    pub home_theme: ThemeMode,
    pub workbench_theme: ThemeMode,
    pub code_font_size: f32,
    pub locale: Locale,
    pub preferred_ide: crate::workspace::ExternalIde,
    pub tutor: crate::tutor::TutorSettings,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct GlobalSettingsWire {
    #[serde(default)]
    theme: Option<ThemeMode>,
    #[serde(default)]
    accent: AccentPreset,
    #[serde(default)]
    home_theme: Option<ThemeMode>,
    #[serde(default)]
    workbench_theme: Option<ThemeMode>,
    code_font_size: f32,
    locale: Locale,
    #[serde(default)]
    preferred_ide: crate::workspace::ExternalIde,
    #[serde(default)]
    tutor: crate::tutor::TutorSettings,
}

impl From<GlobalSettingsWire> for GlobalSettings {
    fn from(wire: GlobalSettingsWire) -> Self {
        let home_theme = wire.home_theme.or(wire.theme).unwrap_or(ThemeMode::Light);
        let workbench_theme = wire.workbench_theme.unwrap_or(ThemeMode::Dark);
        let theme = wire.theme.unwrap_or(home_theme);
        Self {
            theme,
            accent: wire.accent,
            home_theme,
            workbench_theme,
            code_font_size: wire.code_font_size,
            locale: wire.locale,
            preferred_ide: wire.preferred_ide,
            tutor: wire.tutor,
        }
    }
}

impl Default for GlobalSettings {
    fn default() -> Self {
        Self {
            theme: ThemeMode::Light,
            accent: AccentPreset::Neutral,
            home_theme: ThemeMode::Light,
            workbench_theme: ThemeMode::Dark,
            code_font_size: DEFAULT_CODE_FONT_SIZE,
            locale: Locale::ZhCn,
            preferred_ide: crate::workspace::ExternalIde::default(),
            tutor: crate::tutor::TutorSettings::default(),
        }
    }
}

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateSettingsPatch {
    pub theme: Option<ThemeMode>,
    pub accent: Option<AccentPreset>,
    #[serde(default)]
    pub home_theme: Option<ThemeMode>,
    #[serde(default)]
    pub workbench_theme: Option<ThemeMode>,
    pub code_font_size: Option<f32>,
    pub locale: Option<Locale>,
    #[serde(default)]
    pub preferred_ide: Option<crate::workspace::ExternalIde>,
    #[serde(default)]
    pub tutor: Option<crate::tutor::TutorSettingsPatch>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RecentWorkspace {
    pub workspace_path: String,
    pub course_id: String,
    pub course_title: String,
    pub language: Option<CourseLanguage>,
    #[serde(default)]
    pub course_source: Option<CourseSource>,
    pub completed_exercises: u32,
    pub total_exercises: u32,
    pub last_opened_at: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub last_chapter_id: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RecordRecentWorkspaceInput {
    pub workspace_path: String,
    pub course_id: String,
    pub course_title: String,
    pub language: CourseLanguage,
    pub completed_exercises: u32,
    pub total_exercises: u32,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum TrustSourceKind {
    LocalPath,
    GitRepo,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TrustSource {
    pub source_kind: TrustSourceKind,
    pub source: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TrustEntry {
    pub source_kind: TrustSourceKind,
    pub normalized_source: String,
    pub trusted_at: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TrustState {
    pub source_kind: TrustSourceKind,
    pub normalized_source: String,
    pub trusted: bool,
    pub trusted_at: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum StoreKind {
    Settings,
    RuntimePreferences,
    Recents,
    Trust,
    Activity,
    Workspace,
    Progress,
    Metrics,
    TutorHistory,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DailyActivity {
    pub date: String,
    pub completed_count: u32,
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LearningActivitySummary {
    pub days: Vec<DailyActivity>,
    pub current_streak_days: u32,
    pub total_completed: u32,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StorageRecoveryNotice {
    pub store: StoreKind,
    pub error_code: ErrorCode,
    pub backup_path: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ShutdownReport {
    pub already_shut_down: bool,
    pub hooks_executed: usize,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppBootstrap {
    pub settings: GlobalSettings,
    pub recents: Vec<RecentWorkspace>,
    pub trust_entries: Vec<TrustEntry>,
    pub recovery_notices: Vec<StorageRecoveryNotice>,
    pub builtin_courses: Vec<CourseSummary>,
    pub activity: LearningActivitySummary,
}
