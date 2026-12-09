use std::fs;
use std::sync::{
    Arc,
    atomic::{AtomicUsize, Ordering},
};

use codelab_core::{
    App, AppCommand, AppConfig, AppEvent, AppResponse, ChapterKind, CommandCwdOverride,
    ContentBlock, ContextSnapshotInput, ErrorCode, ExerciseTarget, GitFetchAdapter, LoadedCourse,
    Locale, OpenCourseRequest, SetSelfCheck, TerminalRead, TrustSource, TrustSourceKind,
    UpdateSettingsPatch, WorkspaceTerminalRequest,
};
use serde_json::json;
use tempfile::TempDir;

fn write_bilingual_local_pack(root: &std::path::Path, include_en_readme: bool) {
    fs::create_dir_all(root.join("starter")).expect("starter dir");
    fs::write(root.join("starter/app.ts"), "export const x = 1;\n").expect("starter file");

    let manifest = json!({
        "schemaVersion": "1.0",
        "courseId": "bilingual-sample",
        "title": "双语示例课程",
        "description": "默认中文描述。",
        "language": "ts",
        "entryFile": "README.md",
        "checksFile": ".codelab-checks.json",
        "starterDir": "starter",
        "chapters": [
            {
                "chapterId": "workspace-setup",
                "title": "工作目录与使用方式",
                "kind": "guide",
                "match": { "anchor": "workspace-setup" }
            },
            {
                "chapterId": "ex-1",
                "title": "练习 1：过滤成年用户",
                "kind": "exercise",
                "match": { "anchor": "ex-1", "headingPrefix": "练习 1：" },
                "defaultCwd": "src",
                "entryFile": "app.ts",
                "guidance": {
                    "objective": "补全过滤逻辑",
                    "instruction": "只保留 age >= 18 的用户。",
                    "target": { "file": "app.ts", "startLine": 1, "endLine": 1 },
                    "what": "使用 filter 过滤未成年人。",
                    "why": "保持原数组不可变。",
                    "resultingBehavior": "仅返回成年用户。"
                },
                "changeExplanations": [
                    {
                        "id": "filter-adults",
                        "title": "按 18 岁边界筛选",
                        "target": { "file": "app.ts", "startLine": 1, "endLine": 1 },
                        "what": "使用 filter 过滤未成年人。",
                        "why": "保持原数组不可变。",
                        "resultingBehavior": "仅返回成年用户。"
                    }
                ]
            }
        ],
        "translations": {
            "en-US": {
                "title": "Bilingual Sample Course",
                "description": "English description.",
                "entryFile": "README.en-US.md",
                "chapters": {
                    "workspace-setup": {
                        "title": "Workspace Setup"
                    },
                    "ex-1": {
                        "title": "Exercise 1: Filter Adult Users",
                        "guidance": {
                            "objective": "Complete the filter logic",
                            "instruction": "Keep only users with age >= 18.",
                            "what": "Use filter to remove underage users.",
                            "why": "Keeps the input array immutable.",
                            "resultingBehavior": "Returns adult users only."
                        },
                        "changeExplanations": {
                            "filter-adults": {
                                "title": "Filter on the age-18 boundary",
                                "what": "Use filter to remove underage users.",
                                "why": "Keeps the input array immutable.",
                                "resultingBehavior": "Returns adult users only."
                            }
                        }
                    }
                }
            },
            "ja-JP": {
                "title": "将来のロケール"
            }
        }
    });
    fs::write(
        root.join("codelab.json"),
        serde_json::to_string_pretty(&manifest).expect("manifest json"),
    )
    .expect("write manifest");

    let checks = json!({
        "schemaVersion": "1.0",
        "chapters": [
            {
                "chapterId": "ex-1",
                "checks": [
                    {
                        "id": "v1",
                        "title": "用户筛选单测通过",
                        "type": "test_suite",
                        "command": "bun test tests/ex1.test.ts",
                        "timeoutSec": 5,
                        "requireTests": ["filters underage users"]
                    }
                ]
            }
        ],
        "translations": {
            "en-US": {
                "chapters": {
                    "ex-1": {
                        "v1": "All user filtering tests pass"
                    }
                }
            }
        }
    });
    fs::write(
        root.join(".codelab-checks.json"),
        serde_json::to_string_pretty(&checks).expect("checks json"),
    )
    .expect("write checks");

    fs::write(
        root.join("README.md"),
        "# 双语示例课程\n\n中文简介。\n\n## 工作目录与使用方式 {#workspace-setup}\n\n查看工作目录：\n\n```bash mode=oneshot\npwd\n```\n\n## 练习 1：过滤成年用户 {#ex-1}\n\n补全 `app.ts`。\n\n运行测试：\n\n```bash mode=oneshot\nbun test tests/ex1.test.ts\n```\n\n**验收：**\n\n- 单测通过。\n\n**思考：**\n\n- 为什么要保持不可变？\n",
    )
    .expect("write README.md");

    if include_en_readme {
        fs::write(
            root.join("README.en-US.md"),
            "# Bilingual Sample Course\n\nEnglish intro.\n\n## Workspace Setup {#workspace-setup}\n\nCheck your working directory:\n\n```bash mode=oneshot\npwd\n```\n\n## Exercise 1: Filter Adult Users {#ex-1}\n\nComplete `app.ts`.\n\nRun tests:\n\n```bash mode=oneshot\nbun test tests/ex1.test.ts\n```\n\n**Verification:**\n\n- All unit tests pass.\n\n**Reflection:**\n\n- Why preserve immutability?\n",
        )
        .expect("write README.en-US.md");
    }
}

#[test]
fn local_course_pack_resolves_translations_overlay_and_localized_readme_with_graceful_fallback() {
    let dir = TempDir::new().expect("temp dir");
    let pack_dir = dir.path().join("pack-full");
    write_bilingual_local_pack(&pack_dir, true);

    let app = App::open(AppConfig {
        data_dir: dir.path().join("data"),
    })
    .expect("open app");

    // Default zh-CN resolves base fields and README.md
    let AppResponse::LoadedCourse(zh_course) = app
        .execute(AppCommand::OpenCourse(OpenCourseRequest::LocalPack {
            path: pack_dir.to_string_lossy().into_owned(),
        }))
        .expect("open local pack in zh-CN")
    else {
        panic!("expected LoadedCourse");
    };
    assert_eq!(zh_course.title, "双语示例课程");
    assert_eq!(zh_course.description, "默认中文描述。");
    assert!(
        zh_course
            .intro_html
            .as_deref()
            .unwrap_or_default()
            .contains("中文简介")
    );
    assert_eq!(zh_course.chapters[0].chapter_id, "workspace-setup");
    assert_eq!(zh_course.chapters[0].title, "工作目录与使用方式");
    assert_eq!(zh_course.chapters[1].chapter_id, "ex-1");
    assert_eq!(zh_course.chapters[1].title, "练习 1：过滤成年用户");
    assert_eq!(
        zh_course.chapters[1]
            .three_step
            .as_ref()
            .unwrap()
            .step3_checks[0]
            .title,
        "用户筛选单测通过"
    );
    assert_eq!(
        zh_course.chapters[1].guidance.as_ref().unwrap().objective,
        "补全过滤逻辑"
    );
    assert_eq!(
        zh_course.chapters[1].change_explanations[0].title,
        "按 18 岁边界筛选"
    );

    // Switch to en-US and re-open -> resolves en-US overlay and README.en-US.md
    app.execute(AppCommand::UpdateSettings(UpdateSettingsPatch {
        locale: Some(Locale::EnUs),
        ..Default::default()
    }))
    .expect("switch to en-US");

    let AppResponse::LoadedCourse(en_course) = app
        .execute(AppCommand::OpenCourse(OpenCourseRequest::LocalPack {
            path: pack_dir.to_string_lossy().into_owned(),
        }))
        .expect("open local pack in en-US")
    else {
        panic!("expected LoadedCourse");
    };
    assert_eq!(en_course.title, "Bilingual Sample Course");
    assert_eq!(en_course.description, "English description.");
    assert!(
        en_course
            .intro_html
            .as_deref()
            .unwrap_or_default()
            .contains("English intro")
    );
    assert_eq!(en_course.chapters[0].chapter_id, "workspace-setup");
    assert_eq!(en_course.chapters[0].kind, ChapterKind::Guide);
    assert_eq!(en_course.chapters[0].title, "Workspace Setup");
    assert_eq!(en_course.chapters[1].chapter_id, "ex-1");
    assert_eq!(en_course.chapters[1].kind, ChapterKind::Exercise);
    assert_eq!(
        en_course.chapters[1].title,
        "Exercise 1: Filter Adult Users"
    );
    assert_eq!(en_course.chapters[1].default_cwd.as_deref(), Some("src"));
    assert_eq!(en_course.chapters[1].entry_file.as_deref(), Some("app.ts"));

    let en_check = &en_course.chapters[1]
        .three_step
        .as_ref()
        .unwrap()
        .step3_checks[0];
    assert_eq!(en_check.id, "v1");
    assert_eq!(en_check.title, "All user filtering tests pass");
    assert_eq!(
        en_check.command.as_deref(),
        Some("bun test tests/ex1.test.ts")
    );
    assert_eq!(en_check.timeout_sec, Some(5));
    assert_eq!(en_check.require_tests, vec!["filters underage users"]);

    let en_guidance = en_course.chapters[1].guidance.as_ref().unwrap();
    assert_eq!(en_guidance.objective, "Complete the filter logic");
    assert_eq!(en_guidance.instruction, "Keep only users with age >= 18.");
    assert_eq!(en_guidance.target.file, "app.ts");
    assert_eq!(en_guidance.target.start_line, 1);
    assert_eq!(en_guidance.target.end_line, 1);
    assert_eq!(en_guidance.what, "Use filter to remove underage users.");
    assert_eq!(en_guidance.why, "Keeps the input array immutable.");
    assert_eq!(
        en_guidance.resulting_behavior.as_deref(),
        Some("Returns adult users only.")
    );

    let en_explanation = &en_course.chapters[1].change_explanations[0];
    assert_eq!(en_explanation.id, "filter-adults");
    assert_eq!(en_explanation.title, "Filter on the age-18 boundary");
    assert_eq!(en_explanation.target.file, "app.ts");
    assert_eq!(en_explanation.target.start_line, 1);
    assert_eq!(en_explanation.target.end_line, 1);
    assert_eq!(en_explanation.what, "Use filter to remove underage users.");
    assert_eq!(en_explanation.why, "Keeps the input array immutable.");
    assert_eq!(
        en_explanation.resulting_behavior,
        "Returns adult users only."
    );

    // Pack without README.en-US.md falls back gracefully to README.md while applying manifest/check translations
    let fallback_dir = dir.path().join("pack-fallback");
    write_bilingual_local_pack(&fallback_dir, false);
    let AppResponse::LoadedCourse(fallback_course) = app
        .execute(AppCommand::OpenCourse(OpenCourseRequest::LocalPack {
            path: fallback_dir.to_string_lossy().into_owned(),
        }))
        .expect("open fallback pack in en-US")
    else {
        panic!("expected LoadedCourse");
    };
    assert_eq!(fallback_course.title, "Bilingual Sample Course");
    assert_eq!(
        fallback_course.chapters[1].title,
        "Exercise 1: Filter Adult Users"
    );
    assert_eq!(
        fallback_course.chapters[1]
            .three_step
            .as_ref()
            .unwrap()
            .step3_checks[0]
            .title,
        "All user filtering tests pass"
    );
    assert!(
        fallback_course
            .intro_html
            .as_deref()
            .unwrap_or_default()
            .contains("中文简介")
    );
}

#[test]
fn local_course_pack_rejects_escaped_localized_entry_file() {
    let dir = TempDir::new().expect("temp dir");
    let pack_dir = dir.path().join("pack-escape");
    fs::create_dir_all(&pack_dir).expect("pack dir");
    fs::write(dir.path().join("outside.md"), "# Secret\n").expect("outside file");
    fs::write(pack_dir.join("README.md"), "# Safe\n\n## Intro {#intro}\n").expect("readme");
    let manifest = json!({
        "schemaVersion": "1.0",
        "courseId": "escape-test",
        "title": "Safe",
        "entryFile": "README.md",
        "translations": {
            "en-US": {
                "entryFile": "../outside.md"
            }
        }
    });
    fs::write(
        pack_dir.join("codelab.json"),
        serde_json::to_string_pretty(&manifest).expect("manifest"),
    )
    .expect("write manifest");

    let app = App::open(AppConfig {
        data_dir: dir.path().join("data"),
    })
    .expect("open app");
    app.execute(AppCommand::UpdateSettings(UpdateSettingsPatch {
        locale: Some(Locale::EnUs),
        ..Default::default()
    }))
    .expect("set en-US");

    let err = app
        .execute(AppCommand::OpenCourse(OpenCourseRequest::LocalPack {
            path: pack_dir.to_string_lossy().into_owned(),
        }))
        .expect_err("escaped localized entryFile must be rejected");
    assert_eq!(err.code, ErrorCode::CoursePathInvalid);
}

#[test]
fn live_locale_switch_updates_active_course_builtins_and_tutor_context_without_disrupting_workspace()
 {
    let dir = TempDir::new().expect("temp dir");
    let pack_dir = dir.path().join("pack-live");
    let ws_dir = dir.path().join("workspace");
    fs::create_dir_all(&ws_dir).expect("workspace dir");
    write_bilingual_local_pack(&pack_dir, true);

    let app = App::open(AppConfig {
        data_dir: dir.path().join("data"),
    })
    .expect("open app");
    let pack_path = fs::canonicalize(&pack_dir)
        .expect("canonical pack")
        .to_string_lossy()
        .into_owned();

    // Grant trust, open pack in zh-CN, bind workspace, open terminal, set cwd override
    app.execute(AppCommand::GrantTrust(TrustSource {
        source_kind: TrustSourceKind::LocalPath,
        source: pack_path.clone(),
    }))
    .expect("grant trust");
    app.execute(AppCommand::OpenCourse(OpenCourseRequest::LocalPack {
        path: pack_path,
    }))
    .expect("open pack");
    let AppResponse::WorkspaceBound(workspace) = app
        .execute(AppCommand::BindWorkspace {
            path: ws_dir.to_string_lossy().into_owned(),
        })
        .expect("bind workspace")
    else {
        panic!("expected WorkspaceBound");
    };
    let AppResponse::TerminalOpened(terminal) = app
        .execute(AppCommand::OpenTerminal(WorkspaceTerminalRequest {
            workspace_id: workspace.id,
        }))
        .expect("open terminal")
    else {
        panic!("expected TerminalOpened");
    };
    app.execute(AppCommand::SetCommandCwdOverride(CommandCwdOverride {
        workspace_id: workspace.id,
        command_id: "workspace-setup:cmd-1".into(),
        cwd: Some(".".into()),
    }))
    .expect("set cwd override");

    let events = app.subscribe();

    // Switch locale live to en-US
    app.execute(AppCommand::UpdateSettings(UpdateSettingsPatch {
        locale: Some(Locale::EnUs),
        ..Default::default()
    }))
    .expect("switch to en-US");

    let drained: Vec<_> = std::iter::from_fn(|| events.try_recv().ok()).collect();
    assert!(
        drained
            .iter()
            .any(|ev| matches!(ev, AppEvent::SettingsUpdated(s) if s.locale == Locale::EnUs)),
        "expected SettingsUpdated(en-US), saw: {drained:?}"
    );
    assert!(
        drained
            .iter()
            .any(|ev| matches!(ev, AppEvent::BuiltinCoursesUpdated(list) if list.len() == 4)),
        "expected BuiltinCoursesUpdated, saw: {drained:?}"
    );
    let reloaded = drained
        .iter()
        .find_map(|ev| match ev {
            AppEvent::CourseLoaded(course) => Some(course),
            _ => None,
        })
        .expect("expected CourseLoaded on live locale switch");
    assert_eq!(reloaded.title, "Bilingual Sample Course");
    assert!(reloaded.trusted, "trusted state must be preserved");
    assert_eq!(reloaded.chapters[1].title, "Exercise 1: Filter Adult Users");

    // Workspace binding, open terminal, and command cwd override remain intact
    let AppResponse::Terminals(terminals) = app
        .execute(AppCommand::ReadTerminals(TerminalRead {
            workspace_id: workspace.id,
            terminal_id: Some(terminal.id),
            cursor: 0,
            include_recent_errors: None,
        }))
        .expect("terminal must stay open after locale switch")
    else {
        panic!("expected Terminals");
    };
    assert!(
        terminals.terminals.iter().any(|t| t.id == terminal.id),
        "open terminal must not be torn down on locale switch"
    );
    let AppResponse::CommandCwdOverrides(overrides) = app
        .execute(AppCommand::GetCommandCwdOverrides(
            WorkspaceTerminalRequest {
                workspace_id: workspace.id,
            },
        ))
        .expect("cwd overrides")
    else {
        panic!("expected CommandCwdOverrides");
    };
    assert_eq!(
        overrides.get("workspace-setup:cmd-1").map(String::as_str),
        Some(".")
    );

    // Tutor Context Snapshot immediately reflects localized chapter title & check title
    let AppResponse::TutorContext(snapshot) = app
        .execute(AppCommand::BuildTutorContext(ContextSnapshotInput {
            workspace_id: workspace.id,
            chapter_id: Some("ex-1".into()),
            active_file_path: None,
            active_file_text: None,
            active_file_start_line: None,
            active_file_end_line: None,
            quote: None,
            excluded_dimensions: Vec::new(),
            prompt: Some("Help me".into()),
            teaching_style: None,
        }))
        .expect("build tutor context")
    else {
        panic!("expected TutorContext");
    };
    assert!(
        snapshot
            .rendered_preamble
            .contains("Exercise 1: Filter Adult Users"),
        "tutor context preamble should contain localized chapter title: {}",
        snapshot.rendered_preamble
    );
    assert!(
        snapshot
            .rendered_preamble
            .contains("All user filtering tests pass"),
        "tutor context preamble should contain localized check title: {}",
        snapshot.rendered_preamble
    );

    app.shutdown().expect("shutdown");
}

#[test]
fn live_locale_switch_updates_draft_preview_and_trial_workspace_non_destructively() {
    let dir = TempDir::new().expect("temp dir");
    let pack_dir = dir.path().join("draft-bilingual");
    write_bilingual_local_pack(&pack_dir, true);

    let app = App::open(AppConfig {
        data_dir: dir.path().join("data"),
    })
    .expect("open app");
    let pack_path = fs::canonicalize(&pack_dir)
        .expect("canonical pack")
        .to_string_lossy()
        .into_owned();

    app.execute(AppCommand::GrantTrust(TrustSource {
        source_kind: TrustSourceKind::LocalPath,
        source: pack_path.clone(),
    }))
    .expect("grant trust");

    let AppResponse::CourseDraft(draft) = app
        .execute(AppCommand::OpenCourseDraft { path: pack_path })
        .expect("open draft")
    else {
        panic!("expected CourseDraft");
    };
    assert_eq!(draft.preview.course.as_ref().unwrap().title, "双语示例课程");

    // Start Trial Workspace in zh-CN
    let AppResponse::TrialWorkspaceOpened(trial) = app
        .execute(AppCommand::StartTrialWorkspace { draft_id: draft.id })
        .expect("start trial")
    else {
        panic!("expected TrialWorkspaceOpened");
    };
    assert_eq!(trial.course.title, "双语示例课程");

    let events = app.subscribe();
    app.execute(AppCommand::UpdateSettings(UpdateSettingsPatch {
        locale: Some(Locale::EnUs),
        ..Default::default()
    }))
    .expect("switch to en-US during trial");

    let drained: Vec<_> = std::iter::from_fn(|| events.try_recv().ok()).collect();
    let trial_reloaded = drained
        .iter()
        .find_map(|ev| match ev {
            AppEvent::CourseLoaded(course) => Some(course),
            _ => None,
        })
        .expect("expected CourseLoaded during Trial Workspace locale switch");
    assert_eq!(trial_reloaded.title, "Bilingual Sample Course");
    assert!(trial_reloaded.trusted);

    // Draft preview also reflects en-US
    let AppResponse::DraftPreview(preview) = app
        .execute(AppCommand::PreviewCourseDraft(
            codelab_core::DraftPreviewRequest {
                draft_id: draft.id,
                edits: Vec::new(),
            },
        ))
        .expect("preview draft in en-US")
    else {
        panic!("expected DraftPreview");
    };
    assert_eq!(
        preview.course.as_ref().unwrap().title,
        "Bilingual Sample Course"
    );

    // Trial workspace remains active and readable
    app.execute(AppCommand::ReadWorkspaceFile(codelab_core::WorkspacePath {
        workspace_id: trial.workspace.id,
        path: "app.ts".into(),
    }))
    .expect("trial workspace file must remain readable after locale switch");

    app.shutdown().expect("shutdown");
}

struct CountingGitFetcher {
    calls: Arc<AtomicUsize>,
}

impl GitFetchAdapter for CountingGitFetcher {
    fn checkout(&self, _url: &str, destination: &std::path::Path) -> std::io::Result<()> {
        self.calls.fetch_add(1, Ordering::SeqCst);
        write_bilingual_local_pack(destination, true);
        Ok(())
    }
}

#[test]
fn live_locale_switch_updates_git_pack_from_cache_without_refetching() {
    let dir = TempDir::new().expect("temp dir");
    let fetch_calls = Arc::new(AtomicUsize::new(0));
    let app = App::open_with_git_fetcher(
        AppConfig {
            data_dir: dir.path().join("data"),
        },
        Arc::new(CountingGitFetcher {
            calls: Arc::clone(&fetch_calls),
        }),
    )
    .expect("open app");

    let AppResponse::LoadedCourse(zh_git) = app
        .execute(AppCommand::OpenCourse(OpenCourseRequest::GitPack {
            url: "https://example.org/team/bilingual-course.git".into(),
        }))
        .expect("open git pack")
    else {
        panic!("expected LoadedCourse");
    };
    assert_eq!(zh_git.title, "双语示例课程");
    assert_eq!(fetch_calls.load(Ordering::SeqCst), 1);

    let events = app.subscribe();
    app.execute(AppCommand::UpdateSettings(UpdateSettingsPatch {
        locale: Some(Locale::EnUs),
        ..Default::default()
    }))
    .expect("switch to en-US");

    let drained: Vec<_> = std::iter::from_fn(|| events.try_recv().ok()).collect();
    let en_git = drained
        .iter()
        .find_map(|ev| match ev {
            AppEvent::CourseLoaded(course) => Some(course),
            _ => None,
        })
        .expect("expected CourseLoaded for GitPack");
    assert_eq!(en_git.title, "Bilingual Sample Course");
    assert!(!en_git.trusted, "untrusted state must be preserved");
    assert_eq!(
        fetch_calls.load(Ordering::SeqCst),
        1,
        "live locale switch must read cached snapshot without refetching Git"
    );
}

fn contains_cjk(text: &str) -> bool {
    text.chars().any(|ch| {
        matches!(
            ch as u32,
            0x3400..=0x4DBF
                | 0x4E00..=0x9FFF
                | 0xF900..=0xFAFF
                | 0x3001..=0x303F
                | 0xFF01..=0xFF5E
        )
    })
}

fn assert_no_cjk(context: &str, text: &str) {
    assert!(
        !contains_cjk(text),
        "Unexpected CJK in en-US {context}: {text:?}"
    );
}

fn assert_en_course_has_zero_cjk(course: &LoadedCourse) {
    let cid = &course.course_id;
    assert_no_cjk(&format!("{cid}.title"), &course.title);
    assert_no_cjk(&format!("{cid}.description"), &course.description);
    if let Some(intro) = &course.intro_html {
        assert_no_cjk(&format!("{cid}.intro_html"), intro);
    }
    for ch in &course.chapters {
        let prefix = format!("{cid}.{}", ch.chapter_id);
        assert!(
            ch.chapter_id
                .chars()
                .all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_' | '.')),
            "{prefix} chapter_id must be ASCII: {:?}",
            ch.chapter_id
        );
        assert_no_cjk(&format!("{prefix}.title"), &ch.title);
        if let Some(summary) = &ch.summary_html {
            assert_no_cjk(&format!("{prefix}.summary_html"), summary);
        }
        if let Some(reflections) = &ch.reflections_html {
            assert_no_cjk(&format!("{prefix}.reflections_html"), reflections);
        }
        for (idx, block) in ch.blocks.iter().enumerate() {
            if let ContentBlock::Prose { html } = block {
                assert_no_cjk(&format!("{prefix}.blocks[{idx}]"), html);
            }
        }
        for cmd in &ch.commands {
            assert_no_cjk(&format!("{prefix}.cmd({}).command", cmd.id), &cmd.command);
            if let Some(label) = &cmd.label {
                assert_no_cjk(&format!("{prefix}.cmd({}).label", cmd.id), label);
            }
        }
        if let Some(step) = &ch.three_step {
            if let Some(html) = &step.step1_intro_html {
                assert_no_cjk(&format!("{prefix}.step1_intro_html"), html);
            }
            if let Some(html) = &step.step2_html {
                assert_no_cjk(&format!("{prefix}.step2_html"), html);
            }
            if let Some(html) = &step.step3_intro_html {
                assert_no_cjk(&format!("{prefix}.step3_intro_html"), html);
            }
            if let Some(html) = &step.reflections_html {
                assert_no_cjk(&format!("{prefix}.three_step.reflections_html"), html);
            }
            for check in &step.step3_checks {
                assert_no_cjk(&format!("{prefix}.check({}).title", check.id), &check.title);
            }
        }
        if let Some(guidance) = &ch.guidance {
            assert_no_cjk(&format!("{prefix}.guidance.objective"), &guidance.objective);
            assert_no_cjk(
                &format!("{prefix}.guidance.instruction"),
                &guidance.instruction,
            );
            assert_no_cjk(&format!("{prefix}.guidance.what"), &guidance.what);
            assert_no_cjk(&format!("{prefix}.guidance.why"), &guidance.why);
            if let Some(behavior) = &guidance.resulting_behavior {
                assert_no_cjk(&format!("{prefix}.guidance.resulting_behavior"), behavior);
            }
        }
        for explanation in &ch.change_explanations {
            let ex_prefix = format!("{prefix}.changeExplanation({})", explanation.id);
            assert_no_cjk(&format!("{ex_prefix}.title"), &explanation.title);
            assert_no_cjk(&format!("{ex_prefix}.what"), &explanation.what);
            assert_no_cjk(&format!("{ex_prefix}.why"), &explanation.why);
            assert_no_cjk(
                &format!("{ex_prefix}.resulting_behavior"),
                &explanation.resulting_behavior,
            );
        }
    }
}

#[test]
fn all_builtin_course_packs_have_full_structural_parity_and_zero_cjk_in_en_us() {
    let dir = TempDir::new().expect("temp dir");
    let app = App::open(AppConfig {
        data_dir: dir.path().join("data"),
    })
    .expect("open app");

    let AppResponse::BuiltinCourses(zh_catalog) = app
        .execute(AppCommand::ListBuiltinCourses)
        .expect("list zh builtins")
    else {
        panic!("expected BuiltinCourses");
    };
    assert_eq!(zh_catalog.len(), 4);

    let mut zh_courses = Vec::new();
    for summary in &zh_catalog {
        let AppResponse::LoadedCourse(course) = app
            .execute(AppCommand::OpenCourse(OpenCourseRequest::Builtin {
                course_id: summary.course_id.clone(),
            }))
            .expect("open zh builtin")
        else {
            panic!("expected LoadedCourse");
        };
        zh_courses.push(course);
    }

    // Switch live to en-US while last built-in course is open
    let events = app.subscribe();
    app.execute(AppCommand::UpdateSettings(UpdateSettingsPatch {
        locale: Some(Locale::EnUs),
        ..Default::default()
    }))
    .expect("switch to en-US");
    let drained: Vec<_> = std::iter::from_fn(|| events.try_recv().ok()).collect();
    let en_catalog = drained
        .iter()
        .find_map(|ev| match ev {
            AppEvent::BuiltinCoursesUpdated(list) => Some(list.clone()),
            _ => None,
        })
        .expect("expected BuiltinCoursesUpdated event on locale switch");
    assert_eq!(en_catalog.len(), 4);

    for (zh_sum, en_sum) in zh_catalog.iter().zip(en_catalog.iter()) {
        assert_eq!(zh_sum.course_id, en_sum.course_id);
        assert_eq!(zh_sum.language, en_sum.language);
        assert_eq!(zh_sum.total_chapters, en_sum.total_chapters);
        assert_eq!(zh_sum.total_exercises, en_sum.total_exercises);
        assert_ne!(zh_sum.title, en_sum.title);
        assert_ne!(zh_sum.description, en_sum.description);
        assert_no_cjk(
            &format!("summary.{}.title", en_sum.course_id),
            &en_sum.title,
        );
        assert_no_cjk(
            &format!("summary.{}.description", en_sum.course_id),
            &en_sum.description,
        );
    }

    let mut total_guides = 0usize;
    let mut total_exercises = 0usize;
    let mut total_checks = 0usize;

    for zh in &zh_courses {
        let AppResponse::LoadedCourse(en) = app
            .execute(AppCommand::OpenCourse(OpenCourseRequest::Builtin {
                course_id: zh.course_id.clone(),
            }))
            .expect("open en builtin")
        else {
            panic!("expected LoadedCourse");
        };

        assert_en_course_has_zero_cjk(&en);

        assert_eq!(zh.course_id, en.course_id);
        assert_eq!(zh.language, en.language);
        assert_eq!(zh.total_exercises, en.total_exercises);
        assert_eq!(zh.intro_html.is_some(), en.intro_html.is_some());
        assert_eq!(
            zh.chapters.len(),
            en.chapters.len(),
            "{} chapter count mismatch",
            zh.course_id
        );

        for (zh_ch, en_ch) in zh.chapters.iter().zip(en.chapters.iter()) {
            let ctx = format!("{}.{}", zh.course_id, zh_ch.chapter_id);
            assert_eq!(zh_ch.chapter_id, en_ch.chapter_id, "{ctx} chapter_id");
            assert_eq!(zh_ch.kind, en_ch.kind, "{ctx} kind");
            assert_eq!(zh_ch.presentation, en_ch.presentation, "{ctx} presentation");
            assert_eq!(zh_ch.default_cwd, en_ch.default_cwd, "{ctx} default_cwd");
            assert_eq!(zh_ch.entry_file, en_ch.entry_file, "{ctx} entry_file");
            assert_eq!(
                zh_ch.has_reference_hint, en_ch.has_reference_hint,
                "{ctx} has_reference_hint"
            );
            assert_eq!(
                zh_ch.has_fallback_title, en_ch.has_fallback_title,
                "{ctx} has_fallback_title"
            );
            assert_eq!(
                zh_ch.summary_html.is_some(),
                en_ch.summary_html.is_some(),
                "{ctx} summary_html presence"
            );
            assert_eq!(
                zh_ch.reflections_html.is_some(),
                en_ch.reflections_html.is_some(),
                "{ctx} reflections_html presence"
            );
            assert_ne!(zh_ch.title, en_ch.title, "{ctx} title should be translated");

            match zh_ch.kind {
                ChapterKind::Guide => total_guides += 1,
                ChapterKind::Exercise => total_exercises += 1,
            }

            // CommandBlock structural parity
            assert_eq!(
                zh_ch.commands.len(),
                en_ch.commands.len(),
                "{ctx} command count"
            );
            for (zh_cmd, en_cmd) in zh_ch.commands.iter().zip(en_ch.commands.iter()) {
                assert_eq!(zh_cmd.id, en_cmd.id, "{ctx} cmd.id");
                assert_eq!(zh_cmd.shell, en_cmd.shell, "{ctx} cmd.shell");
                assert_eq!(zh_cmd.cwd, en_cmd.cwd, "{ctx} cmd.cwd");
                assert_eq!(zh_cmd.cwd_origin, en_cmd.cwd_origin, "{ctx} cmd.cwd_origin");
                assert_eq!(zh_cmd.mode, en_cmd.mode, "{ctx} cmd.mode");
                assert_eq!(
                    zh_cmd.mode_origin, en_cmd.mode_origin,
                    "{ctx} cmd.mode_origin"
                );
                assert_eq!(zh_cmd.port, en_cmd.port, "{ctx} cmd.port");
                assert_eq!(
                    zh_cmd.is_secondary, en_cmd.is_secondary,
                    "{ctx} cmd.is_secondary"
                );
            }

            // ThreeStep + Check structural parity (grading fields single-sourced)
            assert_eq!(
                zh_ch.three_step.is_some(),
                en_ch.three_step.is_some(),
                "{ctx} three_step presence"
            );
            if let (Some(zh_ts), Some(en_ts)) = (&zh_ch.three_step, &en_ch.three_step) {
                assert_eq!(
                    zh_ts.step1_intro_html.is_some(),
                    en_ts.step1_intro_html.is_some(),
                    "{ctx} step1_intro_html presence"
                );
                assert_eq!(
                    zh_ts.step1_command_ids, en_ts.step1_command_ids,
                    "{ctx} step1_command_ids"
                );
                assert_eq!(
                    zh_ts.step2_entry_file, en_ts.step2_entry_file,
                    "{ctx} step2_entry_file"
                );
                assert_eq!(
                    zh_ts.step2_html.is_some(),
                    en_ts.step2_html.is_some(),
                    "{ctx} step2_html presence"
                );
                assert_eq!(
                    zh_ts.step3_intro_html.is_some(),
                    en_ts.step3_intro_html.is_some(),
                    "{ctx} step3_intro_html presence"
                );
                assert_eq!(
                    zh_ts.requires_daemon, en_ts.requires_daemon,
                    "{ctx} requires_daemon"
                );
                assert_eq!(
                    zh_ts.secondary_command_ids, en_ts.secondary_command_ids,
                    "{ctx} secondary_command_ids"
                );
                assert_eq!(
                    zh_ts.reflections_html.is_some(),
                    en_ts.reflections_html.is_some(),
                    "{ctx} three_step.reflections_html presence"
                );
                assert_eq!(
                    zh_ts.step3_checks.len(),
                    en_ts.step3_checks.len(),
                    "{ctx} step3_checks count"
                );
                for (zh_c, en_c) in zh_ts.step3_checks.iter().zip(en_ts.step3_checks.iter()) {
                    total_checks += 1;
                    assert_eq!(zh_c.id, en_c.id, "{ctx} check.id");
                    assert_ne!(
                        zh_c.title, en_c.title,
                        "{ctx} check {} title should be translated",
                        zh_c.id
                    );
                    assert_eq!(zh_c.kind, en_c.kind, "{ctx} check.kind");
                    assert_eq!(zh_c.required, en_c.required, "{ctx} check.required");
                    assert_eq!(zh_c.cwd, en_c.cwd, "{ctx} check.cwd");
                    assert_eq!(zh_c.command, en_c.command, "{ctx} check.command");
                    assert_eq!(zh_c.method, en_c.method, "{ctx} check.method");
                    assert_eq!(zh_c.url, en_c.url, "{ctx} check.url");
                    assert_eq!(zh_c.headers, en_c.headers, "{ctx} check.headers");
                    assert_eq!(zh_c.body, en_c.body, "{ctx} check.body");
                    assert_eq!(zh_c.expect, en_c.expect, "{ctx} check.expect");
                    assert_eq!(
                        zh_c.timeout_sec, en_c.timeout_sec,
                        "{ctx} check.timeout_sec"
                    );
                    assert_eq!(
                        zh_c.expect_exit_code, en_c.expect_exit_code,
                        "{ctx} check.expect_exit_code"
                    );
                    assert_eq!(
                        zh_c.forbid_output, en_c.forbid_output,
                        "{ctx} check.forbid_output"
                    );
                    assert_eq!(
                        zh_c.require_tests, en_c.require_tests,
                        "{ctx} check.require_tests"
                    );
                }
            }

            // Guidance & ChangeExplanation structural parity
            assert_eq!(
                zh_ch.guidance.is_some(),
                en_ch.guidance.is_some(),
                "{ctx} guidance presence"
            );
            if let (Some(zh_g), Some(en_g)) = (&zh_ch.guidance, &en_ch.guidance) {
                assert_eq!(zh_g.target, en_g.target, "{ctx} guidance.target");
                assert_ne!(zh_g.objective, en_g.objective, "{ctx} guidance.objective");
                assert_ne!(
                    zh_g.instruction, en_g.instruction,
                    "{ctx} guidance.instruction"
                );
                assert_ne!(zh_g.what, en_g.what, "{ctx} guidance.what");
                assert_ne!(zh_g.why, en_g.why, "{ctx} guidance.why");
                assert_eq!(
                    zh_g.resulting_behavior.is_some(),
                    en_g.resulting_behavior.is_some()
                );
                assert_ne!(zh_g.resulting_behavior, en_g.resulting_behavior);
            }

            assert_eq!(
                zh_ch.change_explanations.len(),
                en_ch.change_explanations.len(),
                "{ctx} change_explanations count"
            );
            for (zh_ce, en_ce) in zh_ch
                .change_explanations
                .iter()
                .zip(en_ch.change_explanations.iter())
            {
                assert_eq!(zh_ce.id, en_ce.id, "{ctx} ce.id");
                assert_eq!(zh_ce.target, en_ce.target, "{ctx} ce.target");
                assert_ne!(zh_ce.title, en_ce.title, "{ctx} ce.title");
                assert_ne!(zh_ce.what, en_ce.what, "{ctx} ce.what");
                assert_ne!(zh_ce.why, en_ce.why, "{ctx} ce.why");
                assert_ne!(
                    zh_ce.resulting_behavior, en_ce.resulting_behavior,
                    "{ctx} ce.resulting_behavior"
                );
            }
        }
    }

    assert_eq!(total_guides, 9);
    assert_eq!(total_exercises, 31);
    assert_eq!(total_checks, 50);
}

#[test]
fn cold_start_in_en_us_resolves_builtin_courses_and_open_course_in_english() {
    let dir = TempDir::new().expect("temp dir");
    let data_dir = dir.path().join("data");

    {
        let app = App::open(AppConfig {
            data_dir: data_dir.clone(),
        })
        .expect("open app");
        app.execute(AppCommand::UpdateSettings(UpdateSettingsPatch {
            locale: Some(Locale::EnUs),
            ..Default::default()
        }))
        .expect("persist en-US");
        app.shutdown().expect("shutdown");
    }

    let reopened = App::open(AppConfig { data_dir }).expect("reopen app");
    let AppResponse::Bootstrap(bootstrap) = reopened
        .execute(AppCommand::Bootstrap)
        .expect("bootstrap in en-US")
    else {
        panic!("expected Bootstrap");
    };
    assert_eq!(bootstrap.settings.locale, Locale::EnUs);
    let ts_summary = bootstrap
        .builtin_courses
        .iter()
        .find(|c| c.course_id == "ts-data-pipeline")
        .expect("ts-data-pipeline summary");
    assert_eq!(ts_summary.title, "TypeScript Data Pipeline Lab");

    let AppResponse::LoadedCourse(ts_course) = reopened
        .execute(AppCommand::OpenCourse(OpenCourseRequest::Builtin {
            course_id: "ts-data-pipeline".into(),
        }))
        .expect("open ts course")
    else {
        panic!("expected LoadedCourse");
    };
    assert_en_course_has_zero_cjk(&ts_course);
    let ex1 = ts_course
        .chapters
        .iter()
        .find(|c| c.chapter_id == "ex-1")
        .expect("ex-1");
    assert_eq!(
        ex1.guidance.as_ref().unwrap().objective,
        "Complete getAdultNames to return only adult user names"
    );
    let ex8 = ts_course
        .chapters
        .iter()
        .find(|c| c.chapter_id == "ex-8")
        .expect("ex-8");
    assert_eq!(ex8.change_explanations.len(), 5);
}

#[test]
fn command_cwd_override_persists_across_locale_switches_for_localized_command_payloads() {
    let dir = TempDir::new().expect("temp dir");
    let data_dir = dir.path().join("data");
    let ws_dir = dir.path().join("go-workspace");
    fs::create_dir_all(&ws_dir).expect("workspace dir");

    {
        let app = App::open(AppConfig {
            data_dir: data_dir.clone(),
        })
        .expect("open app");

        // Open built-in go-goframe-practice in default zh-CN, bind workspace, and override ex-2:cmd-1
        // whose curl JSON payload is localized between README.md and README.en-US.md.
        app.execute(AppCommand::OpenCourse(OpenCourseRequest::Builtin {
            course_id: "go-goframe-practice".into(),
        }))
        .expect("open go-goframe-practice in zh-CN");
        let AppResponse::WorkspaceBound(workspace) = app
            .execute(AppCommand::BindWorkspace {
                path: ws_dir.to_string_lossy().into_owned(),
            })
            .expect("bind workspace")
        else {
            panic!("expected WorkspaceBound");
        };

        let AppResponse::CommandCwdOverrides(initial) = app
            .execute(AppCommand::SetCommandCwdOverride(CommandCwdOverride {
                workspace_id: workspace.id,
                command_id: "ex-2:cmd-1".into(),
                cwd: Some(".".into()),
            }))
            .expect("set cwd override on ex-2:cmd-1")
        else {
            panic!("expected CommandCwdOverrides");
        };
        assert_eq!(initial.get("ex-2:cmd-1").map(String::as_str), Some("."));

        // Live switch zh-CN -> en-US must preserve ex-2:cmd-1 override
        app.execute(AppCommand::UpdateSettings(UpdateSettingsPatch {
            locale: Some(Locale::EnUs),
            ..Default::default()
        }))
        .expect("switch to en-US");

        let AppResponse::CommandCwdOverrides(en_overrides) = app
            .execute(AppCommand::GetCommandCwdOverrides(
                WorkspaceTerminalRequest {
                    workspace_id: workspace.id,
                },
            ))
            .expect("get overrides in en-US")
        else {
            panic!("expected CommandCwdOverrides");
        };
        assert_eq!(
            en_overrides.get("ex-2:cmd-1").map(String::as_str),
            Some("."),
            "ex-2:cmd-1 cwd override must survive live zh-CN -> en-US switch"
        );

        // Live switch back en-US -> zh-CN must also preserve the override
        app.execute(AppCommand::UpdateSettings(UpdateSettingsPatch {
            locale: Some(Locale::ZhCn),
            ..Default::default()
        }))
        .expect("switch back to zh-CN");

        let AppResponse::CommandCwdOverrides(zh_overrides) = app
            .execute(AppCommand::GetCommandCwdOverrides(
                WorkspaceTerminalRequest {
                    workspace_id: workspace.id,
                },
            ))
            .expect("get overrides in zh-CN")
        else {
            panic!("expected CommandCwdOverrides");
        };
        assert_eq!(
            zh_overrides.get("ex-2:cmd-1").map(String::as_str),
            Some("."),
            "ex-2:cmd-1 cwd override must survive live en-US -> zh-CN switch"
        );

        // Mutating override in en-US must reflect when switching back to zh-CN
        app.execute(AppCommand::UpdateSettings(UpdateSettingsPatch {
            locale: Some(Locale::EnUs),
            ..Default::default()
        }))
        .expect("switch to en-US again");
        app.execute(AppCommand::SetCommandCwdOverride(CommandCwdOverride {
            workspace_id: workspace.id,
            command_id: "ex-2:cmd-1".into(),
            cwd: Some("task-api".into()),
        }))
        .expect("update override in en-US");

        app.execute(AppCommand::UpdateSettings(UpdateSettingsPatch {
            locale: Some(Locale::ZhCn),
            ..Default::default()
        }))
        .expect("switch to zh-CN after en-US update");
        let AppResponse::CommandCwdOverrides(updated_zh) = app
            .execute(AppCommand::GetCommandCwdOverrides(
                WorkspaceTerminalRequest {
                    workspace_id: workspace.id,
                },
            ))
            .expect("get updated overrides in zh-CN")
        else {
            panic!("expected CommandCwdOverrides");
        };
        assert_eq!(
            updated_zh.get("ex-2:cmd-1").map(String::as_str),
            Some("task-api")
        );

        // Switch to en-US and shut down to verify cold-start persistence across locales too
        app.execute(AppCommand::UpdateSettings(UpdateSettingsPatch {
            locale: Some(Locale::EnUs),
            ..Default::default()
        }))
        .expect("persist en-US before shutdown");
        app.shutdown().expect("shutdown");
    }

    // Reopen in en-US and rebind workspace: override must still resolve, and clearing it in en-US
    // must stay cleared when switching back to zh-CN (no stale resurrection).
    let reopened = App::open(AppConfig { data_dir }).expect("reopen app");
    reopened
        .execute(AppCommand::OpenCourse(OpenCourseRequest::Builtin {
            course_id: "go-goframe-practice".into(),
        }))
        .expect("reopen go-goframe-practice in en-US");
    let AppResponse::WorkspaceBound(workspace) = reopened
        .execute(AppCommand::BindWorkspace {
            path: ws_dir.to_string_lossy().into_owned(),
        })
        .expect("rebind workspace in en-US")
    else {
        panic!("expected WorkspaceBound");
    };
    let AppResponse::CommandCwdOverrides(cold_en) = reopened
        .execute(AppCommand::GetCommandCwdOverrides(
            WorkspaceTerminalRequest {
                workspace_id: workspace.id,
            },
        ))
        .expect("get cold-start overrides in en-US")
    else {
        panic!("expected CommandCwdOverrides");
    };
    assert_eq!(
        cold_en.get("ex-2:cmd-1").map(String::as_str),
        Some("task-api")
    );

    reopened
        .execute(AppCommand::SetCommandCwdOverride(CommandCwdOverride {
            workspace_id: workspace.id,
            command_id: "ex-2:cmd-1".into(),
            cwd: None,
        }))
        .expect("clear override in en-US");
    reopened
        .execute(AppCommand::UpdateSettings(UpdateSettingsPatch {
            locale: Some(Locale::ZhCn),
            ..Default::default()
        }))
        .expect("switch to zh-CN after clearing");
    let AppResponse::CommandCwdOverrides(cleared_zh) = reopened
        .execute(AppCommand::GetCommandCwdOverrides(
            WorkspaceTerminalRequest {
                workspace_id: workspace.id,
            },
        ))
        .expect("get cleared overrides in zh-CN")
    else {
        panic!("expected CommandCwdOverrides");
    };
    assert_eq!(cleared_zh.get("ex-2:cmd-1"), None);
    reopened.shutdown().expect("shutdown reopened");
}

#[test]
fn live_locale_switch_refreshes_progress_course_for_asymmetric_bilingual_pack_and_preserves_recents()
 {
    let dir = TempDir::new().expect("temp dir");
    let data_dir = dir.path().join("data");
    let pack_dir = dir.path().join("asymmetric-pack");
    let ws_dir = dir.path().join("workspace");
    fs::create_dir_all(pack_dir.join("starter")).expect("starter dir");
    fs::create_dir_all(&ws_dir).expect("workspace dir");
    fs::write(
        pack_dir.join("starter/main.ts"),
        "export const ok = true;\n",
    )
    .expect("starter");

    let manifest = json!({
        "schemaVersion": "1.0",
        "courseId": "asymmetric-bilingual",
        "title": "不对称双语课程",
        "description": "中文版有 2 个练习，英文版暂只有 1 个练习。",
        "language": "ts",
        "entryFile": "README.md",
        "checksFile": ".codelab-checks.json",
        "starterDir": "starter",
        "chapters": [
            { "chapterId": "ex-1", "title": "练习 1", "kind": "exercise", "match": { "anchor": "ex-1" } },
            { "chapterId": "ex-2", "title": "练习 2", "kind": "exercise", "match": { "anchor": "ex-2" } }
        ],
        "translations": {
            "en-US": {
                "title": "Asymmetric Bilingual Course",
                "entryFile": "README.en-US.md",
                "chapters": {
                    "ex-1": { "title": "Exercise 1" }
                }
            }
        }
    });
    fs::write(
        pack_dir.join("codelab.json"),
        serde_json::to_string_pretty(&manifest).expect("manifest"),
    )
    .expect("write manifest");

    let checks = json!({
        "schemaVersion": "1.0",
        "chapters": [
            {
                "chapterId": "ex-1",
                "checks": [
                    { "id": "s1", "title": "完成自检 1", "type": "self_check", "required": false }
                ]
            },
            {
                "chapterId": "ex-2",
                "checks": [
                    { "id": "s2", "title": "完成自检 2", "type": "self_check", "required": false }
                ]
            }
        ],
        "translations": {
            "en-US": {
                "chapters": {
                    "ex-1": { "s1": "Self-check 1" }
                }
            }
        }
    });
    fs::write(
        pack_dir.join(".codelab-checks.json"),
        serde_json::to_string_pretty(&checks).expect("checks"),
    )
    .expect("write checks");

    fs::write(
        pack_dir.join("README.md"),
        "# 不对称双语课程\n\n## 练习 1 {#ex-1}\n\n步骤 1。\n\n## 练习 2 {#ex-2}\n\n步骤 2。\n",
    )
    .expect("write README.md");
    fs::write(
        pack_dir.join("README.en-US.md"),
        "# Asymmetric Bilingual Course\n\n## Exercise 1 {#ex-1}\n\nStep 1.\n",
    )
    .expect("write README.en-US.md");

    let pack_path = fs::canonicalize(&pack_dir)
        .expect("canonical pack")
        .to_string_lossy()
        .into_owned();

    {
        let app = App::open(AppConfig {
            data_dir: data_dir.clone(),
        })
        .expect("open app");

        app.execute(AppCommand::GrantTrust(TrustSource {
            source_kind: TrustSourceKind::LocalPath,
            source: pack_path.clone(),
        }))
        .expect("grant trust");
        app.execute(AppCommand::OpenCourse(OpenCourseRequest::LocalPack {
            path: pack_path.clone(),
        }))
        .expect("open asymmetric pack in zh-CN");

        let AppResponse::WorkspaceBound(workspace) = app
            .execute(AppCommand::BindWorkspace {
                path: ws_dir.to_string_lossy().into_owned(),
            })
            .expect("bind workspace")
        else {
            panic!("expected WorkspaceBound");
        };

        // Complete both ex-1 and ex-2 in zh-CN (2/2)
        for chapter_id in ["ex-1", "ex-2"] {
            app.execute(AppCommand::CompleteExercise(ExerciseTarget {
                workspace_id: workspace.id,
                chapter_id: chapter_id.into(),
            }))
            .expect("complete exercise");
        }
        let AppResponse::Progress(zh_progress) = app
            .execute(AppCommand::GetProgress(WorkspaceTerminalRequest {
                workspace_id: workspace.id,
            }))
            .expect("get zh progress")
        else {
            panic!("expected Progress");
        };
        assert_eq!(zh_progress.completed_exercises, 2);
        assert_eq!(zh_progress.total_exercises, 2);

        // Live switch to en-US (only ex-1 exists -> total_exercises = 1)
        let events = app.subscribe();
        app.execute(AppCommand::UpdateSettings(UpdateSettingsPatch {
            locale: Some(Locale::EnUs),
            ..Default::default()
        }))
        .expect("switch to en-US");

        let drained: Vec<_> = std::iter::from_fn(|| events.try_recv().ok()).collect();
        assert!(
            drained.iter().any(|ev| matches!(
                ev,
                AppEvent::ProgressUpdated(p) if p.completed_exercises == 1 && p.total_exercises == 1
            )),
            "expected ProgressUpdated(1/1) on asymmetric live locale switch, saw: {drained:?}"
        );
        assert!(
            drained.iter().any(|ev| matches!(
                ev,
                AppEvent::RecentsUpdated(items)
                    if items.iter().any(|r| r.completed_exercises == 1 && r.total_exercises == 1)
            )),
            "expected RecentsUpdated(1/1) on asymmetric live locale switch, saw: {drained:?}"
        );

        let AppResponse::Progress(en_progress) = app
            .execute(AppCommand::GetProgress(WorkspaceTerminalRequest {
                workspace_id: workspace.id,
            }))
            .expect("get en progress")
        else {
            panic!("expected Progress");
        };
        assert!(
            en_progress.completed_exercises <= en_progress.total_exercises,
            "completed_exercises ({}) must not exceed total_exercises ({})",
            en_progress.completed_exercises,
            en_progress.total_exercises
        );
        assert_eq!(en_progress.completed_exercises, 1);
        assert_eq!(en_progress.total_exercises, 1);

        // Mutate self-check s1 (triggers publish_progress_snapshot -> saves recents.json)
        let AppResponse::Progress(after_toggle) = app
            .execute(AppCommand::SetSelfCheck(SetSelfCheck {
                target: ExerciseTarget {
                    workspace_id: workspace.id,
                    chapter_id: "ex-1".into(),
                },
                check_id: "s1".into(),
                checked: true,
            }))
            .expect("toggle self-check s1")
        else {
            panic!("expected Progress");
        };
        assert_eq!(after_toggle.completed_exercises, 1);
        assert_eq!(after_toggle.total_exercises, 1);

        app.shutdown().expect("shutdown");
    }

    // Reopen and Bootstrap: recents.json must stay valid with zero recovery notices
    let reopened = App::open(AppConfig { data_dir }).expect("reopen app");
    let AppResponse::Bootstrap(bootstrap) = reopened
        .execute(AppCommand::Bootstrap)
        .expect("bootstrap reopened")
    else {
        panic!("expected Bootstrap");
    };
    assert!(
        bootstrap.recovery_notices.is_empty(),
        "recents.json must not be quarantined as corrupted: {:?}",
        bootstrap.recovery_notices
    );
    assert_eq!(bootstrap.recents.len(), 1);
    assert_eq!(bootstrap.recents[0].completed_exercises, 1);
    assert_eq!(bootstrap.recents[0].total_exercises, 1);

    // Switching back to zh-CN while open must restore 2/2 progress without losing ex-2 completion
    reopened
        .execute(AppCommand::OpenCourse(OpenCourseRequest::LocalPack {
            path: pack_path,
        }))
        .expect("reopen pack in en-US");
    let AppResponse::WorkspaceBound(workspace) = reopened
        .execute(AppCommand::BindWorkspace {
            path: ws_dir.to_string_lossy().into_owned(),
        })
        .expect("rebind workspace")
    else {
        panic!("expected WorkspaceBound");
    };
    reopened
        .execute(AppCommand::UpdateSettings(UpdateSettingsPatch {
            locale: Some(Locale::ZhCn),
            ..Default::default()
        }))
        .expect("switch back to zh-CN");
    let AppResponse::Progress(restored_zh) = reopened
        .execute(AppCommand::GetProgress(WorkspaceTerminalRequest {
            workspace_id: workspace.id,
        }))
        .expect("get restored zh progress")
    else {
        panic!("expected Progress");
    };
    assert_eq!(restored_zh.completed_exercises, 2);
    assert_eq!(restored_zh.total_exercises, 2);
    reopened.shutdown().expect("shutdown reopened");
}
