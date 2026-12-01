use std::collections::BTreeMap;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

use super::model::{WorkspaceFile, WorkspaceFileContents};
use super::paths::{WorkspacePaths, is_ignored, relative_path, wire_path};
use super::reader::{SnapshotDir, decode_text, invalid_course_path};
use super::starter::checked_relative;
use crate::course::{
    Chapter, ChapterReferences, CourseSource, LoadedCourse, ReferenceCodeRange, Starter,
    builtin_solution,
};
use crate::{DomainError, ErrorCode};

const MAX_LCS_CELLS: usize = 4_000_000;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReferenceRangeAssociation {
    pub id: String,
    pub reference_start_line: u32,
    pub reference_end_line: u32,
    pub workspace_start_line: u32,
    pub workspace_end_line: u32,
    pub overlaps_diff: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceComparison {
    pub current: WorkspaceFile,
    pub proposed: String,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub range_associations: Vec<ReferenceRangeAssociation>,
}

impl WorkspacePaths {
    pub(crate) fn preview_chapter(
        &self,
        course: &LoadedCourse,
        starter: Option<&Starter>,
        references: &ChapterReferences,
        chapter_id: &str,
    ) -> Result<Vec<WorkspaceComparison>, DomainError> {
        let chapter = course
            .chapters
            .iter()
            .find(|chapter| chapter.chapter_id == chapter_id)
            .ok_or_else(|| {
                DomainError::new(ErrorCode::CourseNotFound).with_detail("source", chapter_id)
            })?;
        let mut comparisons = if let CourseSource::Builtin { course_id } = &course.source
            && let Some(files) = builtin_solution(course_id, chapter_id)
        {
            files
                .iter()
                .map(|(path, bytes)| self.compare_bytes(path, bytes))
                .collect::<Result<Vec<_>, _>>()?
        } else if let Some(Starter::Local { root, .. }) = starter {
            let chapter_dir = relative_path(Path::new(&chapter.chapter_id))
                .ok()
                .filter(|path| path.components().count() == 1 && path.as_os_str() == chapter_id)
                .ok_or_else(|| invalid_course_path(chapter_id))?;
            let directory = Path::new("solutions").join(chapter_dir);
            if let Some(snapshot) = SnapshotDir::open_optional(root, &directory, chapter_id)? {
                snapshot
                    .list_all_files()?
                    .into_iter()
                    .map(|path| {
                        let name = wire_path(&path).map_err(|_| invalid_course_path(chapter_id))?;
                        self.compare_snapshot_file(&snapshot, &name)
                    })
                    .collect::<Result<Vec<_>, _>>()?
            } else {
                self.compare_markdown_references(references, chapter_id)?
            }
        } else {
            self.compare_markdown_references(references, chapter_id)?
        };
        for comparison in &mut comparisons {
            comparison.range_associations = associate_chapter_ranges(chapter, comparison);
        }
        Ok(comparisons)
    }

    fn compare_markdown_references(
        &self,
        references: &ChapterReferences,
        chapter_id: &str,
    ) -> Result<Vec<WorkspaceComparison>, DomainError> {
        let mut files = BTreeMap::new();
        for (raw, text) in references.get(chapter_id).into_iter().flatten() {
            let path = relative_path(Path::new(raw)).map_err(|_| invalid_course_path(raw))?;
            let name = wire_path(&path).map_err(|_| invalid_course_path(raw))?;
            if name.is_empty() || raw.contains(['\\', ':']) || files.insert(name, text).is_some() {
                return Err(invalid_course_path(raw));
            }
        }
        files
            .into_iter()
            .map(|(path, text)| self.compare_bytes(&path, text.as_bytes()))
            .collect()
    }

    pub(crate) fn list_starter(
        &self,
        starter: Option<&Starter>,
    ) -> Result<Vec<String>, DomainError> {
        let files = match starter {
            Some(Starter::Builtin(entries)) => entries
                .iter()
                .map(|(path, _)| PathBuf::from(path))
                .filter(|path| !is_ignored(path))
                .collect(),
            Some(Starter::Local { root, directory }) => {
                let Some(starter) = open_starter(root, directory)? else {
                    return Ok(Vec::new());
                };
                starter.list_visible_files()?
            }
            None => return Ok(Vec::new()),
        };

        let mut paths = files
            .iter()
            .filter(|path| self.validate(path).is_ok())
            .map(|path| wire_path(path).map_err(|_| invalid_course_path(&path.to_string_lossy())))
            .collect::<Result<Vec<_>, _>>()?;
        paths.sort();
        Ok(paths)
    }

    pub(crate) fn preview_starter(
        &self,
        starter: Option<&Starter>,
        raw: &str,
    ) -> Result<WorkspaceComparison, DomainError> {
        let target = relative_path(Path::new(raw))
            .and_then(|path| {
                self.validate(&path)?;
                Ok(path)
            })
            .map_err(|_| {
                DomainError::new(ErrorCode::WorkspacePathOutsideRoot).with_detail("path", raw)
            })?;
        let name = wire_path(&target).map_err(|_| invalid_course_path(raw))?;
        let missing =
            || DomainError::new(ErrorCode::WorkspaceFileNotFound).with_detail("path", raw);
        match starter {
            Some(Starter::Builtin(entries)) => {
                let (_, bytes) = entries
                    .iter()
                    .find(|(path, _)| *path == name)
                    .ok_or_else(missing)?;
                self.compare_bytes(&name, bytes)
            }
            Some(Starter::Local { root, directory }) => {
                let starter = open_starter(root, directory)?.ok_or_else(missing)?;
                self.compare_snapshot_file(&starter, &name)
            }
            None => Err(missing()),
        }
    }

    fn compare_bytes(
        &self,
        path: &str,
        proposed: &[u8],
    ) -> Result<WorkspaceComparison, DomainError> {
        let proposed = decode_text(proposed, path)?;
        let current = self.read_comparison_target(path)?;
        Ok(WorkspaceComparison {
            current,
            proposed,
            range_associations: Vec::new(),
        })
    }

    fn compare_snapshot_file(
        &self,
        snapshot: &SnapshotDir,
        path: &str,
    ) -> Result<WorkspaceComparison, DomainError> {
        let proposed = snapshot.read_text(path)?;
        let current = self.read_comparison_target(path)?;
        Ok(WorkspaceComparison {
            current,
            proposed,
            range_associations: Vec::new(),
        })
    }
}

fn open_starter(root: &Path, directory: &str) -> Result<Option<SnapshotDir>, DomainError> {
    let path =
        checked_relative(Path::new(directory)).map_err(|_| invalid_course_path(directory))?;
    SnapshotDir::open_optional(root, &path, directory)
}

#[derive(Debug, Clone, Copy)]
struct ChangedHunk {
    ws_start: u32,
    ws_end: u32,
    ref_start: u32,
    ref_end: u32,
}

fn associate_chapter_ranges(
    chapter: &Chapter,
    comparison: &WorkspaceComparison,
) -> Vec<ReferenceRangeAssociation> {
    let path = comparison.current.path.as_str();
    let mut targets: Vec<(&str, &ReferenceCodeRange)> = Vec::new();
    if let Some(guidance) = &chapter.guidance
        && guidance.target.file == path
    {
        targets.push(("guidance", &guidance.target));
    }
    for explanation in &chapter.change_explanations {
        if explanation.target.file == path {
            targets.push((explanation.id.as_str(), &explanation.target));
        }
    }
    if targets.is_empty() {
        return Vec::new();
    }

    let ref_lines: Vec<&str> = comparison.proposed.lines().collect();
    let ref_len = ref_lines.len();
    if ref_len == 0 {
        return Vec::new();
    }

    let workspace_text = match &comparison.current.contents {
        WorkspaceFileContents::Text { text } => Some(text.as_str()),
        WorkspaceFileContents::Missing => None,
        WorkspaceFileContents::Binary | WorkspaceFileContents::TooLarge => return Vec::new(),
    };

    let Some(workspace_text) = workspace_text else {
        return targets
            .into_iter()
            .filter_map(|(id, target)| {
                if target.start_line == 0
                    || target.end_line < target.start_line
                    || target.end_line as usize > ref_len
                {
                    return None;
                }
                Some(ReferenceRangeAssociation {
                    id: id.to_string(),
                    reference_start_line: target.start_line,
                    reference_end_line: target.end_line,
                    workspace_start_line: target.start_line,
                    workspace_end_line: target.end_line,
                    overlaps_diff: true,
                })
            })
            .collect();
    };

    let ws_lines: Vec<&str> = workspace_text.lines().collect();
    let ws_len = ws_lines.len();
    if ws_len == 0 {
        return targets
            .into_iter()
            .filter_map(|(id, target)| {
                if target.start_line == 0
                    || target.end_line < target.start_line
                    || target.end_line as usize > ref_len
                {
                    return None;
                }
                Some(ReferenceRangeAssociation {
                    id: id.to_string(),
                    reference_start_line: target.start_line,
                    reference_end_line: target.end_line,
                    workspace_start_line: 1,
                    workspace_end_line: 1,
                    overlaps_diff: true,
                })
            })
            .collect();
    }

    let (ref_to_ws, hunks) = align_lines(&ws_lines, &ref_lines);
    let max_ws_line = ws_len as u32;

    targets
        .into_iter()
        .filter_map(|(id, target)| {
            if target.start_line == 0
                || target.end_line < target.start_line
                || target.end_line as usize > ref_len
            {
                return None;
            }
            let overlapping: Vec<ChangedHunk> = hunks
                .iter()
                .copied()
                .filter(|hunk| {
                    if hunk.ref_start <= hunk.ref_end {
                        hunk.ref_start <= target.end_line && target.start_line <= hunk.ref_end
                    } else {
                        hunk.ref_start > target.start_line && hunk.ref_start <= target.end_line
                    }
                })
                .collect();

            let mut min_ws = u32::MAX;
            let mut max_ws = 0u32;
            for line in target.start_line..=target.end_line {
                if let Some(ws_line) = ref_to_ws[(line - 1) as usize] {
                    min_ws = min_ws.min(ws_line);
                    max_ws = max_ws.max(ws_line);
                }
            }

            if !overlapping.is_empty() {
                for hunk in &overlapping {
                    if hunk.ws_start <= hunk.ws_end {
                        let start = hunk.ws_start.clamp(1, max_ws_line);
                        let end = hunk.ws_end.clamp(start, max_ws_line);
                        min_ws = min_ws.min(start);
                        max_ws = max_ws.max(end);
                    }
                }
                if min_ws > max_ws {
                    for hunk in &overlapping {
                        let start = hunk.ws_start.clamp(1, max_ws_line);
                        min_ws = min_ws.min(start);
                        max_ws = max_ws.max(start);
                    }
                }
                return Some(ReferenceRangeAssociation {
                    id: id.to_string(),
                    reference_start_line: target.start_line,
                    reference_end_line: target.end_line,
                    workspace_start_line: min_ws,
                    workspace_end_line: max_ws.max(min_ws),
                    overlaps_diff: true,
                });
            }

            let (ws_start, ws_end) = if min_ws <= max_ws {
                (min_ws, max_ws)
            } else {
                let start = target.start_line.clamp(1, max_ws_line);
                let end = target.end_line.clamp(start, max_ws_line);
                (start, end)
            };
            Some(ReferenceRangeAssociation {
                id: id.to_string(),
                reference_start_line: target.start_line,
                reference_end_line: target.end_line,
                workspace_start_line: ws_start,
                workspace_end_line: ws_end,
                overlaps_diff: false,
            })
        })
        .collect()
}

fn align_lines(ws: &[&str], reference: &[&str]) -> (Vec<Option<u32>>, Vec<ChangedHunk>) {
    let ws_len = ws.len();
    let ref_len = reference.len();
    if ws_len.saturating_mul(ref_len) > MAX_LCS_CELLS {
        let mut ref_to_ws = vec![None; ref_len];
        let mut hunks = Vec::new();
        if ws != reference {
            hunks.push(ChangedHunk {
                ws_start: 1,
                ws_end: ws_len as u32,
                ref_start: 1,
                ref_end: ref_len as u32,
            });
        } else {
            for (idx, slot) in ref_to_ws.iter_mut().enumerate() {
                *slot = Some((idx + 1) as u32);
            }
        }
        return (ref_to_ws, hunks);
    }

    let cols = ref_len + 1;
    let mut dp = vec![0u32; (ws_len + 1) * cols];
    for r in (0..ws_len).rev() {
        for c in (0..ref_len).rev() {
            dp[r * cols + c] = if ws[r] == reference[c] {
                dp[(r + 1) * cols + (c + 1)] + 1
            } else {
                dp[(r + 1) * cols + c].max(dp[r * cols + (c + 1)])
            };
        }
    }

    let mut ref_to_ws = vec![None; ref_len];
    let mut hunks = Vec::new();
    let mut r = 0usize;
    let mut c = 0usize;
    while r < ws_len || c < ref_len {
        if r < ws_len && c < ref_len && ws[r] == reference[c] {
            ref_to_ws[c] = Some((r + 1) as u32);
            r += 1;
            c += 1;
            continue;
        }
        let ws_start = (r + 1) as u32;
        let ref_start = (c + 1) as u32;
        while (r < ws_len || c < ref_len) && (r == ws_len || c == ref_len || ws[r] != reference[c])
        {
            if c == ref_len || (r < ws_len && dp[(r + 1) * cols + c] >= dp[r * cols + (c + 1)]) {
                r += 1;
            } else {
                c += 1;
            }
        }
        hunks.push(ChangedHunk {
            ws_start,
            ws_end: r as u32,
            ref_start,
            ref_end: c as u32,
        });
    }

    (ref_to_ws, hunks)
}
