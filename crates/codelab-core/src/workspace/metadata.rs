use std::sync::Arc;

use cap_fs_ext::DirExt;
use cap_std::fs::Dir;
use serde::{Deserialize, Serialize};

use super::command_cwd::{CommandCwds, valid_cwds};
use super::metrics::WorkspaceMetrics;
use super::paths::{METADATA_DIR, WorkspacePaths};
use super::progress::{Progress, ProgressCourse};
use crate::course::{CourseSource, LoadedCourse, Starter, git_pack};
use crate::storage::JsonStore;
use crate::tutor::TutorHistory;
use crate::{DomainError, ErrorCode, StorageRecoveryNotice, StoreKind};

#[derive(Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct Binding {
    pub course_id: String,
    pub source: CourseSource,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub git_starter_snapshot: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub last_chapter_id: Option<String>,
}

pub(super) struct WorkspaceMetadata {
    pub recovery_notices: Vec<StorageRecoveryNotice>,
    pub completed_exercises: u32,
    pub binding: Binding,
    pub binding_store: JsonStore<Binding>,
    pub progress: Progress,
    pub progress_course: ProgressCourse,
    pub progress_store: JsonStore<Progress>,
    pub metrics: WorkspaceMetrics,
    pub metrics_store: JsonStore<WorkspaceMetrics>,
    pub tutor_history: TutorHistory,
    pub tutor_history_store: JsonStore<TutorHistory>,
    pub command_cwds: CommandCwds,
    pub git_starter_snapshot: Option<String>,
}

impl WorkspaceMetadata {
    pub fn bind(
        paths: &WorkspacePaths,
        course: &LoadedCourse,
        starter: Option<&Starter>,
    ) -> Result<Self, DomainError> {
        let is_empty = paths
            .dir
            .entries()
            .and_then(|mut entries| entries.next().transpose())
            .map_err(|err| metadata_error(ErrorCode::StorageReadFailed, err))?
            .is_none();

        let (dir, created) = metadata_dir(&paths.dir)?;
        let result = Self::load(paths, course, starter, is_empty, Arc::new(dir));
        // An invalid Starter can be fixed and retried when this directory was empty.
        if result.is_err() && created {
            let _ = paths.dir.remove_dir(METADATA_DIR);
        }
        result
    }

    fn load(
        paths: &WorkspacePaths,
        course: &LoadedCourse,
        starter: Option<&Starter>,
        is_empty: bool,
        dir: Arc<Dir>,
    ) -> Result<Self, DomainError> {
        let location = paths.root.join(METADATA_DIR);
        let binding_store = JsonStore::new(&location, "workspace.json", StoreKind::Workspace)
            .scoped(Arc::clone(&dir));
        let progress_store = JsonStore::new(&location, "progress.json", StoreKind::Progress)
            .scoped(Arc::clone(&dir));
        let metrics_store =
            JsonStore::new(&location, "metrics.json", StoreKind::Metrics).scoped(Arc::clone(&dir));
        let tutor_history_store =
            JsonStore::new(&location, "tutor-history.json", StoreKind::TutorHistory)
                .scoped(Arc::clone(&dir));

        let command_cwd_store =
            JsonStore::new(&location, "command-cwds.json", StoreKind::Workspace)
                .scoped(Arc::clone(&dir));
        let mut bound = Binding {
            course_id: course.course_id.clone(),
            source: course.source.clone(),
            git_starter_snapshot: None,
            last_chapter_id: None,
        };
        let binding = binding_store.load_or_recover_with(
            Binding {
                course_id: bound.course_id.clone(),
                source: bound.source.clone(),
                git_starter_snapshot: None,
                last_chapter_id: None,
            },
            |binding| {
                !binding.course_id.trim().is_empty()
                    && valid_source(&binding.source)
                    && binding.git_starter_snapshot.as_deref().is_none_or(|key| {
                        matches!(binding.source, CourseSource::GitPack { .. })
                            && git_pack::valid_snapshot_key(key)
                    })
            },
        )?;
        if binding.value.source != bound.source {
            return Err(DomainError::new(ErrorCode::WorkspaceBoundToAnotherCourse));
        }
        if matches!(bound.source, CourseSource::GitPack { .. }) {
            bound.git_starter_snapshot = binding
                .value
                .git_starter_snapshot
                .or_else(|| git_pack::snapshot_key(starter).map(str::to_owned));
        }
        bound.last_chapter_id = binding
            .value
            .last_chapter_id
            .filter(|chapter_id| !chapter_id.trim().is_empty());
        let mut progress =
            progress_store.load_or_recover(|progress: &Progress| progress.valid())?;
        if progress.value.recover_interrupted() {
            progress_store.save_atomic(&progress.value)?;
        }
        let command_cwds = command_cwd_store.load_or_recover(valid_cwds)?;
        let mut metrics =
            metrics_store.load_or_recover(|metrics: &WorkspaceMetrics| metrics.is_valid())?;
        metrics.value.normalize_legacy();
        let mut tutor_history =
            tutor_history_store.load_or_recover(|history: &TutorHistory| history.is_valid())?;
        if tutor_history.value.recover_interrupted() {
            tutor_history_store.save_atomic(&tutor_history.value)?;
        }

        if let Some(starter) = starter.filter(|_| is_empty) {
            super::starter::instantiate(starter, &paths.dir, &dir).map_err(|err| {
                DomainError::new(ErrorCode::WorkspaceStarterFailed)
                    .with_detail("reason", err.to_string())
            })?;
        }

        binding_store.save_atomic(&bound)?;
        if !dir
            .try_exists("progress.json")
            .map_err(|err| metadata_error(ErrorCode::StorageReadFailed, err))?
        {
            progress_store.save_atomic(&progress.value)?;
        }
        if !dir
            .try_exists("metrics.json")
            .map_err(|err| metadata_error(ErrorCode::StorageReadFailed, err))?
        {
            metrics_store.save_atomic(&metrics.value)?;
        }

        let progress_course = ProgressCourse::from_course(course);
        let completed_exercises = progress.value.completed_for(&progress_course);
        let git_starter_snapshot = bound.git_starter_snapshot.clone();
        Ok(Self {
            recovery_notices: [
                binding.recovery,
                progress.recovery,
                metrics.recovery,
                command_cwds.recovery,
                tutor_history.recovery,
            ]
            .into_iter()
            .flatten()
            .collect(),
            completed_exercises,
            binding: bound,
            binding_store,
            progress: progress.value,
            progress_course,
            progress_store,
            metrics: metrics.value,
            metrics_store,
            tutor_history: tutor_history.value,
            tutor_history_store,
            git_starter_snapshot,
            command_cwds: CommandCwds {
                store: command_cwd_store,
                values: command_cwds.value,
            },
        })
    }
}

fn valid_source(source: &CourseSource) -> bool {
    match source {
        CourseSource::Builtin { course_id } => !course_id.trim().is_empty(),
        CourseSource::GitPack { url } => {
            crate::course::git_pack::normalize_git_url(url).as_ref() == Some(url)
        }
        CourseSource::LocalMarkdown { path } | CourseSource::LocalPack { path } => {
            std::path::Path::new(path).is_absolute()
        }
    }
}

fn metadata_dir(root: &Dir) -> Result<(Dir, bool), DomainError> {
    let created = match root.create_dir(METADATA_DIR) {
        Ok(()) => true,
        Err(error) if error.kind() == std::io::ErrorKind::AlreadyExists => false,
        Err(error) => return Err(metadata_error(ErrorCode::StorageWriteFailed, error)),
    };
    root.open_dir_nofollow(METADATA_DIR)
        .map(|dir| (dir, created))
        .map_err(|error| metadata_error(ErrorCode::StorageReadFailed, error))
}

fn metadata_error(code: ErrorCode, error: std::io::Error) -> DomainError {
    DomainError::new(code)
        .with_detail("store", "workspace")
        .with_detail("reason", error.to_string())
}
