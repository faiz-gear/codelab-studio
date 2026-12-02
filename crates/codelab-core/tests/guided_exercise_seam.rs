use std::fs;
use std::time::{Duration, Instant};

use codelab_core::{
    App, AppCommand, AppConfig, AppResponse, CheckStatus, CommandDraft, CompletionState, ErrorCode,
    ExerciseTarget, LearningProgress, OpenCourseRequest, ReferenceCodeRange,
    ReferenceRangeAssociation, RunChecks, TrustSource, TrustSourceKind, WorkspaceComparison,
    WorkspaceFileWrite, WorkspacePath, WorkspaceTerminalRequest,
};
use tempfile::TempDir;

fn open_course(app: &App, request: OpenCourseRequest) -> codelab_core::LoadedCourse {
    match app.execute(AppCommand::OpenCourse(request)).unwrap() {
        AppResponse::LoadedCourse(course) => course,
        other => panic!("expected LoadedCourse, got {other:?}"),
    }
}

fn bind_workspace(app: &App, root: &std::path::Path) -> u64 {
    match app
        .execute(AppCommand::BindWorkspace {
            path: root.to_str().unwrap().into(),
        })
        .unwrap()
    {
        AppResponse::WorkspaceBound(summary) => summary.id,
        other => panic!("expected WorkspaceBound, got {other:?}"),
    }
}

fn preview_solution(app: &App, workspace_id: u64, chapter_id: &str) -> Vec<WorkspaceComparison> {
    match app
        .execute(AppCommand::PreviewChapterSolution {
            workspace_id,
            chapter_id: chapter_id.into(),
        })
        .unwrap()
    {
        AppResponse::WorkspaceComparisons(files) => files,
        other => panic!("expected WorkspaceComparisons, got {other:?}"),
    }
}

fn wait_for_progress(app: &App, workspace_id: u64) -> LearningProgress {
    let deadline = Instant::now() + Duration::from_secs(20);
    loop {
        let progress = match app
            .execute(AppCommand::GetProgress(WorkspaceTerminalRequest {
                workspace_id,
            }))
            .unwrap()
        {
            AppResponse::Progress(progress) => progress,
            other => panic!("expected Progress, got {other:?}"),
        };
        if progress.running_chapter_id.is_none() {
            return progress;
        }
        assert!(
            Instant::now() < deadline,
            "checks did not finish before timeout: {progress:?}"
        );
        std::thread::sleep(Duration::from_millis(20));
    }
}

#[test]
fn builtin_ts_exercise_1_opts_into_guidance_and_associates_reference_solution_range() {
    let temp = TempDir::new().unwrap();
    let app = App::open(AppConfig {
        data_dir: temp.path().join("data"),
    })
    .unwrap();

    let course = open_course(
        &app,
        OpenCourseRequest::Builtin {
            course_id: "ts-data-pipeline".into(),
        },
    );

    let ex1 = course
        .chapters
        .iter()
        .find(|chapter| chapter.chapter_id == "ex-1")
        .expect("ts ex-1");
    let guidance = ex1
        .guidance
        .as_ref()
        .expect("ts ex-1 must opt into guidance");
    assert!(!guidance.objective.is_empty());
    assert!(!guidance.instruction.is_empty());
    assert!(!guidance.what.is_empty());
    assert!(!guidance.why.is_empty());
    assert_eq!(
        guidance.target,
        ReferenceCodeRange {
            file: "src/filter.ts".into(),
            start_line: 4,
            end_line: 4,
        }
    );

    // Exercises 2..8 stay unguided
    for index in 2..=8 {
        let id = format!("ex-{index}");
        let chapter = course
            .chapters
            .iter()
            .find(|chapter| chapter.chapter_id == id)
            .unwrap_or_else(|| panic!("missing {id}"));
        assert!(chapter.guidance.is_none(), "{id} should remain unguided");
    }

    // Bind fresh Workspace (copies Starter)
    let workspace_root = temp.path().join("workspace");
    fs::create_dir(&workspace_root).unwrap();
    let workspace_id = bind_workspace(&app, &workspace_root);

    // Starter src/filter.ts differs on lines 5..6 relative to Reference Solution line 4
    let starter_comparisons = preview_solution(&app, workspace_id, "ex-1");
    let filter_cmp = starter_comparisons
        .iter()
        .find(|item| item.current.path == "src/filter.ts")
        .expect("src/filter.ts comparison");
    assert_eq!(
        filter_cmp.range_associations,
        vec![
            ReferenceRangeAssociation {
                id: "guidance".into(),
                reference_start_line: 4,
                reference_end_line: 4,
                workspace_start_line: 5,
                workspace_end_line: 6,
                overlaps_diff: true,
            },
            ReferenceRangeAssociation {
                id: "filter-adults-immutable".into(),
                reference_start_line: 4,
                reference_end_line: 4,
                workspace_start_line: 5,
                workspace_end_line: 6,
                overlaps_diff: true,
            },
        ]
    );

    // Learner writes the passing filter while keeping Starter comments: line 4 of Reference Solution now matches Workspace line 6 without diff overlap
    let edited_with_comments = [
        r#"import type { UserRecord } from "./types.ts";"#,
        "",
        "// 练习 1：筛出 age >= 18 的成年用户，仅返回 name 数组且不修改原数组",
        "export function getAdultNames(users: readonly UserRecord[]): string[] {",
        "  // TODO: 仅保留 age >= 18 的用户并映射出 name",
        "  return users.filter((user) => user.age >= 18).map((user) => user.name);",
        "}",
        "",
    ]
    .join("\n");
    app.execute(AppCommand::WriteWorkspaceFile(WorkspaceFileWrite {
        target: WorkspacePath {
            workspace_id,
            path: "src/filter.ts".into(),
        },
        text: edited_with_comments,
        expected_revision: filter_cmp.current.revision.clone(),
    }))
    .unwrap();

    let matched_comparisons = preview_solution(&app, workspace_id, "ex-1");
    assert_eq!(
        matched_comparisons[0].range_associations,
        vec![
            ReferenceRangeAssociation {
                id: "guidance".into(),
                reference_start_line: 4,
                reference_end_line: 4,
                workspace_start_line: 6,
                workspace_end_line: 6,
                overlaps_diff: false,
            },
            ReferenceRangeAssociation {
                id: "filter-adults-immutable".into(),
                reference_start_line: 4,
                reference_end_line: 4,
                workspace_start_line: 6,
                workspace_end_line: 6,
                overlaps_diff: false,
            },
        ]
    );

    // Applying Reference Solution aligns line 4 directly to line 4 with overlaps_diff = false
    app.execute(AppCommand::ApplyWorkspaceComparison(WorkspaceFileWrite {
        target: WorkspacePath {
            workspace_id,
            path: "src/filter.ts".into(),
        },
        text: matched_comparisons[0].proposed.clone(),
        expected_revision: matched_comparisons[0].current.revision.clone(),
    }))
    .unwrap();

    let applied_comparisons = preview_solution(&app, workspace_id, "ex-1");
    assert_eq!(
        applied_comparisons[0].range_associations,
        vec![
            ReferenceRangeAssociation {
                id: "guidance".into(),
                reference_start_line: 4,
                reference_end_line: 4,
                workspace_start_line: 4,
                workspace_end_line: 4,
                overlaps_diff: false,
            },
            ReferenceRangeAssociation {
                id: "filter-adults-immutable".into(),
                reference_start_line: 4,
                reference_end_line: 4,
                workspace_start_line: 4,
                workspace_end_line: 4,
                overlaps_diff: false,
            },
        ]
    );

    // Unguided Exercise 2 has no range associations
    let ex2_comparisons = preview_solution(&app, workspace_id, "ex-2");
    assert!(ex2_comparisons[0].range_associations.is_empty());

    // Other built-in courses remain completely unguided
    for course_id in [
        "go-goframe-practice",
        "python-data-clean",
        "java-rate-limiter",
    ] {
        let other = open_course(
            &app,
            OpenCourseRequest::Builtin {
                course_id: course_id.into(),
            },
        );
        assert!(
            other.chapters.iter().all(|ch| ch.guidance.is_none()),
            "{course_id} should have no guided chapters"
        );
    }
}

#[test]
fn local_course_pack_loads_guidance_and_change_explanations_and_tolerates_missing_or_non_overlapping_ranges()
 {
    let pack = TempDir::new().unwrap();
    let root = pack.path();
    fs::write(
        root.join("codelab.json"),
        r#"{
  "schemaVersion": "1.0",
  "courseId": "guided-pack",
  "title": "Guided Pack",
  "language": "ts",
  "chapters": [
    {
      "chapterId": "ex-1",
      "kind": "exercise",
      "match": { "anchor": "ex-1" },
      "entryFile": "src/a.ts",
      "guidance": {
        "objective": "Fix return value",
        "instruction": "Return 200 from status().",
        "target": { "file": "./src/a.ts", "startLine": 2, "endLine": 2 },
        "what": "Return 200 instead of 202.",
        "why": "Monitors treat 200 as healthy.",
        "resultingBehavior": "Health checks receive HTTP 200."
      },
      "changeExplanations": [
        {
          "id": "status-code",
          "title": "Return 200",
          "target": { "file": "src/a.ts", "startLine": 2, "endLine": 2 },
          "what": "Return 200 instead of 202.",
          "why": "Monitors treat 200 as healthy.",
          "resultingBehavior": "Health checks receive HTTP 200."
        },
        {
          "id": "unchanged-helper",
          "title": "Keep helper export",
          "target": { "file": "src/a.ts", "startLine": 5, "endLine": 5 },
          "what": "Export helper().",
          "why": "Used by downstream callers.",
          "resultingBehavior": "Callers can import helper()."
        },
        {
          "id": "out-of-bounds",
          "title": "Out of range note",
          "target": { "file": "src/a.ts", "startLine": 99, "endLine": 100 },
          "what": "Beyond EOF.",
          "why": "Should be ignored safely.",
          "resultingBehavior": "Does not break the Exercise."
        },
        {
          "id": "second-file",
          "title": "Update second file",
          "target": { "file": "src/b.ts", "startLine": 1, "endLine": 1 },
          "what": "Export flag = true.",
          "why": "Enables feature.",
          "resultingBehavior": "Feature flag is true."
        }
      ]
    },
    {
      "chapterId": "ex-2",
      "kind": "exercise",
      "match": { "anchor": "ex-2" },
      "entryFile": "src/a.ts"
    }
  ]
}"#,
    )
    .unwrap();
    fs::write(
        root.join("README.md"),
        "# Guided Pack\n\n## Exercise 1 {#ex-1}\n\nEdit `src/a.ts`.\n\n## Exercise 2 {#ex-2}\n\nOrdinary exercise.\n",
    )
    .unwrap();
    fs::create_dir_all(root.join("starter/src")).unwrap();
    fs::write(
        root.join("starter/src/a.ts"),
        "export function status() {\n  return 202;\n}\n\nexport const helper = () => 1;\n",
    )
    .unwrap();
    fs::write(
        root.join("starter/src/b.ts"),
        "export const flag = false;\n",
    )
    .unwrap();
    fs::create_dir_all(root.join("solutions/ex-1/src")).unwrap();
    fs::write(
        root.join("solutions/ex-1/src/a.ts"),
        "export function status() {\n  return 200;\n}\n\nexport const helper = () => 1;\n",
    )
    .unwrap();
    fs::write(
        root.join("solutions/ex-1/src/b.ts"),
        "export const flag = true;\n",
    )
    .unwrap();

    let temp = TempDir::new().unwrap();
    let app = App::open(AppConfig {
        data_dir: temp.path().join("data"),
    })
    .unwrap();
    app.execute(AppCommand::GrantTrust(TrustSource {
        source_kind: TrustSourceKind::LocalPath,
        source: root.to_str().unwrap().into(),
    }))
    .unwrap();

    let course = open_course(
        &app,
        OpenCourseRequest::LocalPack {
            path: root.to_str().unwrap().into(),
        },
    );
    let ex1 = &course.chapters[0];
    assert_eq!(ex1.guidance.as_ref().unwrap().target.file, "src/a.ts");
    assert_eq!(ex1.change_explanations.len(), 4);
    assert!(course.chapters[1].guidance.is_none());
    assert!(course.chapters[1].change_explanations.is_empty());

    let ws = temp.path().join("workspace");
    fs::create_dir(&ws).unwrap();
    let ws_id = bind_workspace(&app, &ws);

    let comparisons = preview_solution(&app, ws_id, "ex-1");
    let a = comparisons
        .iter()
        .find(|item| item.current.path == "src/a.ts")
        .unwrap();
    assert_eq!(
        a.range_associations,
        vec![
            ReferenceRangeAssociation {
                id: "guidance".into(),
                reference_start_line: 2,
                reference_end_line: 2,
                workspace_start_line: 2,
                workspace_end_line: 2,
                overlaps_diff: true,
            },
            ReferenceRangeAssociation {
                id: "status-code".into(),
                reference_start_line: 2,
                reference_end_line: 2,
                workspace_start_line: 2,
                workspace_end_line: 2,
                overlaps_diff: true,
            },
            ReferenceRangeAssociation {
                id: "unchanged-helper".into(),
                reference_start_line: 5,
                reference_end_line: 5,
                workspace_start_line: 5,
                workspace_end_line: 5,
                overlaps_diff: false,
            },
        ]
    );

    let b = comparisons
        .iter()
        .find(|item| item.current.path == "src/b.ts")
        .unwrap();
    assert_eq!(
        b.range_associations,
        vec![ReferenceRangeAssociation {
            id: "second-file".into(),
            reference_start_line: 1,
            reference_end_line: 1,
            workspace_start_line: 1,
            workspace_end_line: 1,
            overlaps_diff: true,
        }]
    );
}

#[test]
fn rejects_invalid_guidance_paths_line_ranges_empty_fields_and_duplicate_explanation_ids() {
    let cases = [
        (
            "traversal path",
            r#""guidance":{"objective":"Obj","instruction":"Do it","target":{"file":"../secret.ts","startLine":1,"endLine":1},"what":"W","why":"Y"}"#,
            "INVALID_REFERENCE_PATH",
        ),
        (
            "absolute path",
            r#""guidance":{"objective":"Obj","instruction":"Do it","target":{"file":"/etc/passwd","startLine":1,"endLine":1},"what":"W","why":"Y"}"#,
            "INVALID_REFERENCE_PATH",
        ),
        (
            "dot codelab metadata path",
            r#""guidance":{"objective":"Obj","instruction":"Do it","target":{"file":".codelab/progress.json","startLine":1,"endLine":1},"what":"W","why":"Y"}"#,
            "INVALID_REFERENCE_PATH",
        ),
        (
            "mixed-case dot codelab metadata path",
            r#""guidance":{"objective":"Obj","instruction":"Do it","target":{"file":".CodeLab/progress.json","startLine":1,"endLine":1},"what":"W","why":"Y"}"#,
            "INVALID_REFERENCE_PATH",
        ),
        (
            "uppercase dot git metadata path",
            r#""guidance":{"objective":"Obj","instruction":"Do it","target":{"file":".GIT/config","startLine":1,"endLine":1},"what":"W","why":"Y"}"#,
            "INVALID_REFERENCE_PATH",
        ),
        (
            "zero start line",
            r#""guidance":{"objective":"Obj","instruction":"Do it","target":{"file":"src/a.ts","startLine":0,"endLine":1},"what":"W","why":"Y"}"#,
            "INVALID_LINE_RANGE",
        ),
        (
            "inverted range",
            r#""guidance":{"objective":"Obj","instruction":"Do it","target":{"file":"src/a.ts","startLine":5,"endLine":3},"what":"W","why":"Y"}"#,
            "INVALID_LINE_RANGE",
        ),
        (
            "empty objective",
            r#""guidance":{"objective":"   ","instruction":"Do it","target":{"file":"src/a.ts","startLine":1,"endLine":1},"what":"W","why":"Y"}"#,
            "EMPTY_REQUIRED_FIELD",
        ),
        (
            "duplicate change explanation id",
            r#""changeExplanations":[{"id":"dup","title":"One","target":{"file":"src/a.ts","startLine":1,"endLine":1},"what":"W","why":"Y","resultingBehavior":"R"},{"id":"dup","title":"Two","target":{"file":"src/a.ts","startLine":2,"endLine":2},"what":"W2","why":"Y2","resultingBehavior":"R2"}]"#,
            "DUPLICATE_ID",
        ),
        (
            "change explanation id colliding with guidance",
            r#""guidance":{"objective":"Obj","instruction":"Do it","target":{"file":"src/a.ts","startLine":1,"endLine":1},"what":"W","why":"Y"},"changeExplanations":[{"id":"guidance","title":"Reserved","target":{"file":"src/a.ts","startLine":1,"endLine":1},"what":"W","why":"Y","resultingBehavior":"R"}]"#,
            "DUPLICATE_ID",
        ),
    ];

    for (label, chapter_extra, expected_reason) in cases {
        let pack = TempDir::new().unwrap();
        let root = pack.path();
        fs::write(
            root.join("codelab.json"),
            format!(
                r#"{{"schemaVersion":"1.0","courseId":"bad-pack","title":"Bad Pack","chapters":[{{"chapterId":"ex-1","kind":"exercise","match":{{"anchor":"ex-1"}},{chapter_extra}}}]}}"#
            ),
        )
        .unwrap();
        fs::write(root.join("README.md"), "# Bad Pack\n\n## Ex 1 {#ex-1}\n").unwrap();

        let temp = TempDir::new().unwrap();
        let app = App::open(AppConfig {
            data_dir: temp.path().join("data"),
        })
        .unwrap();
        let err = app
            .execute(AppCommand::OpenCourse(OpenCourseRequest::LocalPack {
                path: root.to_str().unwrap().into(),
            }))
            .expect_err(label);
        assert_eq!(err.code, ErrorCode::CourseManifestInvalid, "{label}");
        assert_eq!(
            err.details.get("reasonCode").map(String::as_str),
            Some(expected_reason),
            "{label}: {err:?}"
        );
    }
}

#[test]
fn builtin_ts_exercise_1_real_test_suite_fails_on_boundary_bug_then_completes_and_persists_progress()
 {
    let temp = TempDir::new().unwrap();
    let app = App::open(AppConfig {
        data_dir: temp.path().join("data"),
    })
    .unwrap();
    open_course(
        &app,
        OpenCourseRequest::Builtin {
            course_id: "ts-data-pipeline".into(),
        },
    );

    let workspace_root = temp.path().join("workspace");
    fs::create_dir(&workspace_root).unwrap();
    let workspace_id = bind_workspace(&app, &workspace_root);

    let initial_cmp = preview_solution(&app, workspace_id, "ex-1");
    let starter_rev = initial_cmp[0].current.revision.clone();

    // 1. Save boundary bug edit (`age > 18`) via RunChecks draft save and execute the real Exercise 1 Test Suite
    let wrong_source = [
        r#"import type { UserRecord } from "./types.ts";"#,
        "",
        "// 练习 1：筛出 age >= 18 的成年用户，仅返回 name 数组且不修改原数组",
        "export function getAdultNames(users: readonly UserRecord[]): string[] {",
        "  // TODO: 仅保留 age >= 18 的用户并映射出 name",
        "  return users.filter((user) => user.age > 18).map((user) => user.name);",
        "}",
        "",
    ]
    .join("\n");
    let wrong_saved_rev = match app
        .execute(AppCommand::RunChecks(RunChecks {
            target: ExerciseTarget {
                workspace_id,
                chapter_id: "ex-1".into(),
            },
            drafts: vec![CommandDraft {
                path: "src/filter.ts".into(),
                text: wrong_source,
                expected_revision: starter_rev,
            }],
            confirmation: None,
        }))
        .unwrap()
    {
        AppResponse::VerificationStarted(started) => started.saved[0].revision.clone(),
        other => panic!("expected VerificationStarted, got {other:?}"),
    };
    let failed_progress = wait_for_progress(&app, workspace_id);
    assert_eq!(failed_progress.completed_exercises, 0);
    let failed_chapter = failed_progress.chapters.get("ex-1").expect("ex-1 progress");
    assert_ne!(failed_chapter.completion_state, CompletionState::Completed);
    let failed_result = &failed_chapter.last_check_results[0];
    assert_eq!(failed_result.status, CheckStatus::Failed);
    assert!(
        failed_result
            .diffs
            .iter()
            .any(|diff| diff.label.contains("treats age 18 as an adult")),
        "expected boundary test diff in {failed_result:?}"
    );
    assert!(
        fs::read_to_string(workspace_root.join("src/filter.ts"))
            .unwrap()
            .contains("user.age > 18")
    );

    // 2. Save passing retry (`age >= 18`) via RunChecks draft save, re-run real Test Suite, and confirm persisted disk state
    let passing_source = [
        r#"import type { UserRecord } from "./types.ts";"#,
        "",
        "// 练习 1：筛出 age >= 18 的成年用户，仅返回 name 数组且不修改原数组",
        "export function getAdultNames(users: readonly UserRecord[]): string[] {",
        "  // TODO: 仅保留 age >= 18 的用户并映射出 name",
        "  return users.filter((user) => user.age >= 18).map((user) => user.name);",
        "}",
        "",
    ]
    .join("\n");
    app.execute(AppCommand::RunChecks(RunChecks {
        target: ExerciseTarget {
            workspace_id,
            chapter_id: "ex-1".into(),
        },
        drafts: vec![CommandDraft {
            path: "src/filter.ts".into(),
            text: passing_source,
            expected_revision: wrong_saved_rev,
        }],
        confirmation: None,
    }))
    .unwrap();
    let passed_progress = wait_for_progress(&app, workspace_id);
    assert_eq!(passed_progress.completed_exercises, 1);
    let passed_chapter = passed_progress.chapters.get("ex-1").expect("ex-1 progress");
    assert_eq!(passed_chapter.completion_state, CompletionState::Completed);
    assert_eq!(
        passed_chapter.last_check_results[0].status,
        CheckStatus::Passed
    );

    assert!(
        fs::read_to_string(workspace_root.join("src/filter.ts"))
            .unwrap()
            .contains("user.age >= 18")
    );
    let persisted_progress =
        fs::read_to_string(workspace_root.join(".codelab/progress.json")).unwrap();
    assert!(persisted_progress.contains("\"completed\""));
    assert!(persisted_progress.contains("\"ex-1\""));
}

#[test]
fn multiline_reference_range_unions_overlapping_hunks_with_unchanged_target_lines() {
    let pack = TempDir::new().unwrap();
    let root = pack.path();
    fs::write(
        root.join("codelab.json"),
        r#"{
  "schemaVersion": "1.0",
  "courseId": "multiline-range-pack",
  "title": "Multiline Range Pack",
  "language": "ts",
  "chapters": [
    {
      "chapterId": "ex-1",
      "kind": "exercise",
      "match": { "anchor": "ex-1" },
      "entryFile": "src/pipeline.ts",
      "guidance": {
        "objective": "Update pipeline body",
        "instruction": "Keep all three lines in range.",
        "target": { "file": "src/pipeline.ts", "startLine": 2, "endLine": 4 },
        "what": "Keep step 1, step 2, and return.",
        "why": "Preserves the full pipeline block."
      }
    }
  ]
}"#,
    )
    .unwrap();
    fs::write(
        root.join("README.md"),
        "# Multiline Range Pack\n\n## Ex 1 {#ex-1}\n\nEdit `src/pipeline.ts`.\n",
    )
    .unwrap();
    fs::create_dir_all(root.join("starter/src")).unwrap();
    fs::create_dir_all(root.join("solutions/ex-1/src")).unwrap();

    let reference_source = [
        "export function run() {",
        "  const a = 1;",
        "  const b = 2;",
        "  return a + b;",
        "}",
        "",
    ]
    .join("\n");
    // Case A: inserted comment inside multi-line target (2..=4) -> workspace 2..=5
    let inserted_comment_source = [
        "export function run() {",
        "  const a = 1;",
        "  // learner note inside target range",
        "  const b = 2;",
        "  return a + b;",
        "}",
        "",
    ]
    .join("\n");
    fs::write(
        root.join("starter/src/pipeline.ts"),
        &inserted_comment_source,
    )
    .unwrap();
    fs::write(
        root.join("solutions/ex-1/src/pipeline.ts"),
        &reference_source,
    )
    .unwrap();

    let temp = TempDir::new().unwrap();
    let app = App::open(AppConfig {
        data_dir: temp.path().join("data"),
    })
    .unwrap();
    app.execute(AppCommand::GrantTrust(TrustSource {
        source_kind: TrustSourceKind::LocalPath,
        source: root.to_str().unwrap().into(),
    }))
    .unwrap();
    open_course(
        &app,
        OpenCourseRequest::LocalPack {
            path: root.to_str().unwrap().into(),
        },
    );

    let ws = temp.path().join("workspace");
    fs::create_dir(&ws).unwrap();
    let ws_id = bind_workspace(&app, &ws);

    let case_a = preview_solution(&app, ws_id, "ex-1");
    assert_eq!(
        case_a[0].range_associations,
        vec![ReferenceRangeAssociation {
            id: "guidance".into(),
            reference_start_line: 2,
            reference_end_line: 4,
            workspace_start_line: 2,
            workspace_end_line: 5,
            overlaps_diff: true,
        }]
    );

    // Case B: partial edit of only line 3 while lines 2 and 4 still match -> workspace 2..=4
    let partial_edit_source = [
        "export function run() {",
        "  const a = 1;",
        "  const b = 99;",
        "  return a + b;",
        "}",
        "",
    ]
    .join("\n");
    app.execute(AppCommand::WriteWorkspaceFile(WorkspaceFileWrite {
        target: WorkspacePath {
            workspace_id: ws_id,
            path: "src/pipeline.ts".into(),
        },
        text: partial_edit_source,
        expected_revision: case_a[0].current.revision.clone(),
    }))
    .unwrap();

    let case_b = preview_solution(&app, ws_id, "ex-1");
    assert_eq!(
        case_b[0].range_associations,
        vec![ReferenceRangeAssociation {
            id: "guidance".into(),
            reference_start_line: 2,
            reference_end_line: 4,
            workspace_start_line: 2,
            workspace_end_line: 4,
            overlaps_diff: true,
        }]
    );
}

#[test]
fn builtin_ts_exercise_8_exposes_multifile_change_explanations_and_tracks_partial_resolution() {
    let temp = TempDir::new().unwrap();
    let app = App::open(AppConfig {
        data_dir: temp.path().join("data"),
    })
    .unwrap();

    let course = open_course(
        &app,
        OpenCourseRequest::Builtin {
            course_id: "ts-data-pipeline".into(),
        },
    );

    // Intermediate unguided exercises ex-2..=ex-7 carry neither guidance nor change explanations
    for index in 2..=7 {
        let id = format!("ex-{index}");
        let chapter = course
            .chapters
            .iter()
            .find(|chapter| chapter.chapter_id == id)
            .unwrap_or_else(|| panic!("missing {id}"));
        assert!(chapter.guidance.is_none(), "{id} should remain unguided");
        assert!(
            chapter.change_explanations.is_empty(),
            "{id} should have no change explanations"
        );
    }

    let ex8 = course
        .chapters
        .iter()
        .find(|chapter| chapter.chapter_id == "ex-8")
        .expect("ts ex-8");
    assert!(ex8.guidance.is_none(), "ex-8 remains an unguided Exercise");
    assert_eq!(ex8.change_explanations.len(), 5);
    assert!(
        ex8.change_explanations
            .iter()
            .all(|item| !item.title.is_empty()
                && !item.what.is_empty()
                && !item.why.is_empty()
                && !item.resulting_behavior.is_empty())
    );

    let ws = temp.path().join("workspace");
    fs::create_dir(&ws).unwrap();
    let ws_id = bind_workspace(&app, &ws);

    let starter_comparisons = preview_solution(&app, ws_id, "ex-8");
    let pipeline = starter_comparisons
        .iter()
        .find(|cmp| cmp.current.path == "src/pipeline.ts")
        .expect("src/pipeline.ts comparison");
    let normalize = starter_comparisons
        .iter()
        .find(|cmp| cmp.current.path == "src/normalize.ts")
        .expect("src/normalize.ts comparison");
    let dedup = starter_comparisons
        .iter()
        .find(|cmp| cmp.current.path == "src/dedup.ts")
        .expect("src/dedup.ts comparison");

    assert_eq!(pipeline.range_associations.len(), 3);
    assert!(
        pipeline
            .range_associations
            .iter()
            .all(|assoc| assoc.overlaps_diff),
        "all starter pipeline notes should overlap diff: {:?}",
        pipeline.range_associations
    );
    assert_eq!(pipeline.range_associations[0].id, "pipeline-imports");
    assert_eq!(pipeline.range_associations[0].workspace_start_line, 1);
    assert_eq!(normalize.range_associations.len(), 1);
    assert!(normalize.range_associations[0].overlaps_diff);
    assert_eq!(dedup.range_associations.len(), 1);
    assert!(dedup.range_associations[0].overlaps_diff);

    // Apply Reference Solution only to src/dedup.ts -> dedup association stops overlapping while pipeline & normalize remain active
    app.execute(AppCommand::ApplyWorkspaceComparison(WorkspaceFileWrite {
        target: WorkspacePath {
            workspace_id: ws_id,
            path: "src/dedup.ts".into(),
        },
        text: dedup.proposed.clone(),
        expected_revision: dedup.current.revision.clone(),
    }))
    .unwrap();

    let after_dedup = preview_solution(&app, ws_id, "ex-8");
    let dedup_after = after_dedup
        .iter()
        .find(|cmp| cmp.current.path == "src/dedup.ts")
        .unwrap();
    assert!(!dedup_after.range_associations[0].overlaps_diff);
    let pipeline_after = after_dedup
        .iter()
        .find(|cmp| cmp.current.path == "src/pipeline.ts")
        .unwrap();
    assert!(
        pipeline_after
            .range_associations
            .iter()
            .all(|a| a.overlaps_diff)
    );
}

#[test]
fn missing_reference_solution_or_missing_solution_file_leaves_exercise_unimpaired() {
    let pack = TempDir::new().unwrap();
    let root = pack.path();
    fs::write(
        root.join("codelab.json"),
        r#"{
  "schemaVersion": "1.0",
  "courseId": "partial-explanations",
  "title": "Partial Explanations Pack",
  "language": "ts",
  "chapters": [
    {
      "chapterId": "ex-1",
      "kind": "exercise",
      "match": { "anchor": "ex-1" },
      "entryFile": "src/a.ts",
      "changeExplanations": [
        {
          "id": "existing-solution-note",
          "title": "Present solution file note",
          "target": { "file": "src/a.ts", "startLine": 1, "endLine": 1 },
          "what": "Export value 2.",
          "why": "Matches test expectation.",
          "resultingBehavior": "Exports 2."
        },
        {
          "id": "missing-solution-file-note",
          "title": "Absent from solution snapshot",
          "target": { "file": "src/unreferenced.ts", "startLine": 1, "endLine": 1 },
          "what": "Ignored because no Reference Solution file exists.",
          "why": "Graceful tolerance.",
          "resultingBehavior": "Not shown as a current change."
        }
      ]
    },
    {
      "chapterId": "ex-2",
      "kind": "exercise",
      "match": { "anchor": "ex-2" },
      "entryFile": "src/a.ts",
      "changeExplanations": [
        {
          "id": "no-solution-dir-note",
          "title": "Chapter has no Reference Solution",
          "target": { "file": "src/a.ts", "startLine": 1, "endLine": 1 },
          "what": "No snapshot exists.",
          "why": "Should not fail loading or previewing.",
          "resultingBehavior": "No current change shown."
        }
      ]
    }
  ]
}"#,
    )
    .unwrap();
    fs::write(
        root.join("README.md"),
        "# Partial Explanations\n\n## Ex 1 {#ex-1}\n\nEdit `src/a.ts`.\n\n## Ex 2 {#ex-2}\n\nNo reference solution.\n",
    )
    .unwrap();
    fs::create_dir_all(root.join("starter/src")).unwrap();
    fs::write(root.join("starter/src/a.ts"), "export const value = 1;\n").unwrap();
    fs::write(
        root.join("starter/src/unreferenced.ts"),
        "export const extra = 1;\n",
    )
    .unwrap();
    fs::create_dir_all(root.join("solutions/ex-1/src")).unwrap();
    fs::write(
        root.join("solutions/ex-1/src/a.ts"),
        "export const value = 2;\n",
    )
    .unwrap();

    let temp = TempDir::new().unwrap();
    let app = App::open(AppConfig {
        data_dir: temp.path().join("data"),
    })
    .unwrap();
    app.execute(AppCommand::GrantTrust(TrustSource {
        source_kind: TrustSourceKind::LocalPath,
        source: root.to_str().unwrap().into(),
    }))
    .unwrap();
    open_course(
        &app,
        OpenCourseRequest::LocalPack {
            path: root.to_str().unwrap().into(),
        },
    );

    let ws = temp.path().join("workspace");
    fs::create_dir(&ws).unwrap();
    let ws_id = bind_workspace(&app, &ws);

    // ex-1 only associates src/a.ts; src/unreferenced.ts has no Reference Solution file and is silently omitted
    let ex1_cmp = preview_solution(&app, ws_id, "ex-1");
    assert_eq!(ex1_cmp.len(), 1);
    assert_eq!(ex1_cmp[0].current.path, "src/a.ts");
    assert_eq!(ex1_cmp[0].range_associations.len(), 1);
    assert_eq!(
        ex1_cmp[0].range_associations[0].id,
        "existing-solution-note"
    );
    assert!(ex1_cmp[0].range_associations[0].overlaps_diff);

    // ex-2 has no Reference Solution snapshot at all; preview returns empty vec cleanly without error
    let ex2_cmp = preview_solution(&app, ws_id, "ex-2");
    assert!(ex2_cmp.is_empty());
}
