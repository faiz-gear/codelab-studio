use std::sync::{Arc, Mutex};

use codelab_core::{
    AcpAgentPreset, App, AppCommand, AppConfig, AppEvent, AppResponse, CourseLanguage,
    DailyActivity, ErrorCode, GLOBAL_DATA_SCHEMA_VERSION, GlobalSettings, LearningActivitySummary,
    Locale, RecordRecentWorkspaceInput, ShutdownReport, StoreKind, ThemeMode, TrustSource,
    TrustSourceKind, TutorSettingsPatch, UpdateSettingsPatch,
};
use tempfile::TempDir;

#[test]
fn cold_start_bootstrap_returns_default_settings_and_empty_collections() {
    let dir = TempDir::new().expect("temp dir");
    let app = App::open(AppConfig {
        data_dir: dir.path().to_path_buf(),
    })
    .expect("open app");

    let response = app.execute(AppCommand::Bootstrap).expect("bootstrap");

    match response {
        AppResponse::Bootstrap(bootstrap) => {
            assert_eq!(
                bootstrap.settings,
                GlobalSettings {
                    home_theme: ThemeMode::Light,
                    workbench_theme: ThemeMode::Dark,
                    code_font_size: 13.5,
                    locale: Locale::ZhCn,
                    preferred_ide: Default::default(),
                    tutor: Default::default(),
                }
            );
            assert!(bootstrap.recents.is_empty());
            assert!(bootstrap.trust_entries.is_empty());
            assert!(bootstrap.recovery_notices.is_empty());
        }
        other => panic!("expected Bootstrap response, got {other:?}"),
    }
}

#[test]
fn updating_settings_emits_event_and_persists_across_restart() {
    let dir = TempDir::new().expect("temp dir");
    let app = App::open(AppConfig {
        data_dir: dir.path().to_path_buf(),
    })
    .expect("open app");
    let events = app.subscribe();

    let updated = app
        .execute(AppCommand::UpdateSettings(UpdateSettingsPatch {
            home_theme: Some(ThemeMode::Dark),
            workbench_theme: Some(ThemeMode::Light),
            code_font_size: Some(15.0),
            locale: Some(Locale::EnUs),
            ..Default::default()
        }))
        .expect("update settings");

    let expected = GlobalSettings {
        home_theme: ThemeMode::Dark,
        workbench_theme: ThemeMode::Light,
        code_font_size: 15.0,
        locale: Locale::EnUs,
        preferred_ide: Default::default(),
        tutor: Default::default(),
    };
    assert_eq!(updated, AppResponse::Settings(expected.clone()));
    assert_eq!(
        events.try_recv().expect("event"),
        AppEvent::SettingsUpdated(expected.clone())
    );

    // No leftover temp files after atomic rename
    let leftover_tmps: Vec<_> = std::fs::read_dir(dir.path())
        .expect("read dir")
        .filter_map(Result::ok)
        .filter(|entry| entry.file_name().to_string_lossy().contains(".tmp."))
        .collect();
    assert!(
        leftover_tmps.is_empty(),
        "found temp files: {leftover_tmps:?}"
    );

    drop(app);

    let restarted = App::open(AppConfig {
        data_dir: dir.path().to_path_buf(),
    })
    .expect("reopen app");
    assert_eq!(
        restarted
            .execute(AppCommand::GetSettings)
            .expect("get settings"),
        AppResponse::Settings(expected)
    );
}

#[test]
fn updating_settings_rejects_invalid_code_font_size_with_domain_error() {
    let dir = TempDir::new().expect("temp dir");
    let app = App::open(AppConfig {
        data_dir: dir.path().to_path_buf(),
    })
    .expect("open app");

    for invalid_size in [10.0_f32, 24.0_f32, f32::NAN, f32::INFINITY] {
        let err = app
            .execute(AppCommand::UpdateSettings(UpdateSettingsPatch {
                code_font_size: Some(invalid_size),
                ..Default::default()
            }))
            .expect_err("expected invalid font size error");
        assert_eq!(err.code, ErrorCode::InvalidCodeFontSize);
    }

    assert_eq!(
        app.execute(AppCommand::GetSettings).expect("get settings"),
        AppResponse::Settings(GlobalSettings::default())
    );
}

#[test]
fn recent_workspaces_deduplicate_order_persist_and_remove() {
    let dir = TempDir::new().expect("temp dir");
    let app = App::open(AppConfig {
        data_dir: dir.path().to_path_buf(),
    })
    .expect("open app");
    let events = app.subscribe();

    let first_ws = dir.path().join("ws-go");
    let second_ws = dir.path().join("ws-ts");

    app.execute(AppCommand::RecordRecentWorkspace(
        RecordRecentWorkspaceInput {
            workspace_path: first_ws.to_string_lossy().into_owned(),
            course_id: "go-goframe".into(),
            course_title: "Go 与 GoFrame 开发实践".into(),
            language: CourseLanguage::Go,
            completed_exercises: 4,
            total_exercises: 10,
        },
    ))
    .expect("record first");

    let _ = events.try_recv().expect("first recents event");

    app.execute(AppCommand::RecordRecentWorkspace(
        RecordRecentWorkspaceInput {
            workspace_path: second_ws.to_string_lossy().into_owned(),
            course_id: "ts-pipeline".into(),
            course_title: "TypeScript 数据流水线实战".into(),
            language: CourseLanguage::JsTs,
            completed_exercises: 2,
            total_exercises: 8,
        },
    ))
    .expect("record second");

    let _ = events.try_recv().expect("second recents event");

    // Re-recording the first workspace with updated progress promotes it to index 0
    app.execute(AppCommand::RecordRecentWorkspace(
        RecordRecentWorkspaceInput {
            workspace_path: first_ws.to_string_lossy().into_owned(),
            course_id: "go-goframe".into(),
            course_title: "Go 与 GoFrame 开发实践".into(),
            language: CourseLanguage::Go,
            completed_exercises: 5,
            total_exercises: 10,
        },
    ))
    .expect("promote first");

    match events.try_recv().expect("third recents event") {
        AppEvent::RecentsUpdated(recents) => {
            assert_eq!(recents.len(), 2);
            assert_eq!(recents[0].course_id, "go-goframe");
            assert_eq!(recents[0].completed_exercises, 5);
            assert_eq!(recents[1].course_id, "ts-pipeline");
        }
        other => panic!("expected RecentsUpdated, got {other:?}"),
    }

    drop(app);

    let restarted = App::open(AppConfig {
        data_dir: dir.path().to_path_buf(),
    })
    .expect("reopen");

    match restarted
        .execute(AppCommand::ListRecents)
        .expect("list recents")
    {
        AppResponse::Recents(recents) => {
            assert_eq!(recents.len(), 2);
            assert_eq!(recents[0].course_id, "go-goframe");
            assert_eq!(recents[0].completed_exercises, 5);
        }
        other => panic!("expected Recents, got {other:?}"),
    }

    match restarted
        .execute(AppCommand::RemoveRecentWorkspace {
            workspace_path: first_ws.to_string_lossy().into_owned(),
        })
        .expect("remove recent")
    {
        AppResponse::Recents(recents) => {
            assert_eq!(recents.len(), 1);
            assert_eq!(recents[0].course_id, "ts-pipeline");
        }
        other => panic!("expected Recents, got {other:?}"),
    }
}

#[test]
fn recording_invalid_recent_workspace_returns_structured_domain_errors() {
    let dir = TempDir::new().expect("temp dir");
    let app = App::open(AppConfig {
        data_dir: dir.path().to_path_buf(),
    })
    .expect("open app");

    let rel_err = app
        .execute(AppCommand::RecordRecentWorkspace(
            RecordRecentWorkspaceInput {
                workspace_path: "relative/path".into(),
                course_id: "go-1".into(),
                course_title: "Go".into(),
                language: CourseLanguage::Go,
                completed_exercises: 0,
                total_exercises: 5,
            },
        ))
        .expect_err("relative path must fail");
    assert_eq!(rel_err.code, ErrorCode::InvalidWorkspacePath);

    let meta_err = app
        .execute(AppCommand::RecordRecentWorkspace(
            RecordRecentWorkspaceInput {
                workspace_path: dir.path().join("ws").to_string_lossy().into_owned(),
                course_id: "   ".into(),
                course_title: "Go".into(),
                language: CourseLanguage::Go,
                completed_exercises: 0,
                total_exercises: 5,
            },
        ))
        .expect_err("blank course id must fail");
    assert_eq!(meta_err.code, ErrorCode::InvalidCourseMetadata);

    let count_err = app
        .execute(AppCommand::RecordRecentWorkspace(
            RecordRecentWorkspaceInput {
                workspace_path: dir.path().join("ws").to_string_lossy().into_owned(),
                course_id: "go-1".into(),
                course_title: "Go".into(),
                language: CourseLanguage::Go,
                completed_exercises: 6,
                total_exercises: 5,
            },
        ))
        .expect_err("completed > total must fail");
    assert_eq!(count_err.code, ErrorCode::InvalidProgressCount);
}

#[test]
fn trust_registry_normalizes_sources_persists_and_revokes() {
    let dir = TempDir::new().expect("temp dir");
    let app = App::open(AppConfig {
        data_dir: dir.path().to_path_buf(),
    })
    .expect("open app");
    let events = app.subscribe();

    let course_dir = dir.path().join("external-course");
    std::fs::create_dir_all(&course_dir).expect("create course dir");

    // Untrusted by default
    match app
        .execute(AppCommand::CheckTrust(TrustSource {
            source_kind: TrustSourceKind::GitRepo,
            source: "https://GitHub.com/faiz-gear/sample-pack.git/".into(),
        }))
        .expect("check untrusted")
    {
        AppResponse::TrustState(state) => {
            assert!(!state.trusted);
            assert_eq!(
                state.normalized_source,
                "https://github.com/faiz-gear/sample-pack"
            );
        }
        other => panic!("expected TrustState, got {other:?}"),
    }

    // Grant git trust with uppercase host + .git suffix
    app.execute(AppCommand::GrantTrust(TrustSource {
        source_kind: TrustSourceKind::GitRepo,
        source: "https://GitHub.com/faiz-gear/sample-pack.git".into(),
    }))
    .expect("grant git trust");
    assert!(matches!(
        events.try_recv().expect("trust event"),
        AppEvent::TrustUpdated(entries) if entries.len() == 1
    ));

    // Grant local path trust with unnormalized segment
    let messy_local = format!("{}/./", course_dir.display());
    app.execute(AppCommand::GrantTrust(TrustSource {
        source_kind: TrustSourceKind::LocalPath,
        source: messy_local,
    }))
    .expect("grant local trust");
    let _ = events.try_recv().expect("second trust event");

    drop(app);

    let restarted = App::open(AppConfig {
        data_dir: dir.path().to_path_buf(),
    })
    .expect("reopen app");

    match restarted
        .execute(AppCommand::CheckTrust(TrustSource {
            source_kind: TrustSourceKind::GitRepo,
            source: "https://github.com/faiz-gear/sample-pack/".into(),
        }))
        .expect("check git trust after restart")
    {
        AppResponse::TrustState(state) => assert!(state.trusted),
        other => panic!("expected TrustState, got {other:?}"),
    }

    match restarted
        .execute(AppCommand::CheckTrust(TrustSource {
            source_kind: TrustSourceKind::LocalPath,
            source: course_dir.to_string_lossy().into_owned(),
        }))
        .expect("check local trust after restart")
    {
        AppResponse::TrustState(state) => assert!(state.trusted),
        other => panic!("expected TrustState, got {other:?}"),
    }

    restarted
        .execute(AppCommand::RevokeTrust(TrustSource {
            source_kind: TrustSourceKind::GitRepo,
            source: "https://github.com/faiz-gear/sample-pack".into(),
        }))
        .expect("revoke trust");

    match restarted
        .execute(AppCommand::ListTrustEntries)
        .expect("list trust")
    {
        AppResponse::TrustEntries(entries) => {
            assert_eq!(entries.len(), 1);
            assert_eq!(entries[0].source_kind, TrustSourceKind::LocalPath);
        }
        other => panic!("expected TrustEntries, got {other:?}"),
    }
}

#[test]
fn trust_commands_reject_invalid_sources_with_domain_error() {
    let dir = TempDir::new().expect("temp dir");
    let app = App::open(AppConfig {
        data_dir: dir.path().to_path_buf(),
    })
    .expect("open app");

    let bad_local = app
        .execute(AppCommand::GrantTrust(TrustSource {
            source_kind: TrustSourceKind::LocalPath,
            source: "relative/course".into(),
        }))
        .expect_err("relative local path must fail");
    assert_eq!(bad_local.code, ErrorCode::InvalidTrustSource);

    let bad_git = app
        .execute(AppCommand::GrantTrust(TrustSource {
            source_kind: TrustSourceKind::GitRepo,
            source: "not-a-git-url".into(),
        }))
        .expect_err("invalid git url must fail");
    assert_eq!(bad_git.code, ErrorCode::InvalidTrustSource);
}

#[test]
fn corrupted_global_stores_recover_including_invalid_utf8_bytes() {
    let dir = TempDir::new().expect("temp dir");

    // 1. Non-UTF-8 binary corruption for settings
    std::fs::write(
        dir.path().join("settings.json"),
        [0xff_u8, 0xfe, 0x00, 0x80],
    )
    .expect("write non-utf8 settings");

    // 2. Truncated / broken JSON for recents
    std::fs::write(dir.path().join("recents.json"), "{broken json").expect("write corrupt recents");

    // 3. Unsupported schema version for trust
    std::fs::write(
        dir.path().join("trust.json"),
        r#"{"schemaVersion":999,"data":[]}"#,
    )
    .expect("write bad version trust");

    let app = App::open(AppConfig {
        data_dir: dir.path().to_path_buf(),
    })
    .expect("open with recovery");

    match app.execute(AppCommand::Bootstrap).expect("bootstrap") {
        AppResponse::Bootstrap(bootstrap) => {
            assert_eq!(bootstrap.settings, GlobalSettings::default());
            assert!(bootstrap.recents.is_empty());
            assert!(bootstrap.trust_entries.is_empty());
            assert_eq!(bootstrap.recovery_notices.len(), 3);

            let recovered_stores: Vec<StoreKind> =
                bootstrap.recovery_notices.iter().map(|n| n.store).collect();
            assert_eq!(
                recovered_stores,
                vec![StoreKind::Settings, StoreKind::Recents, StoreKind::Trust]
            );

            for notice in &bootstrap.recovery_notices {
                assert_eq!(notice.error_code, ErrorCode::StorageCorrupted);
                let backup = notice.backup_path.as_deref().expect("backup path");
                assert!(
                    std::path::Path::new(backup).exists(),
                    "backup missing: {backup}"
                );
            }
        }
        other => panic!("expected Bootstrap, got {other:?}"),
    }

    drop(app);

    // Out-of-bounds domain value inside valid JSON envelope also recovers
    std::fs::write(
        dir.path().join("settings.json"),
        r#"{"schemaVersion":1,"data":{"theme":"dark","accent":"blue","codeFontSize":99.0,"locale":"en-US"}}"#,
    )
    .expect("write out-of-range settings");

    let recovered_again = App::open(AppConfig {
        data_dir: dir.path().to_path_buf(),
    })
    .expect("reopen with domain validation recovery");

    match recovered_again
        .execute(AppCommand::Bootstrap)
        .expect("bootstrap")
    {
        AppResponse::Bootstrap(bootstrap) => {
            assert_eq!(bootstrap.settings, GlobalSettings::default());
            assert_eq!(bootstrap.recovery_notices.len(), 1);
            assert_eq!(bootstrap.recovery_notices[0].store, StoreKind::Settings);
        }
        other => panic!("expected Bootstrap, got {other:?}"),
    }

    drop(recovered_again);

    // Subsequent clean restart yields zero recovery notices
    let clean = App::open(AppConfig {
        data_dir: dir.path().to_path_buf(),
    })
    .expect("reopen clean");

    match clean.execute(AppCommand::Bootstrap).expect("bootstrap") {
        AppResponse::Bootstrap(bootstrap) => {
            assert!(bootstrap.recovery_notices.is_empty());
        }
        other => panic!("expected Bootstrap, got {other:?}"),
    }
}

#[test]
fn shutdown_executes_cleanup_hooks_once_and_emits_event() {
    let dir = TempDir::new().expect("temp dir");
    let app = App::open(AppConfig {
        data_dir: dir.path().to_path_buf(),
    })
    .expect("open app");
    let events = app.subscribe();

    let order = Arc::new(Mutex::new(Vec::<&'static str>::new()));
    let order1 = Arc::clone(&order);
    app.register_cleanup_hook(
        "pty",
        Box::new(move || {
            order1.lock().unwrap().push("pty");
            Ok(())
        }),
    );
    let order2 = Arc::clone(&order);
    app.register_cleanup_hook(
        "daemon",
        Box::new(move || {
            order2.lock().unwrap().push("daemon");
            Ok(())
        }),
    );

    let first = app.execute(AppCommand::Shutdown).expect("shutdown");
    assert_eq!(
        first,
        AppResponse::Shutdown(ShutdownReport {
            already_shut_down: false,
            hooks_executed: 2,
        })
    );
    assert_eq!(*order.lock().unwrap(), vec!["daemon", "pty"]);
    assert_eq!(
        events.try_recv().expect("shutdown event"),
        AppEvent::ShutdownCompleted(ShutdownReport {
            already_shut_down: false,
            hooks_executed: 2,
        })
    );

    let second = app.shutdown().expect("idempotent shutdown");
    assert_eq!(
        second,
        ShutdownReport {
            already_shut_down: true,
            hooks_executed: 0,
        }
    );
    assert_eq!(*order.lock().unwrap(), vec!["daemon", "pty"]);
}

#[test]
fn shutdown_runs_all_hooks_even_if_one_fails_and_returns_domain_error() {
    let dir = TempDir::new().expect("temp dir");
    let app = App::open(AppConfig {
        data_dir: dir.path().to_path_buf(),
    })
    .expect("open app");

    let ran_first = Arc::new(Mutex::new(false));
    let ran_first_clone = Arc::clone(&ran_first);
    app.register_cleanup_hook(
        "first",
        Box::new(move || {
            *ran_first_clone.lock().unwrap() = true;
            Ok(())
        }),
    );
    app.register_cleanup_hook(
        "failing",
        Box::new(|| Err("simulated cleanup failure".into())),
    );

    let err = app.shutdown().expect_err("expected ShutdownFailed");
    assert_eq!(err.code, ErrorCode::ShutdownFailed);
    assert!(*ran_first.lock().unwrap(), "remaining hook must still run");
}

#[test]
fn ipc_wire_json_roundtrips_commands_responses_and_domain_errors() {
    let dir = TempDir::new().expect("temp dir");
    let app = App::open(AppConfig {
        data_dir: dir.path().to_path_buf(),
    })
    .expect("open app");

    let raw_cmd = r#"{"type":"updateSettings","payload":{"homeTheme":"dark","workbenchTheme":"light","codeFontSize":12.5,"locale":"en-US"}}"#;
    let cmd: AppCommand = serde_json::from_str(raw_cmd).expect("parse command JSON");
    let response = app.execute(cmd).expect("execute");
    let serialized = serde_json::to_value(&response).expect("serialize response");

    assert_eq!(serialized["type"], "settings");
    assert_eq!(serialized["payload"]["homeTheme"], "dark");
    assert_eq!(serialized["payload"]["workbenchTheme"], "light");
    assert!(serialized["payload"].get("theme").is_none());
    assert!(serialized["payload"].get("accent").is_none());
    assert_eq!(serialized["payload"]["codeFontSize"], 12.5);
    assert_eq!(serialized["payload"]["locale"], "en-US");

    let bad_cmd: AppCommand =
        serde_json::from_str(r#"{"type":"updateSettings","payload":{"codeFontSize":4.0}}"#)
            .expect("parse invalid font command");
    let err = app.execute(bad_cmd).expect_err("expected error");
    let err_json = serde_json::to_value(&err).expect("serialize DomainError");
    assert_eq!(err_json["code"], "INVALID_CODE_FONT_SIZE");
    assert_eq!(err_json["details"]["min"], "11");
    assert_eq!(err_json["details"]["max"], "20");
}

#[test]
fn fresh_tutor_presets_use_compatible_acp_adapter_commands() {
    assert_eq!(
        AcpAgentPreset::ClaudeCode.default_command(),
        "claude-agent-acp"
    );
    assert_eq!(AcpAgentPreset::GeminiCli.default_command(), "gemini --acp");
    assert_eq!(AcpAgentPreset::CodexCli.default_command(), "codex-acp");
    assert_eq!(AcpAgentPreset::OpenCode.default_command(), "opencode acp");
    assert_eq!(AcpAgentPreset::Custom.default_command(), "");

    let dir = TempDir::new().expect("temp dir");
    let app = App::open(AppConfig {
        data_dir: dir.path().to_path_buf(),
    })
    .expect("open app");

    let AppResponse::Bootstrap(bootstrap) = app.execute(AppCommand::Bootstrap).expect("bootstrap")
    else {
        panic!("expected Bootstrap");
    };
    assert_eq!(bootstrap.settings.tutor.preset, AcpAgentPreset::ClaudeCode);
    assert_eq!(bootstrap.settings.tutor.command, "claude-agent-acp");

    let AppResponse::Settings(codex_settings) = app
        .execute(AppCommand::UpdateSettings(UpdateSettingsPatch {
            tutor: Some(TutorSettingsPatch {
                preset: Some(AcpAgentPreset::CodexCli),
                ..Default::default()
            }),
            ..Default::default()
        }))
        .expect("switch to codex preset")
    else {
        panic!("expected Settings");
    };
    assert_eq!(codex_settings.tutor.preset, AcpAgentPreset::CodexCli);
    assert_eq!(codex_settings.tutor.command, "codex-acp");
}

#[test]
fn legacy_claude_and_codex_settings_migrate_in_place_without_quarantining_other_stores() {
    assert_eq!(
        GLOBAL_DATA_SCHEMA_VERSION, 1,
        "GLOBAL_DATA_SCHEMA_VERSION is shared across all 8 JsonStore files and must not bump"
    );

    for (preset_json, legacy_cmd, expected_preset, expected_cmd) in [
        (
            "claudeCode",
            "claude --acp",
            AcpAgentPreset::ClaudeCode,
            "claude-agent-acp",
        ),
        (
            "codexCli",
            "codex --acp",
            AcpAgentPreset::CodexCli,
            "codex-acp",
        ),
    ] {
        let dir = TempDir::new().expect("temp dir");
        std::fs::write(
            dir.path().join("settings.json"),
            serde_json::json!({
                "schemaVersion": 1,
                "data": {
                    "theme": "dark",
                    "accent": "violet",
                    "codeFontSize": 14.0,
                    "locale": "en-US",
                    "preferredIde": "cursor",
                    "tutor": {
                        "preset": preset_json,
                        "command": legacy_cmd,
                        "permissionPolicy": "strict_ask_all",
                        "teachingStyle": "direct"
                    }
                }
            })
            .to_string(),
        )
        .expect("write legacy settings");
        std::fs::write(
            dir.path().join("trust.json"),
            serde_json::json!({
                "schemaVersion": 1,
                "data": [{
                    "sourceKind": "gitRepo",
                    "normalizedSource": "https://github.com/faiz-gear/sample-pack",
                    "trustedAt": "2026-01-01T00:00:00Z"
                }]
            })
            .to_string(),
        )
        .expect("write trust store");

        let app = App::open(AppConfig {
            data_dir: dir.path().to_path_buf(),
        })
        .expect("open app with legacy settings");
        let AppResponse::Bootstrap(bootstrap) =
            app.execute(AppCommand::Bootstrap).expect("bootstrap")
        else {
            panic!("expected Bootstrap");
        };

        assert!(
            bootstrap.recovery_notices.is_empty(),
            "legacy settings migration must not quarantine stores: {:?}",
            bootstrap.recovery_notices
        );
        assert_eq!(bootstrap.trust_entries.len(), 1);
        assert_eq!(bootstrap.settings.home_theme, ThemeMode::Dark);
        assert_eq!(bootstrap.settings.workbench_theme, ThemeMode::Dark);
        assert_eq!(bootstrap.settings.tutor.preset, expected_preset);
        assert_eq!(bootstrap.settings.tutor.command, expected_cmd);

        // Persisted atomically to settings.json on load.
        let disk_settings: serde_json::Value = serde_json::from_str(
            &std::fs::read_to_string(dir.path().join("settings.json")).expect("read settings.json"),
        )
        .expect("parse migrated settings.json");
        assert_eq!(disk_settings["schemaVersion"], 1);
        assert_eq!(disk_settings["data"]["tutor"]["command"], expected_cmd);

        // No .corrupt.* backup files created.
        let corrupt_files: Vec<_> = std::fs::read_dir(dir.path())
            .expect("read dir")
            .filter_map(Result::ok)
            .filter(|e| e.file_name().to_string_lossy().contains(".corrupt."))
            .collect();
        assert!(
            corrupt_files.is_empty(),
            "unexpected corrupt backups: {corrupt_files:?}"
        );
    }
}

#[test]
fn custom_tutor_commands_are_preserved_across_restarts_for_every_preset() {
    for (preset, custom_cmd) in [
        (
            AcpAgentPreset::ClaudeCode,
            "/opt/adapters/claude-agent-acp --verbose",
        ),
        (
            AcpAgentPreset::CodexCli,
            "/opt/adapters/codex-acp --profile dev",
        ),
        (AcpAgentPreset::Custom, "claude --acp"),
        (AcpAgentPreset::Custom, "codex --acp"),
    ] {
        let dir = TempDir::new().expect("temp dir");
        {
            let app = App::open(AppConfig {
                data_dir: dir.path().to_path_buf(),
            })
            .expect("open app");
            app.execute(AppCommand::UpdateSettings(UpdateSettingsPatch {
                tutor: Some(TutorSettingsPatch {
                    preset: Some(preset),
                    command: Some(custom_cmd.to_owned()),
                    ..Default::default()
                }),
                ..Default::default()
            }))
            .expect("save custom tutor command");
        }

        let restarted = App::open(AppConfig {
            data_dir: dir.path().to_path_buf(),
        })
        .expect("reopen app");
        let AppResponse::Settings(settings) = restarted
            .execute(AppCommand::GetSettings)
            .expect("get settings")
        else {
            panic!("expected Settings");
        };
        assert_eq!(settings.tutor.preset, preset);
        assert_eq!(settings.tutor.command, custom_cmd);
    }
}

#[test]
fn dual_scene_themes_default_and_persist_independently_across_restarts() {
    let dir = TempDir::new().expect("temp dir");
    let app = App::open(AppConfig {
        data_dir: dir.path().to_path_buf(),
    })
    .expect("open app");
    let events = app.subscribe();

    let AppResponse::Bootstrap(bootstrap) = app.execute(AppCommand::Bootstrap).expect("bootstrap")
    else {
        panic!("expected Bootstrap");
    };
    assert_eq!(bootstrap.settings.home_theme, ThemeMode::Light);
    assert_eq!(bootstrap.settings.workbench_theme, ThemeMode::Dark);

    // Updating homeTheme must not clobber workbenchTheme.
    let AppResponse::Settings(after_home) = app
        .execute(AppCommand::UpdateSettings(UpdateSettingsPatch {
            home_theme: Some(ThemeMode::Dark),
            ..Default::default()
        }))
        .expect("update homeTheme")
    else {
        panic!("expected Settings");
    };
    assert_eq!(after_home.home_theme, ThemeMode::Dark);
    assert_eq!(after_home.workbench_theme, ThemeMode::Dark);
    assert_eq!(
        events.try_recv().expect("homeTheme event"),
        AppEvent::SettingsUpdated(after_home.clone())
    );

    // Updating workbenchTheme must not clobber homeTheme.
    let AppResponse::Settings(after_workbench) = app
        .execute(AppCommand::UpdateSettings(UpdateSettingsPatch {
            workbench_theme: Some(ThemeMode::Light),
            ..Default::default()
        }))
        .expect("update workbenchTheme")
    else {
        panic!("expected Settings");
    };
    assert_eq!(after_workbench.home_theme, ThemeMode::Dark);
    assert_eq!(after_workbench.workbench_theme, ThemeMode::Light);
    assert_eq!(
        events.try_recv().expect("workbenchTheme event"),
        AppEvent::SettingsUpdated(after_workbench.clone())
    );

    drop(app);

    let restarted = App::open(AppConfig {
        data_dir: dir.path().to_path_buf(),
    })
    .expect("reopen app");
    let AppResponse::Settings(persisted) = restarted
        .execute(AppCommand::GetSettings)
        .expect("get settings after restart")
    else {
        panic!("expected Settings");
    };
    assert_eq!(persisted.home_theme, ThemeMode::Dark);
    assert_eq!(persisted.workbench_theme, ThemeMode::Light);
}

#[test]
fn legacy_settings_without_dual_scene_themes_load_losslessly_with_theme_fallback() {
    for (legacy_theme, expected_home) in [("dark", ThemeMode::Dark), ("light", ThemeMode::Light)] {
        let dir = TempDir::new().expect("temp dir");
        std::fs::write(
            dir.path().join("settings.json"),
            serde_json::json!({
                "schemaVersion": GLOBAL_DATA_SCHEMA_VERSION,
                "data": {
                    "theme": legacy_theme,
                    "accent": "blue",
                    "codeFontSize": 15.0,
                    "locale": "en-US",
                    "preferredIde": "goLand"
                }
            })
            .to_string(),
        )
        .expect("write legacy settings.json");

        let app = App::open(AppConfig {
            data_dir: dir.path().to_path_buf(),
        })
        .expect("open app");
        let AppResponse::Bootstrap(bootstrap) =
            app.execute(AppCommand::Bootstrap).expect("bootstrap")
        else {
            panic!("expected Bootstrap");
        };

        assert!(
            bootstrap.recovery_notices.is_empty(),
            "legacy settings must not trigger recovery: {:?}",
            bootstrap.recovery_notices
        );
        assert_eq!(bootstrap.settings.home_theme, expected_home);
        assert_eq!(bootstrap.settings.workbench_theme, ThemeMode::Dark);
        assert_eq!(bootstrap.settings.code_font_size, 15.0);
        assert_eq!(bootstrap.settings.locale, Locale::EnUs);
        assert_eq!(
            bootstrap.settings.preferred_ide,
            codelab_core::ExternalIde::GoLand
        );

        let serialized_settings =
            serde_json::to_value(&bootstrap.settings).expect("serialize settings");
        assert!(serialized_settings.get("theme").is_none());
        assert!(serialized_settings.get("accent").is_none());

        let corrupt_files: Vec<_> = std::fs::read_dir(dir.path())
            .expect("read dir")
            .filter_map(Result::ok)
            .filter(|e| e.file_name().to_string_lossy().contains(".corrupt."))
            .collect();
        assert!(
            corrupt_files.is_empty(),
            "unexpected corrupt backups: {corrupt_files:?}"
        );
    }

    // Also verify IPC wire JSON roundtrip for homeTheme / workbenchTheme
    let dir = TempDir::new().expect("temp dir");
    let app = App::open(AppConfig {
        data_dir: dir.path().to_path_buf(),
    })
    .expect("open app");
    let cmd: AppCommand = serde_json::from_str(
        r#"{"type":"updateSettings","payload":{"homeTheme":"dark","workbenchTheme":"light"}}"#,
    )
    .expect("parse dual-scene patch JSON");
    let response = app.execute(cmd).expect("execute patch");
    let json = serde_json::to_value(&response).expect("serialize response");
    assert_eq!(json["type"], "settings");
    assert_eq!(json["payload"]["homeTheme"], "dark");
    assert_eq!(json["payload"]["workbenchTheme"], "light");
}

#[test]
fn learning_activity_starts_empty_and_recovers_from_corrupt_store() {
    let dir = TempDir::new().expect("temp dir");
    {
        let app = App::open(AppConfig {
            data_dir: dir.path().to_path_buf(),
        })
        .expect("open app");

        let AppResponse::Bootstrap(bootstrap) =
            app.execute(AppCommand::Bootstrap).expect("bootstrap")
        else {
            panic!("expected Bootstrap");
        };
        assert_eq!(
            bootstrap.activity,
            LearningActivitySummary {
                days: Vec::new(),
                current_streak_days: 0,
                total_completed: 0,
            }
        );
        assert!(bootstrap.recovery_notices.is_empty());
        assert!(!dir.path().join("activity.json").exists());
    }

    // Corrupt JSON -> quarantined + recovery notice
    std::fs::write(dir.path().join("activity.json"), "{broken activity").expect("write corrupt");
    {
        let app = App::open(AppConfig {
            data_dir: dir.path().to_path_buf(),
        })
        .expect("open with corrupt activity");
        let AppResponse::Bootstrap(bootstrap) =
            app.execute(AppCommand::Bootstrap).expect("bootstrap")
        else {
            panic!("expected Bootstrap");
        };
        assert_eq!(bootstrap.activity, LearningActivitySummary::default());
        assert_eq!(bootstrap.recovery_notices.len(), 1);
        assert_eq!(bootstrap.recovery_notices[0].store, StoreKind::Activity);
        assert_eq!(
            bootstrap.recovery_notices[0].error_code,
            ErrorCode::StorageCorrupted
        );
        let backup = bootstrap.recovery_notices[0]
            .backup_path
            .as_deref()
            .expect("backup path");
        assert!(std::path::Path::new(backup).exists());
    }

    // Domain-invalid payloads (invalid date, zero count, duplicate date) -> quarantined + recovered
    for invalid_payload in [
        vec![DailyActivity {
            date: "2026-02-30".into(),
            completed_count: 1,
        }],
        vec![DailyActivity {
            date: "2026-04-01".into(),
            completed_count: 0,
        }],
        vec![
            DailyActivity {
                date: "2026-04-01".into(),
                completed_count: 1,
            },
            DailyActivity {
                date: "2026-04-01".into(),
                completed_count: 2,
            },
        ],
    ] {
        std::fs::write(
            dir.path().join("activity.json"),
            serde_json::json!({
                "schemaVersion": GLOBAL_DATA_SCHEMA_VERSION,
                "data": invalid_payload
            })
            .to_string(),
        )
        .expect("write domain-invalid activity");
        let app = App::open(AppConfig {
            data_dir: dir.path().to_path_buf(),
        })
        .expect("open with invalid activity");
        let AppResponse::Bootstrap(bootstrap) =
            app.execute(AppCommand::Bootstrap).expect("bootstrap")
        else {
            panic!("expected Bootstrap");
        };
        assert_eq!(bootstrap.activity, LearningActivitySummary::default());
        assert_eq!(bootstrap.recovery_notices.len(), 1);
        assert_eq!(bootstrap.recovery_notices[0].store, StoreKind::Activity);
    }

    // Clean restart yields zero recovery notices
    let clean = App::open(AppConfig {
        data_dir: dir.path().to_path_buf(),
    })
    .expect("reopen clean");
    let AppResponse::Bootstrap(bootstrap) =
        clean.execute(AppCommand::Bootstrap).expect("bootstrap")
    else {
        panic!("expected Bootstrap");
    };
    assert!(bootstrap.recovery_notices.is_empty());
    assert_eq!(bootstrap.activity, LearningActivitySummary::default());
}

fn seed_activity_days(dir: &std::path::Path, days: &[DailyActivity]) {
    std::fs::write(
        dir.join("activity.json"),
        serde_json::json!({
            "schemaVersion": GLOBAL_DATA_SCHEMA_VERSION,
            "data": days
        })
        .to_string(),
    )
    .expect("seed activity.json");
}

#[test]
fn learning_activity_computes_streak_for_today_yesterday_and_gaps() {
    use chrono::{Duration, Local};

    let today = Local::now().date_naive();
    let day = |offset: i64| {
        (today - Duration::days(offset))
            .format("%Y-%m-%d")
            .to_string()
    };

    // 1. Consecutive 3 days ending today (out-of-order on disk -> sorted ascending in summary)
    {
        let dir = TempDir::new().expect("temp dir");
        seed_activity_days(
            dir.path(),
            &[
                DailyActivity {
                    date: day(0),
                    completed_count: 2,
                },
                DailyActivity {
                    date: day(2),
                    completed_count: 1,
                },
                DailyActivity {
                    date: day(1),
                    completed_count: 3,
                },
            ],
        );
        let app = App::open(AppConfig {
            data_dir: dir.path().to_path_buf(),
        })
        .expect("open app");
        let AppResponse::Bootstrap(bootstrap) =
            app.execute(AppCommand::Bootstrap).expect("bootstrap")
        else {
            panic!("expected Bootstrap");
        };
        assert_eq!(bootstrap.activity.current_streak_days, 3);
        assert_eq!(bootstrap.activity.total_completed, 6);
        assert_eq!(
            bootstrap.activity.days,
            vec![
                DailyActivity {
                    date: day(2),
                    completed_count: 1,
                },
                DailyActivity {
                    date: day(1),
                    completed_count: 3,
                },
                DailyActivity {
                    date: day(0),
                    completed_count: 2,
                },
            ]
        );
    }

    // 2. Consecutive 3 days ending yesterday (today has 0 -> streak stays alive)
    {
        let dir = TempDir::new().expect("temp dir");
        seed_activity_days(
            dir.path(),
            &[
                DailyActivity {
                    date: day(3),
                    completed_count: 1,
                },
                DailyActivity {
                    date: day(2),
                    completed_count: 2,
                },
                DailyActivity {
                    date: day(1),
                    completed_count: 2,
                },
            ],
        );
        let app = App::open(AppConfig {
            data_dir: dir.path().to_path_buf(),
        })
        .expect("open app");
        let AppResponse::Bootstrap(bootstrap) =
            app.execute(AppCommand::Bootstrap).expect("bootstrap")
        else {
            panic!("expected Bootstrap");
        };
        assert_eq!(bootstrap.activity.current_streak_days, 3);
        assert_eq!(bootstrap.activity.total_completed, 5);
    }

    // 3. Gap yesterday (today + 2 days ago -> streak truncated to 1)
    {
        let dir = TempDir::new().expect("temp dir");
        seed_activity_days(
            dir.path(),
            &[
                DailyActivity {
                    date: day(2),
                    completed_count: 4,
                },
                DailyActivity {
                    date: day(0),
                    completed_count: 1,
                },
            ],
        );
        let app = App::open(AppConfig {
            data_dir: dir.path().to_path_buf(),
        })
        .expect("open app");
        let AppResponse::Bootstrap(bootstrap) =
            app.execute(AppCommand::Bootstrap).expect("bootstrap")
        else {
            panic!("expected Bootstrap");
        };
        assert_eq!(bootstrap.activity.current_streak_days, 1);
        assert_eq!(bootstrap.activity.total_completed, 5);
    }

    // 4. Neither today nor yesterday completed -> streak is 0
    {
        let dir = TempDir::new().expect("temp dir");
        seed_activity_days(
            dir.path(),
            &[
                DailyActivity {
                    date: day(3),
                    completed_count: 2,
                },
                DailyActivity {
                    date: day(2),
                    completed_count: 2,
                },
            ],
        );
        let app = App::open(AppConfig {
            data_dir: dir.path().to_path_buf(),
        })
        .expect("open app");
        let AppResponse::Bootstrap(bootstrap) =
            app.execute(AppCommand::Bootstrap).expect("bootstrap")
        else {
            panic!("expected Bootstrap");
        };
        assert_eq!(bootstrap.activity.current_streak_days, 0);
        assert_eq!(bootstrap.activity.total_completed, 4);
    }
}

#[test]
fn clear_learning_activity_resets_store_emits_event_and_roundtrips_wire_json() {
    use chrono::Local;

    let dir = TempDir::new().expect("temp dir");
    let today = Local::now().date_naive().format("%Y-%m-%d").to_string();
    seed_activity_days(
        dir.path(),
        &[DailyActivity {
            date: today,
            completed_count: 3,
        }],
    );

    {
        let app = App::open(AppConfig {
            data_dir: dir.path().to_path_buf(),
        })
        .expect("open app");
        let events = app.subscribe();

        let cmd: AppCommand =
            serde_json::from_str(r#"{"type":"clearLearningActivity"}"#).expect("parse command");
        let response = app.execute(cmd).expect("clear activity");
        let serialized = serde_json::to_value(&response).expect("serialize response");
        assert_eq!(serialized["type"], "activityUpdated");
        assert_eq!(serialized["payload"]["days"], serde_json::json!([]));
        assert_eq!(serialized["payload"]["currentStreakDays"], 0);
        assert_eq!(serialized["payload"]["totalCompleted"], 0);

        assert_eq!(
            events.try_recv().expect("activityUpdated event"),
            AppEvent::ActivityUpdated(LearningActivitySummary::default())
        );
    }

    let restarted = App::open(AppConfig {
        data_dir: dir.path().to_path_buf(),
    })
    .expect("reopen app");
    let AppResponse::Bootstrap(bootstrap) =
        restarted.execute(AppCommand::Bootstrap).expect("bootstrap")
    else {
        panic!("expected Bootstrap");
    };
    assert_eq!(bootstrap.activity, LearningActivitySummary::default());
}
