use std::collections::{BTreeMap, HashMap, HashSet};
use std::fs;
use std::io::{self, Read};
use std::path::{Component, Path, PathBuf};

use serde::Deserialize;

use crate::course::OpenedCourse;
use crate::course::chapter_id::{ManifestChapterHint, unicode_nfkc_slug};
use crate::course::model::{
    ChangeExplanation, ChapterKind, CheckKind, CourseCheckSpec, CourseSource, DaemonRequirement,
    ExerciseGuidance, LoadedCourse, MAX_MARKDOWN_BYTES, ReferenceCodeRange,
};
use crate::course::parser::{ChapterChecksOverlay, ParseOverlay, parse_markdown_course};
use crate::error::{DomainError, ErrorCode};
use crate::filesystem::open_canonical_file;
use crate::model::{CourseLanguage, Locale};

pub(crate) const SUPPORTED_PACK_SCHEMA_VERSION: &str = "1.0";

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct RawCourseManifest {
    pub schema_version: String,
    pub course_id: String,
    pub title: String,
    #[serde(default)]
    pub description: String,
    pub language: Option<String>,
    pub version: Option<String>,
    pub author: Option<String>,
    #[serde(default = "default_entry_file")]
    pub entry_file: String,
    #[serde(default)]
    pub checks_file: Option<String>,
    pub starter_dir: Option<String>,
    #[serde(default)]
    pub dependencies: Vec<String>,
    #[serde(default)]
    pub chapters: Vec<RawManifestChapter>,
    #[serde(default)]
    pub translations: BTreeMap<String, RawManifestTranslation>,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct RawManifestTranslation {
    pub title: Option<String>,
    pub description: Option<String>,
    pub entry_file: Option<String>,
    #[serde(default)]
    pub chapters: BTreeMap<String, RawManifestChapterTranslation>,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct RawManifestChapterTranslation {
    pub title: Option<String>,
    pub guidance: Option<RawExerciseGuidanceTranslation>,
    #[serde(default)]
    pub change_explanations: BTreeMap<String, RawChangeExplanationTranslation>,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct RawExerciseGuidanceTranslation {
    pub objective: Option<String>,
    pub instruction: Option<String>,
    pub what: Option<String>,
    pub why: Option<String>,
    pub resulting_behavior: Option<String>,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct RawChangeExplanationTranslation {
    pub title: Option<String>,
    pub what: Option<String>,
    pub why: Option<String>,
    pub resulting_behavior: Option<String>,
}

fn default_entry_file() -> String {
    "README.md".to_string()
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct RawManifestChapter {
    pub chapter_id: String,
    pub title: Option<String>,
    pub kind: Option<String>,
    #[serde(rename = "match")]
    pub matcher: Option<RawChapterMatch>,
    pub default_cwd: Option<String>,
    pub entry_file: Option<String>,
    pub guidance: Option<RawExerciseGuidance>,
    #[serde(default)]
    pub change_explanations: Vec<RawChangeExplanation>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct RawReferenceCodeRange {
    pub file: String,
    pub start_line: u32,
    pub end_line: u32,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct RawExerciseGuidance {
    pub objective: String,
    pub instruction: String,
    pub target: RawReferenceCodeRange,
    pub what: String,
    pub why: String,
    pub resulting_behavior: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct RawChangeExplanation {
    pub id: String,
    pub title: String,
    pub target: RawReferenceCodeRange,
    pub what: String,
    pub why: String,
    pub resulting_behavior: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct RawChapterMatch {
    pub heading_prefix: Option<String>,
    pub heading_exact: Option<String>,
    pub anchor: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct RawChecksFile {
    schema_version: String,
    #[serde(default)]
    chapters: Vec<RawChapterChecks>,
    #[serde(default)]
    translations: BTreeMap<String, RawChecksTranslation>,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
struct RawChecksTranslation {
    #[serde(default)]
    chapters: BTreeMap<String, BTreeMap<String, String>>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct RawChapterChecks {
    chapter_id: String,
    requires_daemon: Option<RawDaemonRequirement>,
    #[serde(default)]
    checks: Vec<RawCheckSpec>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct RawDaemonRequirement {
    label: String,
    port: u16,
    service_key: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct RawCheckSpec {
    id: String,
    title: String,
    #[serde(rename = "type")]
    check_type: String,
    #[serde(default)]
    required: Option<bool>,
    cwd: Option<String>,
    command: Option<String>,
    request: Option<RawHttpRequest>,
    #[serde(default)]
    expect: super::model::HttpExpectation,
    timeout_sec: Option<u64>,
    expect_exit_code: Option<u32>,
    #[serde(default)]
    forbid_output: Vec<String>,
    #[serde(default)]
    require_tests: Vec<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct RawHttpRequest {
    method: Option<String>,
    url: Option<String>,
    #[serde(default)]
    headers: std::collections::BTreeMap<String, String>,
    body: Option<String>,
}

pub(crate) fn load_local_markdown_file(raw_path: &str) -> Result<OpenedCourse, DomainError> {
    let canonical = resolve_existing_path(raw_path)?;
    if !canonical.is_file() {
        return Err(DomainError::new(ErrorCode::CoursePathInvalid)
            .with_detail("path", raw_path.to_string()));
    }

    let markdown = read_bounded_markdown(&canonical)?;
    let overlay = ParseOverlay::default();
    let parsed = parse_markdown_course(&markdown, &overlay);

    let file_stem = canonical
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("course");
    let course_id = format!("local-md-{}", unicode_nfkc_slug(file_stem));
    let title = parsed.title.unwrap_or_else(|| file_stem.to_string());
    let canonical_str = canonical.to_string_lossy().into_owned();
    let total_exercises = parsed
        .chapters
        .iter()
        .filter(|ch| ch.kind == ChapterKind::Exercise)
        .count() as u32;

    let course = LoadedCourse {
        course_id,
        title,
        description: String::new(),
        language: parsed.inferred_language,
        version: None,
        author: None,
        dependencies: Vec::new(),
        source: CourseSource::LocalMarkdown {
            path: canonical_str.clone(),
        },
        entry_markdown_path: Some(canonical_str),
        is_builtin: false,
        trusted: false,
        intro_html: parsed.intro_html,
        total_exercises,
        chapters: parsed.chapters,
    };

    Ok(OpenedCourse {
        course,
        watched_files: vec![canonical],
        starter: None,
        references: parsed.references,
    })
}

pub(crate) fn load_local_course_pack(
    raw_path: &str,
    locale: Locale,
) -> Result<OpenedCourse, DomainError> {
    load_pack(raw_path, &HashMap::new(), None, locale)
}

pub(crate) fn localized_entry_candidate(base_entry: &str, locale: Locale) -> Option<String> {
    let trimmed = base_entry.trim();
    if trimmed.is_empty() {
        return None;
    }
    let path = Path::new(trimmed);
    let stem = path.file_stem()?.to_str()?;
    let suffix = format!(".{}", locale.code());
    if stem
        .to_ascii_lowercase()
        .ends_with(&suffix.to_ascii_lowercase())
    {
        return None;
    }
    let file_name = match path.extension().and_then(|ext| ext.to_str()) {
        Some(ext) if !ext.is_empty() => format!("{stem}.{}.{ext}", locale.code()),
        _ => format!("{stem}.{}", locale.code()),
    };
    let parent = path.parent().and_then(|p| p.to_str()).unwrap_or("");
    if parent.is_empty() || parent == "." {
        Some(file_name)
    } else {
        Some(format!("{}/{file_name}", parent.trim_end_matches('/')))
    }
}

pub(crate) fn preferred_entry_name(manifest: &RawCourseManifest, locale: Locale) -> Option<String> {
    if let Some(explicit) = manifest
        .translations
        .get(locale.code())
        .and_then(|tr| tr.entry_file.as_deref())
        .map(str::trim)
        .filter(|value| !value.is_empty())
    {
        return Some(explicit.to_string());
    }
    localized_entry_candidate(&manifest.entry_file, locale)
}

pub(super) fn starter_from_manifest(root: &Path) -> Result<super::Starter, DomainError> {
    let name = "codelab.json";
    let path = resolve_contained_file(root, name)?;
    let manifest = parse_manifest_bytes(&read_pack_bytes(
        &path,
        name,
        &HashMap::new(),
        ErrorCode::CourseManifestInvalid,
        "MANIFEST_READ_FAILED",
    )?)?;
    Ok(local_starter(root, &manifest))
}

fn local_starter(root: &Path, manifest: &RawCourseManifest) -> super::Starter {
    super::Starter::Local {
        root: root.to_path_buf(),
        directory: manifest
            .starter_dir
            .clone()
            .unwrap_or_else(|| "starter".into()),
    }
}

pub(super) fn load_pack(
    raw_path: &str,
    edits: &HashMap<PathBuf, String>,
    mut check_diagnostics: Option<&mut Vec<DomainError>>,
    locale: Locale,
) -> Result<OpenedCourse, DomainError> {
    let canonical_root = resolve_existing_path(raw_path)?;
    if !canonical_root.is_dir() {
        return Err(DomainError::new(ErrorCode::CoursePathInvalid).with_detail("path", raw_path));
    }

    let manifest_name = "codelab.json";
    let manifest_path = resolve_contained_file(&canonical_root, manifest_name).map_err(|err| {
        if err.code == ErrorCode::CourseNotFound {
            DomainError::new(ErrorCode::CourseManifestInvalid)
                .with_detail("reasonCode", "MISSING_MANIFEST")
                .with_detail("path", manifest_name)
        } else {
            err
        }
    })?;
    let manifest_bytes = read_pack_bytes(
        &manifest_path,
        manifest_name,
        edits,
        ErrorCode::CourseManifestInvalid,
        "MANIFEST_READ_FAILED",
    )?;
    let manifest = parse_manifest_bytes(&manifest_bytes)
        .map_err(|error| error.with_detail("path", manifest_name))?;

    let base_entry_name = manifest.entry_file.trim();
    let base_entry_path = resolve_contained_file(&canonical_root, base_entry_name)
        .map_err(|error| error.with_detail("path", base_entry_name))?;
    let (entry_name, entry_path) = match preferred_entry_name(&manifest, locale) {
        Some(candidate) if candidate != base_entry_name => {
            match resolve_contained_file(&canonical_root, &candidate) {
                Ok(localized_path) => (candidate, localized_path),
                Err(err) if err.code == ErrorCode::CourseNotFound => {
                    (base_entry_name.to_string(), base_entry_path.clone())
                }
                Err(err) => return Err(err.with_detail("path", candidate)),
            }
        }
        _ => (base_entry_name.to_string(), base_entry_path.clone()),
    };
    let markdown = match edits.get(&entry_path) {
        Some(text) => text.clone(),
        None => read_bounded_markdown(&entry_path)
            .map_err(|error| error.with_detail("path", &entry_name))?,
    };
    let base_markdown = if entry_path != base_entry_path {
        Some(match edits.get(&base_entry_path) {
            Some(text) => text.clone(),
            None => read_bounded_markdown(&base_entry_path)
                .map_err(|error| error.with_detail("path", base_entry_name))?,
        })
    } else {
        None
    };

    let mut watched_files = vec![manifest_path, base_entry_path];
    if !watched_files.contains(&entry_path) {
        watched_files.push(entry_path.clone());
    }
    let checks_filename = manifest
        .checks_file
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .or_else(|| {
            let default_checks = canonical_root.join(".codelab-checks.json");
            (default_checks.exists() || default_checks.is_symlink())
                .then_some(".codelab-checks.json")
        });
    let checks_by_chapter = if let Some(name) = checks_filename {
        let checks = resolve_contained_file(&canonical_root, name)
            .and_then(|path| {
                watched_files.push(path.clone());
                let bytes = read_pack_bytes(
                    &path,
                    name,
                    edits,
                    ErrorCode::CourseChecksInvalid,
                    "CHECKS_READ_FAILED",
                )?;
                parse_checks_bytes(&bytes, check_diagnostics.is_some(), locale)
            })
            .map_err(|error| error.with_detail("path", name));
        match checks {
            Ok(checks) => checks,
            Err(error) => match check_diagnostics.as_mut() {
                Some(diagnostics) => {
                    diagnostics.push(error);
                    HashMap::new()
                }
                None => return Err(error),
            },
        }
    } else {
        HashMap::new()
    };
    let starter = local_starter(&canonical_root, &manifest);
    let (course, references) = build_course_with_checks(
        manifest,
        &markdown,
        base_markdown.as_deref(),
        checks_by_chapter,
        CourseSource::LocalPack {
            path: canonical_root.to_string_lossy().into_owned(),
        },
        Some(entry_path.to_string_lossy().into_owned()),
        false,
        locale,
    )
    .map_err(|error| error.with_detail("path", manifest_name))?;

    Ok(OpenedCourse {
        course,
        watched_files,
        starter: Some(starter),
        references,
    })
}

#[allow(clippy::too_many_arguments)]
pub(crate) fn build_course_from_pack_parts(
    manifest: RawCourseManifest,
    markdown: &str,
    base_markdown: Option<&str>,
    checks_bytes: Option<&[u8]>,
    source: CourseSource,
    entry_markdown_path: Option<String>,
    is_builtin: bool,
    locale: Locale,
) -> Result<(LoadedCourse, super::ChapterReferences), DomainError> {
    let checks_by_chapter = match checks_bytes {
        Some(bytes) => parse_checks_bytes(bytes, false, locale)?,
        None => HashMap::new(),
    };
    build_course_with_checks(
        manifest,
        markdown,
        base_markdown,
        checks_by_chapter,
        source,
        entry_markdown_path,
        is_builtin,
        locale,
    )
}

fn non_empty_trimmed(value: Option<&str>) -> Option<String> {
    value
        .map(str::trim)
        .filter(|text| !text.is_empty())
        .map(ToOwned::to_owned)
}

fn apply_guidance_translation(
    guidance: &mut ExerciseGuidance,
    translation: &RawExerciseGuidanceTranslation,
) {
    if let Some(objective) = non_empty_trimmed(translation.objective.as_deref()) {
        guidance.objective = objective;
    }
    if let Some(instruction) = non_empty_trimmed(translation.instruction.as_deref()) {
        guidance.instruction = instruction;
    }
    if let Some(what) = non_empty_trimmed(translation.what.as_deref()) {
        guidance.what = what;
    }
    if let Some(why) = non_empty_trimmed(translation.why.as_deref()) {
        guidance.why = why;
    }
    if let Some(resulting_behavior) = non_empty_trimmed(translation.resulting_behavior.as_deref()) {
        guidance.resulting_behavior = Some(resulting_behavior);
    }
}

fn apply_change_explanation_translation(
    explanation: &mut ChangeExplanation,
    translation: &RawChangeExplanationTranslation,
) {
    if let Some(title) = non_empty_trimmed(translation.title.as_deref()) {
        explanation.title = title;
    }
    if let Some(what) = non_empty_trimmed(translation.what.as_deref()) {
        explanation.what = what;
    }
    if let Some(why) = non_empty_trimmed(translation.why.as_deref()) {
        explanation.why = why;
    }
    if let Some(resulting_behavior) = non_empty_trimmed(translation.resulting_behavior.as_deref()) {
        explanation.resulting_behavior = resulting_behavior;
    }
}

#[allow(clippy::too_many_arguments)]
fn build_course_with_checks(
    manifest: RawCourseManifest,
    markdown: &str,
    base_markdown: Option<&str>,
    checks_by_chapter: HashMap<String, ChapterChecksOverlay>,
    source: CourseSource,
    entry_markdown_path: Option<String>,
    is_builtin: bool,
    locale: Locale,
) -> Result<(LoadedCourse, super::ChapterReferences), DomainError> {
    if markdown.len() > MAX_MARKDOWN_BYTES {
        return Err(DomainError::new(ErrorCode::CourseMarkdownTooLarge)
            .with_detail("maxMb", "5")
            .with_detail("actualBytes", markdown.len().to_string()));
    }

    let manifest_translation = manifest.translations.get(locale.code());
    let mut chapter_hints = Vec::with_capacity(manifest.chapters.len());
    let mut base_chapter_hints = if base_markdown.is_some() {
        Some(Vec::with_capacity(manifest.chapters.len()))
    } else {
        None
    };
    let mut declared_chapter_ids = HashSet::with_capacity(manifest.chapters.len());
    for (chapter_index, raw_ch) in manifest.chapters.into_iter().enumerate() {
        let chapter_id = raw_ch.chapter_id.trim().to_string();
        if chapter_id.is_empty() {
            return Err(DomainError::new(ErrorCode::CourseManifestInvalid)
                .with_detail("reasonCode", "EMPTY_CHAPTER_ID")
                .with_detail("field", format!("chapters[{chapter_index}].chapterId")));
        }
        declared_chapter_ids.insert(chapter_id.clone());
        let chapter_translation = manifest_translation.and_then(|tr| tr.chapters.get(&chapter_id));
        let kind = match raw_ch.kind.as_deref().map(str::trim) {
            None | Some("") => None,
            Some("guide") => Some(ChapterKind::Guide),
            Some("exercise") => Some(ChapterKind::Exercise),
            Some(other) => {
                return Err(DomainError::new(ErrorCode::CourseManifestInvalid)
                    .with_detail("reasonCode", "UNSUPPORTED_CHAPTER_KIND")
                    .with_detail("value", other.to_string()));
            }
        };
        let mut guidance = raw_ch
            .guidance
            .map(|raw| validate_guidance(raw, &format!("chapters[{chapter_index}].guidance")))
            .transpose()?;
        if let (Some(guidance), Some(g_tr)) = (
            guidance.as_mut(),
            chapter_translation.and_then(|tr| tr.guidance.as_ref()),
        ) {
            apply_guidance_translation(guidance, g_tr);
        }
        let mut change_explanations = validate_change_explanations(
            raw_ch.change_explanations,
            &format!("chapters[{chapter_index}].changeExplanations"),
            guidance.is_some(),
        )?;
        if let Some(explanations_tr) = chapter_translation.map(|tr| &tr.change_explanations) {
            for explanation in &mut change_explanations {
                if let Some(tr) = explanations_tr.get(&explanation.id) {
                    apply_change_explanation_translation(explanation, tr);
                }
            }
        }
        let heading_prefix = raw_ch
            .matcher
            .as_ref()
            .and_then(|m| m.heading_prefix.clone());
        let heading_exact = raw_ch
            .matcher
            .as_ref()
            .and_then(|m| m.heading_exact.clone());
        let anchor = raw_ch.matcher.as_ref().and_then(|m| m.anchor.clone());
        if let Some(base_hints) = base_chapter_hints.as_mut() {
            base_hints.push(ManifestChapterHint {
                chapter_id: chapter_id.clone(),
                title: raw_ch.title.clone(),
                kind,
                heading_prefix: heading_prefix.clone(),
                heading_exact: heading_exact.clone(),
                anchor: anchor.clone(),
                default_cwd: raw_ch.default_cwd.clone(),
                entry_file: raw_ch.entry_file.clone(),
                guidance: None,
                change_explanations: Vec::new(),
            });
        }
        let title = chapter_translation
            .and_then(|tr| non_empty_trimmed(tr.title.as_deref()))
            .or(raw_ch.title);
        chapter_hints.push(ManifestChapterHint {
            chapter_id,
            title,
            kind,
            heading_prefix,
            heading_exact,
            anchor,
            default_cwd: raw_ch.default_cwd,
            entry_file: raw_ch.entry_file,
            guidance,
            change_explanations,
        });
    }
    if let Some(tr) = manifest_translation {
        for (chapter_id, chapter_tr) in &tr.chapters {
            let trimmed_id = chapter_id.trim();
            if trimmed_id.is_empty() || declared_chapter_ids.contains(trimmed_id) {
                continue;
            }
            if let Some(title) = non_empty_trimmed(chapter_tr.title.as_deref()) {
                chapter_hints.push(ManifestChapterHint {
                    chapter_id: trimmed_id.to_string(),
                    title: Some(title),
                    kind: None,
                    heading_prefix: None,
                    heading_exact: None,
                    anchor: Some(trimmed_id.to_string()),
                    default_cwd: None,
                    entry_file: None,
                    guidance: None,
                    change_explanations: Vec::new(),
                });
            }
        }
    }

    let overlay = ParseOverlay {
        has_pack_metadata: true,
        chapter_hints,
        checks_by_chapter,
    };

    let mut parsed = parse_markdown_course(markdown, &overlay);
    if let (Some(base_md), Some(base_hints)) = (base_markdown, base_chapter_hints)
        && base_md.len() <= MAX_MARKDOWN_BYTES
    {
        let base_overlay = ParseOverlay {
            has_pack_metadata: true,
            chapter_hints: base_hints,
            checks_by_chapter: HashMap::new(),
        };
        let base_parsed = parse_markdown_course(base_md, &base_overlay);
        crate::workspace::command_cwd::align_localized_command_keys(
            &mut parsed.chapters,
            &base_parsed.chapters,
        );
    }
    let language = match manifest.language.as_deref() {
        Some(raw_lang) => Some(CourseLanguage::from_token(raw_lang).ok_or_else(|| {
            DomainError::new(ErrorCode::CourseManifestInvalid)
                .with_detail("reasonCode", "UNSUPPORTED_LANGUAGE")
                .with_detail("value", raw_lang.trim().to_string())
        })?),
        None => parsed.inferred_language,
    };

    let total_exercises = parsed
        .chapters
        .iter()
        .filter(|ch| ch.kind == ChapterKind::Exercise)
        .count() as u32;

    let title = manifest_translation
        .and_then(|tr| non_empty_trimmed(tr.title.as_deref()))
        .unwrap_or_else(|| manifest.title.trim().to_string());
    let description = manifest_translation
        .and_then(|tr| non_empty_trimmed(tr.description.as_deref()))
        .unwrap_or_else(|| manifest.description.trim().to_string());

    Ok((
        LoadedCourse {
            course_id: manifest.course_id.trim().to_string(),
            title,
            description,
            language,
            version: manifest.version,
            author: manifest.author,
            dependencies: manifest.dependencies,
            source,
            entry_markdown_path,
            is_builtin,
            trusted: is_builtin,
            intro_html: parsed.intro_html,
            total_exercises,
            chapters: parsed.chapters,
        },
        parsed.references,
    ))
}

pub(crate) fn parse_manifest_bytes(bytes: &[u8]) -> Result<RawCourseManifest, DomainError> {
    let manifest: RawCourseManifest = serde_json::from_slice(bytes)
        .map_err(|error| json_diagnostic(ErrorCode::CourseManifestInvalid, error))?;
    if manifest.schema_version.trim() != SUPPORTED_PACK_SCHEMA_VERSION {
        return Err(DomainError::new(ErrorCode::CourseManifestInvalid)
            .with_detail("reasonCode", "UNSUPPORTED_SCHEMA_VERSION")
            .with_detail("schemaVersion", manifest.schema_version));
    }
    if manifest.course_id.trim().is_empty() || manifest.title.trim().is_empty() {
        return Err(DomainError::new(ErrorCode::CourseManifestInvalid)
            .with_detail("reasonCode", "EMPTY_REQUIRED_FIELD"));
    }
    Ok(manifest)
}

fn parse_checks_bytes(
    bytes: &[u8],
    validate_kind_fields: bool,
    locale: Locale,
) -> Result<HashMap<String, ChapterChecksOverlay>, DomainError> {
    let raw: RawChecksFile = serde_json::from_slice(bytes)
        .map_err(|error| json_diagnostic(ErrorCode::CourseChecksInvalid, error))?;
    if raw.schema_version.trim() != SUPPORTED_PACK_SCHEMA_VERSION {
        return Err(DomainError::new(ErrorCode::CourseChecksInvalid)
            .with_detail("reasonCode", "UNSUPPORTED_SCHEMA_VERSION")
            .with_detail("schemaVersion", raw.schema_version)
            .with_detail("field", "schemaVersion"));
    }

    let checks_translation = raw.translations.get(locale.code());
    let mut map = HashMap::new();
    for (chapter_index, ch) in raw.chapters.into_iter().enumerate() {
        let chapter_id = ch.chapter_id.trim().to_string();
        if chapter_id.is_empty() {
            return Err(DomainError::new(ErrorCode::CourseChecksInvalid)
                .with_detail("reasonCode", "EMPTY_CHAPTER_ID")
                .with_detail("field", format!("chapters[{chapter_index}].chapterId")));
        }
        if map.contains_key(&chapter_id) {
            return Err(check_field_error(
                "DUPLICATE_ID",
                format!("chapters[{chapter_index}].chapterId"),
            ));
        }
        let requires_daemon = ch.requires_daemon.map(|d| DaemonRequirement {
            label: d.label,
            port: d.port,
            service_key: d.service_key,
        });

        let chapter_check_titles = checks_translation.and_then(|tr| tr.chapters.get(&chapter_id));
        let mut checks = Vec::with_capacity(ch.checks.len());
        let mut ids = HashSet::new();
        for (check_index, c) in ch.checks.into_iter().enumerate() {
            let field =
                |name: &str| format!("chapters[{chapter_index}].checks[{check_index}].{name}");
            if c.id.trim().is_empty() {
                return Err(check_field_error("EMPTY_REQUIRED_FIELD", field("id")));
            }
            if !ids.insert(c.id.trim().to_owned()) {
                return Err(check_field_error("DUPLICATE_ID", field("id")));
            }
            if c.title.trim().is_empty() {
                return Err(check_field_error("EMPTY_REQUIRED_FIELD", field("title")));
            }
            let kind = match c.check_type.trim() {
                "http_assert" => CheckKind::HttpAssert,
                "command_test" => CheckKind::CommandTest,
                "test_suite" => CheckKind::TestSuite,
                "self_check" => CheckKind::SelfCheck,
                other => {
                    return Err(check_field_error("UNSUPPORTED_CHECK_TYPE", field("type"))
                        .with_detail("value", other));
                }
            };
            let url = c
                .request
                .as_ref()
                .and_then(|request| request.url.as_deref());
            if validate_kind_fields {
                let empty = |value: Option<&str>| value.is_none_or(|value| value.trim().is_empty());
                let missing = match kind {
                    CheckKind::CommandTest if empty(c.command.as_deref()) => Some("command"),
                    CheckKind::HttpAssert if empty(url) => Some("request.url"),
                    _ => None,
                };
                if let Some(missing) = missing {
                    return Err(check_field_error("EMPTY_REQUIRED_FIELD", field(missing)));
                }
            }
            if c.timeout_sec.is_some_and(|v| v == 0 || v > 600) {
                return Err(check_field_error("INVALID_TIMEOUT", field("timeoutSec")));
            }
            let required = c.required.unwrap_or(kind != CheckKind::SelfCheck);
            let title = chapter_check_titles
                .and_then(|titles| non_empty_trimmed(titles.get(c.id.trim()).map(String::as_str)))
                .unwrap_or(c.title);
            checks.push(CourseCheckSpec {
                id: c.id,
                title,
                kind,
                required,
                cwd: c.cwd,
                command: c.command,
                method: c.request.as_ref().and_then(|r| r.method.clone()),
                url: c.request.as_ref().and_then(|r| r.url.clone()),
                headers: c
                    .request
                    .as_ref()
                    .map(|r| r.headers.clone())
                    .unwrap_or_default(),
                body: c.request.as_ref().and_then(|r| r.body.clone()),
                expect: c.expect,
                timeout_sec: c.timeout_sec,
                expect_exit_code: c.expect_exit_code,
                forbid_output: c.forbid_output,
                require_tests: c.require_tests,
            });
        }

        map.insert(
            chapter_id,
            ChapterChecksOverlay {
                requires_daemon,
                checks,
            },
        );
    }
    Ok(map)
}

fn manifest_field_error(reason: &str, field: String) -> DomainError {
    DomainError::new(ErrorCode::CourseManifestInvalid)
        .with_detail("reasonCode", reason)
        .with_detail("field", field)
}

fn require_non_empty(value: &str, field: String) -> Result<String, DomainError> {
    let trimmed = value.trim();
    if trimmed.is_empty() {
        return Err(manifest_field_error("EMPTY_REQUIRED_FIELD", field));
    }
    Ok(trimmed.to_string())
}

fn validate_reference_range(
    raw: RawReferenceCodeRange,
    prefix: &str,
) -> Result<ReferenceCodeRange, DomainError> {
    let file_field = format!("{prefix}.file");
    let raw_file = raw.file.trim();
    if raw_file.is_empty() || raw_file.contains(['\\', ':', '\0']) {
        return Err(manifest_field_error("INVALID_REFERENCE_PATH", file_field));
    }
    let path = Path::new(raw_file);
    if path.is_absolute() {
        return Err(manifest_field_error("INVALID_REFERENCE_PATH", file_field));
    }
    let mut parts = Vec::new();
    for component in path.components() {
        match component {
            Component::CurDir => {}
            Component::Normal(part) => {
                let text = part.to_str().ok_or_else(|| {
                    manifest_field_error("INVALID_REFERENCE_PATH", file_field.clone())
                })?;
                if text.eq_ignore_ascii_case(".codelab") || text.eq_ignore_ascii_case(".git") {
                    return Err(manifest_field_error("INVALID_REFERENCE_PATH", file_field));
                }
                parts.push(text);
            }
            Component::ParentDir | Component::RootDir | Component::Prefix(_) => {
                return Err(manifest_field_error("INVALID_REFERENCE_PATH", file_field));
            }
        }
    }
    if parts.is_empty() {
        return Err(manifest_field_error("INVALID_REFERENCE_PATH", file_field));
    }
    if raw.start_line == 0 || raw.end_line < raw.start_line {
        return Err(manifest_field_error(
            "INVALID_LINE_RANGE",
            format!("{prefix}.startLine"),
        ));
    }
    Ok(ReferenceCodeRange {
        file: parts.join("/"),
        start_line: raw.start_line,
        end_line: raw.end_line,
    })
}

fn validate_guidance(
    raw: RawExerciseGuidance,
    prefix: &str,
) -> Result<ExerciseGuidance, DomainError> {
    let objective = require_non_empty(&raw.objective, format!("{prefix}.objective"))?;
    let instruction = require_non_empty(&raw.instruction, format!("{prefix}.instruction"))?;
    let target = validate_reference_range(raw.target, &format!("{prefix}.target"))?;
    let what = require_non_empty(&raw.what, format!("{prefix}.what"))?;
    let why = require_non_empty(&raw.why, format!("{prefix}.why"))?;
    let resulting_behavior = raw
        .resulting_behavior
        .map(|text| text.trim().to_string())
        .filter(|text| !text.is_empty());
    Ok(ExerciseGuidance {
        objective,
        instruction,
        target,
        what,
        why,
        resulting_behavior,
    })
}

fn validate_change_explanations(
    raw_items: Vec<RawChangeExplanation>,
    prefix: &str,
    has_guidance: bool,
) -> Result<Vec<ChangeExplanation>, DomainError> {
    let mut ids = HashSet::new();
    if has_guidance {
        ids.insert("guidance".to_string());
    }
    let mut out = Vec::with_capacity(raw_items.len());
    for (index, raw) in raw_items.into_iter().enumerate() {
        let item_prefix = format!("{prefix}[{index}]");
        let id = require_non_empty(&raw.id, format!("{item_prefix}.id"))?;
        if !ids.insert(id.clone()) {
            return Err(manifest_field_error(
                "DUPLICATE_ID",
                format!("{item_prefix}.id"),
            ));
        }
        let title = require_non_empty(&raw.title, format!("{item_prefix}.title"))?;
        let target = validate_reference_range(raw.target, &format!("{item_prefix}.target"))?;
        let what = require_non_empty(&raw.what, format!("{item_prefix}.what"))?;
        let why = require_non_empty(&raw.why, format!("{item_prefix}.why"))?;
        let resulting_behavior = require_non_empty(
            &raw.resulting_behavior,
            format!("{item_prefix}.resultingBehavior"),
        )?;
        out.push(ChangeExplanation {
            id,
            title,
            target,
            what,
            why,
            resulting_behavior,
        });
    }
    Ok(out)
}

fn check_field_error(reason: &str, field: String) -> DomainError {
    DomainError::new(ErrorCode::CourseChecksInvalid)
        .with_detail("reasonCode", reason)
        .with_detail("field", field)
}

fn json_diagnostic(code: ErrorCode, error: serde_json::Error) -> DomainError {
    let reason = if error.is_data() {
        "INVALID_STRUCTURE"
    } else {
        "INVALID_JSON"
    };
    DomainError::new(code)
        .with_detail("reasonCode", reason)
        .with_detail("line", error.line().to_string())
        .with_detail("column", error.column().to_string())
}

fn read_pack_bytes(
    path: &Path,
    name: &str,
    edits: &HashMap<PathBuf, String>,
    code: ErrorCode,
    reason: &str,
) -> Result<Vec<u8>, DomainError> {
    if let Some(text) = edits.get(path) {
        return Ok(text.as_bytes().to_vec());
    }
    read_course_file(path).map_err(|_| {
        DomainError::new(code)
            .with_detail("reasonCode", reason)
            .with_detail("path", name)
    })
}

fn resolve_existing_path(raw_path: &str) -> Result<PathBuf, DomainError> {
    let trimmed = raw_path.trim();
    if trimmed.is_empty() {
        return Err(DomainError::new(ErrorCode::CoursePathInvalid)
            .with_detail("path", raw_path.to_string()));
    }
    let path = Path::new(trimmed);
    if !path.is_absolute() {
        return Err(
            DomainError::new(ErrorCode::CoursePathInvalid).with_detail("path", trimmed.to_string())
        );
    }
    if !path.exists() {
        return Err(
            DomainError::new(ErrorCode::CourseNotFound).with_detail("source", trimmed.to_string())
        );
    }
    fs::canonicalize(path).map_err(|_| {
        DomainError::new(ErrorCode::CoursePathInvalid).with_detail("path", trimmed.to_string())
    })
}

fn resolve_contained_file(
    canonical_root: &Path,
    relative_file: &str,
) -> Result<PathBuf, DomainError> {
    let rel = Path::new(relative_file.trim());
    if relative_file.trim().is_empty() || rel.is_absolute() {
        return Err(DomainError::new(ErrorCode::CoursePathInvalid)
            .with_detail("path", relative_file.to_string()));
    }
    for comp in rel.components() {
        if matches!(
            comp,
            Component::ParentDir | Component::RootDir | Component::Prefix(_)
        ) {
            return Err(DomainError::new(ErrorCode::CoursePathInvalid)
                .with_detail("path", relative_file.to_string()));
        }
    }
    let joined = canonical_root.join(rel);
    let is_symlink = joined.is_symlink();
    if !joined.exists() && !is_symlink {
        return Err(DomainError::new(ErrorCode::CourseNotFound)
            .with_detail("source", relative_file.to_string()));
    }
    let canonical_target = fs::canonicalize(&joined).map_err(|_| {
        DomainError::new(ErrorCode::CoursePathInvalid)
            .with_detail("path", relative_file.to_string())
    })?;
    if !canonical_target.starts_with(canonical_root) || !canonical_target.is_file() {
        return Err(DomainError::new(ErrorCode::CoursePathInvalid)
            .with_detail("path", relative_file.to_string()));
    }
    Ok(canonical_target)
}

fn read_course_file(path: &Path) -> io::Result<Vec<u8>> {
    let mut bytes = Vec::new();
    open_canonical_file(path)?
        .take((MAX_MARKDOWN_BYTES + 1) as u64)
        .read_to_end(&mut bytes)?;
    if bytes.len() > MAX_MARKDOWN_BYTES {
        return Err(io::Error::from(io::ErrorKind::InvalidData));
    }
    Ok(bytes)
}

fn read_bounded_markdown(path: &Path) -> Result<String, DomainError> {
    let invalid = || {
        DomainError::new(ErrorCode::CourseMarkdownInvalid)
            .with_detail("path", path.to_string_lossy().into_owned())
    };
    let too_large = |len: u64| {
        DomainError::new(ErrorCode::CourseMarkdownTooLarge)
            .with_detail("maxMb", "5")
            .with_detail("actualBytes", len.to_string())
    };
    let file = open_canonical_file(path).map_err(|_| invalid())?;
    let size = file.metadata().map_err(|_| invalid())?.len();
    if size > MAX_MARKDOWN_BYTES as u64 {
        return Err(too_large(size));
    }

    let mut bytes = Vec::new();
    file.take((MAX_MARKDOWN_BYTES + 1) as u64)
        .read_to_end(&mut bytes)
        .map_err(|_| invalid())?;
    if bytes.len() > MAX_MARKDOWN_BYTES {
        return Err(too_large(bytes.len() as u64));
    }
    String::from_utf8(bytes).map_err(|_| invalid())
}
