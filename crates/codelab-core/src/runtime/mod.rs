mod download;
mod install;
mod model;
mod probe;

use serde_json::json;
use std::collections::{BTreeMap, HashMap};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, MutexGuard};
use std::thread;

use crate::storage::JsonStore;
use crate::workspace::MetricEventDetail;
use crate::{CourseLanguage, DomainError, ErrorCode, StorageRecoveryNotice, StoreKind};

pub use download::{HttpRuntimeDownloader, RuntimeArtifact, RuntimeDownloadAdapter};
use install::{InstallerProcesses, RuntimeRecipe};

pub use model::*;
pub use probe::{HostProbeResult, HostToolchainProbe};
pub(crate) use probe::{
    executable_name, find_host_executable, host_search_directories, probe_executable_output,
};

const LANGUAGES: [(CourseLanguage, &[HostTool], HostTool); 4] = [
    (
        CourseLanguage::JsTs,
        &[HostTool::Bun, HostTool::Node],
        HostTool::TypeScriptLanguageServer,
    ),
    (CourseLanguage::Go, &[HostTool::Go], HostTool::Gopls),
    (CourseLanguage::Java, &[HostTool::Javac], HostTool::Jdtls),
    (
        CourseLanguage::Python,
        &[HostTool::Python3, HostTool::Python, HostTool::UvPython],
        HostTool::Pyright,
    ),
];

const SUPPORT_TOOLS: [HostTool; 3] = [HostTool::Git, HostTool::Curl, HostTool::Uv];

pub struct RuntimeAdapters {
    pub host: Arc<dyn HostToolchainProbe>,
    pub downloads: Arc<dyn RuntimeDownloadAdapter>,
}

impl Default for RuntimeAdapters {
    fn default() -> Self {
        Self {
            host: Arc::new(probe::SystemToolchainProbe),
            downloads: Arc::new(HttpRuntimeDownloader),
        }
    }
}

pub(crate) struct RuntimeManager {
    report: Mutex<PreflightReport>,
    preferences: JsonStore<Vec<CourseLanguage>>,
    downloads: Arc<dyn RuntimeDownloadAdapter>,
    host: Arc<dyn HostToolchainProbe>,
    on_update: Box<dyn Fn(PreflightReport) + Send + Sync>,
    on_metric: Box<dyn Fn(MetricEventDetail) + Send + Sync>,
    installers: InstallerProcesses,
}

impl RuntimeManager {
    pub(crate) fn open(
        data_dir: &Path,
        adapters: RuntimeAdapters,
        on_update: impl Fn(PreflightReport) + Send + Sync + 'static,
        on_metric: impl Fn(MetricEventDetail) + Send + Sync + 'static,
    ) -> Result<(Arc<Self>, Option<StorageRecoveryNotice>), DomainError> {
        let preferences = JsonStore::new(
            data_dir,
            "runtime-preferences.json",
            StoreKind::RuntimePreferences,
        );
        let loaded = preferences.load_or_recover(|languages: &Vec<CourseLanguage>| {
            languages
                .iter()
                .enumerate()
                .all(|(index, language)| !languages[..index].contains(language))
        })?;
        let install_dir = data_dir.join("runtimes");
        let languages = LANGUAGES
            .iter()
            .map(|&(language, _, lsp)| {
                let mut row = LanguagePreflight {
                    language,
                    status: ProbeStatus::Missing,
                    system: Vec::new(),
                    lsp: None,
                    managed: RuntimeRecipe::for_language(language)
                        .and_then(|recipe| recipe.installed(&install_dir)),
                    selected: None,
                    prefer_managed: loaded.value.contains(&language),
                    can_install: false,
                    install: None,
                };
                if let Some(executable) = row
                    .managed
                    .as_ref()
                    .and_then(|runtime| runtime.language_server.clone())
                {
                    row.lsp = Some(ToolCheck {
                        tool: lsp,
                        status: ProbeStatus::Ok,
                        value: Some("managed".into()),
                        executable: Some(executable),
                        problem: None,
                    });
                }
                row.resolve(false);
                row
            })
            .collect();
        let manager = Arc::new(Self {
            report: Mutex::new(PreflightReport {
                revision: 0,
                checked: false,
                probing: false,
                installing_count: 0,
                languages,
                tools: Vec::new(),
                go_proxy: None,
                install_dir,
            }),
            preferences,
            downloads: adapters.downloads,
            host: adapters.host,
            on_update: Box::new(on_update),
            on_metric: Box::new(on_metric),
            installers: InstallerProcesses::default(),
        });
        Ok((manager, loaded.recovery))
    }

    pub(crate) fn language_server_launch(
        &self,
        language: CourseLanguage,
    ) -> Option<LanguageServerLaunch> {
        let report = self.lock_report();
        let row = report.languages.get(language_index(language))?;
        let mut env = BTreeMap::new();
        let mut args = Vec::new();
        let mut initialization_options = None;
        let lsp_tool = match language {
            CourseLanguage::JsTs => HostTool::TypeScriptLanguageServer,
            CourseLanguage::Go => HostTool::Gopls,
            CourseLanguage::Java => HostTool::Jdtls,
            CourseLanguage::Python => HostTool::Pyright,
        };
        let (runtime, executable, system_runtime) = match row.selected {
            Some(RuntimeSource::Managed) => {
                let runtime = row.managed.as_ref()?;
                runtime.language_server.as_ref()?;
                let executable = if matches!(
                    language,
                    CourseLanguage::Java | CourseLanguage::JsTs | CourseLanguage::Python
                ) {
                    Some(runtime.executable.clone())
                } else {
                    runtime.language_server.clone()
                };
                (Some(runtime), executable, None)
            }
            Some(RuntimeSource::System { tool }) => {
                let runtime = row
                    .system
                    .iter()
                    .find(|check| check.tool == tool)
                    .and_then(|check| check.executable.clone());
                let server = row.lsp.as_ref().and_then(|check| check.executable.clone());
                (None, server, runtime)
            }
            None => (None, None, None),
        };
        let mut executable = executable
            .or_else(|| row.lsp.as_ref().and_then(|check| check.executable.clone()))
            .or_else(|| self.host.locate_language_server(lsp_tool))?;
        if let Some(runtime) = runtime {
            let root = runtime_root(runtime)?;
            let mut paths = vec![root.join("lsp"), runtime.executable.parent()?.to_path_buf()];
            if let Some(current) = std::env::var_os("PATH") {
                paths.extend(std::env::split_paths(&current));
            }
            env.insert(
                "PATH".into(),
                std::env::join_paths(paths)
                    .ok()?
                    .to_string_lossy()
                    .into_owned(),
            );
            if language == CourseLanguage::Go {
                env.insert(
                    "GOROOT".into(),
                    root.join("toolchain").to_string_lossy().into_owned(),
                );
            }
            if language == CourseLanguage::Java {
                env.insert(
                    "JAVA_HOME".into(),
                    root.join("toolchain").to_string_lossy().into_owned(),
                );
            }
            if language == CourseLanguage::Python {
                env.insert(
                    "PYTHONPATH".into(),
                    root.join("lsp").to_string_lossy().into_owned(),
                );
            }
            match language {
                CourseLanguage::Python => {
                    let server = root.join("lsp/pyright/dist/langserver.index.js");
                    if server.is_file()
                        && self.host.locate_executable(HostTool::Node).is_none()
                        && let Some(bun) = self.host.locate_executable(HostTool::Bun)
                    {
                        executable = bun;
                        args.extend([
                            "run".into(),
                            server.to_string_lossy().into_owned(),
                            "--stdio".into(),
                        ]);
                    } else {
                        args.extend(["-m".into(), "pyright.langserver".into(), "--stdio".into()]);
                    }
                }
                CourseLanguage::JsTs => {
                    let server =
                        root.join("lsp/node_modules/typescript-language-server/lib/cli.mjs");
                    args.extend([
                        "run".into(),
                        server.to_string_lossy().into_owned(),
                        "--stdio".into(),
                    ]);
                    initialization_options = Some(
                        json!({"tsserver": {"path": root.join("lsp/node_modules/typescript/lib/tsserverlibrary.js")}}),
                    );
                }
                CourseLanguage::Java => {
                    let launcher = runtime.language_server.as_ref()?;
                    let configuration = jdtls_configuration_directory(launcher)?;
                    args.extend([
                        format!(
                            "-Dosgi.sharedConfiguration.area={}",
                            configuration.display()
                        ),
                        "-Dosgi.sharedConfiguration.area.readOnly=true".into(),
                        "-Dosgi.configuration.cascaded=true".into(),
                        "-jar".into(),
                        launcher.to_string_lossy().into_owned(),
                    ]);
                }
                _ => {}
            }
        } else if let Some(runtime) = system_runtime
            && let Some(parent) = runtime.parent().and_then(Path::parent)
        {
            if language == CourseLanguage::Go {
                env.insert("GOROOT".into(), parent.to_string_lossy().into_owned());
            } else if language == CourseLanguage::Java {
                env.insert("JAVA_HOME".into(), parent.to_string_lossy().into_owned());
            }
        }
        if args.is_empty() {
            match language {
                CourseLanguage::JsTs | CourseLanguage::Python => args.push("--stdio".into()),
                _ => {}
            }
        }
        Some(LanguageServerLaunch {
            executable,
            args,
            env,
            initialization_options,
        })
    }

    pub(crate) fn snapshot(&self) -> PreflightReport {
        self.lock_report().clone()
    }

    pub(crate) fn refresh(self: &Arc<Self>) -> Result<PreflightReport, DomainError> {
        let mut report = self.lock_report();
        if report.probing {
            return Ok(report.clone());
        }
        let managed_go = managed_go_path(&report).map(Path::to_path_buf);
        let runtime = Arc::clone(self);
        thread::Builder::new()
            .name("codelab-preflight".into())
            .spawn(move || {
                let tools = LANGUAGES
                    .into_iter()
                    .flat_map(|(_, tools, lsp)| tools.iter().copied().chain([lsp]))
                    .chain(SUPPORT_TOOLS)
                    .chain([HostTool::GoProxy]);
                let checks = probe::probe_all(&runtime.host, managed_go.as_deref(), tools);
                runtime.finish_probe(checks, managed_go.as_deref());
            })
            .map_err(|_| DomainError::new(ErrorCode::RuntimeTaskStartFailed))?;
        report.probing = true;
        Ok(self.publish(&mut report))
    }

    pub(crate) fn set_preference(
        &self,
        preference: RuntimePreference,
    ) -> Result<PreflightReport, DomainError> {
        let mut report = self.lock_report();
        let index = language_index(preference.language);
        if report.languages[index].prefer_managed == preference.prefer_managed {
            return Ok(report.clone());
        }
        let languages = report
            .languages
            .iter()
            .filter_map(|row| {
                let prefer_managed = if row.language == preference.language {
                    preference.prefer_managed
                } else {
                    row.prefer_managed
                };
                prefer_managed.then_some(row.language)
            })
            .collect();
        self.preferences.save_atomic(&languages)?;
        report.languages[index].prefer_managed = preference.prefer_managed;
        Ok(self.publish(&mut report))
    }

    pub(crate) fn install(
        self: &Arc<Self>,
        language: CourseLanguage,
    ) -> Result<PreflightReport, DomainError> {
        self.installers.ensure_open()?;
        let mut report = self.lock_report();
        let index = language_index(language);
        if !report.languages[index].can_install {
            return Ok(report.clone());
        }
        let recipe = RuntimeRecipe::for_language(language)
            .ok_or_else(|| DomainError::new(ErrorCode::RuntimePlatformUnsupported))?;
        let root = report.install_dir.clone();
        let runtime = Arc::clone(self);
        thread::Builder::new()
            .name(format!("codelab-runtime-{language:?}"))
            .spawn(move || {
                let result = recipe.install(
                    &root,
                    runtime.downloads.as_ref(),
                    &runtime.installers,
                    language,
                    |progress| {
                        let mut report = runtime.lock_report();
                        report.languages[index].install = Some(progress);
                        runtime.publish(&mut report);
                    },
                );
                if runtime.installers.ensure_open().is_err() {
                    return;
                }
                let mut report = runtime.lock_report();
                let row = &mut report.languages[index];
                let (succeeded, error_code) = match &result {
                    Ok(_) => (true, None),
                    Err(error) => (false, Some(error.code)),
                };
                row.install = Some(match result {
                    Ok(managed) => {
                        if let Some(executable) = managed.language_server.clone() {
                            row.lsp = Some(ToolCheck {
                                tool: LANGUAGES[index].2,
                                status: ProbeStatus::Ok,
                                value: Some("managed".into()),
                                executable: Some(executable),
                                problem: None,
                            });
                        }
                        row.managed = Some(managed);
                        InstallProgress::Installed
                    }
                    Err(error) => InstallProgress::Failed { error },
                });
                let recheck_proxy = language == CourseLanguage::Go
                    && matches!(row.install, Some(InstallProgress::Installed))
                    && !report.probing;
                runtime.publish(&mut report);
                drop(report);
                (runtime.on_metric)(MetricEventDetail::RuntimeInstalled {
                    language,
                    succeeded,
                    error_code,
                });
                if recheck_proxy {
                    let _ = runtime.refresh();
                }
            })
            .map_err(|_| DomainError::new(ErrorCode::RuntimeTaskStartFailed))?;
        report.languages[index].install = Some(InstallProgress::Preparing);
        Ok(self.publish(&mut report))
    }

    pub(crate) fn shutdown(&self) {
        self.installers.shutdown();
    }

    fn finish_probe(
        self: &Arc<Self>,
        checks: HashMap<HostTool, ToolCheck>,
        probed_managed_go: Option<&Path>,
    ) {
        let mut report = self.lock_report();
        report.checked = true;
        report.probing = false;
        report.tools = SUPPORT_TOOLS
            .iter()
            .map(|tool| checks[tool].clone())
            .collect();
        report.go_proxy = checks.get(&HostTool::GoProxy).cloned();
        let install_dir = report.install_dir.clone();
        for (row, (_, tools, lsp)) in report.languages.iter_mut().zip(LANGUAGES) {
            row.system = tools.iter().map(|tool| checks[tool].clone()).collect();
            row.lsp = checks.get(&lsp).cloned();
            row.managed = RuntimeRecipe::for_language(row.language)
                .and_then(|recipe| recipe.installed(&install_dir));
            if let Some(executable) = row
                .managed
                .as_ref()
                .and_then(|runtime| runtime.language_server.clone())
            {
                row.lsp = Some(ToolCheck {
                    tool: lsp,
                    status: ProbeStatus::Ok,
                    value: Some("managed".into()),
                    executable: Some(executable),
                    problem: None,
                });
            }
        }
        let recheck_proxy = managed_go_path(&report) != probed_managed_go;
        let published = self.publish(&mut report);
        drop(report);
        let ready_count = published
            .languages
            .iter()
            .filter(|row| row.status == ProbeStatus::Ok)
            .count() as u8;
        let total_languages = published.languages.len() as u8;
        (self.on_metric)(MetricEventDetail::PreflightExecuted {
            ready_count,
            total_languages,
        });
        if recheck_proxy {
            let _ = self.refresh();
        }
    }

    fn lock_report(&self) -> MutexGuard<'_, PreflightReport> {
        self.report
            .lock()
            .unwrap_or_else(|poison| poison.into_inner())
    }

    fn publish(&self, report: &mut PreflightReport) -> PreflightReport {
        for row in &mut report.languages {
            row.resolve(report.checked);
        }
        report.installing_count = report
            .languages
            .iter()
            .filter(|row| {
                row.install
                    .as_ref()
                    .is_some_and(InstallProgress::is_running)
            })
            .count();
        report.revision += 1;
        (self.on_update)(report.clone());
        report.clone()
    }
}

fn runtime_root(runtime: &ManagedRuntime) -> Option<PathBuf> {
    runtime
        .language_server
        .as_ref()
        .and_then(|server| {
            server
                .ancestors()
                .find(|path| path.file_name().is_some_and(|name| name == "lsp"))
                .and_then(Path::parent)
                .map(Path::to_path_buf)
        })
        .or_else(|| {
            runtime
                .executable
                .ancestors()
                .find(|path| {
                    path.file_name().is_some_and(|name| {
                        let name = name.to_string_lossy();
                        name.starts_with("bun-")
                            || name.starts_with("go-")
                            || name.starts_with("java-")
                            || name.starts_with("python-")
                    })
                })
                .map(Path::to_path_buf)
        })
}

fn jdtls_configuration_directory(launcher: &Path) -> Option<PathBuf> {
    let distribution = launcher.parent()?.parent()?;
    let directory = match (std::env::consts::OS, std::env::consts::ARCH) {
        ("macos", "aarch64") => "config_mac_arm",
        ("macos", _) => "config_mac",
        ("windows", _) => "config_win",
        ("linux", "aarch64") => "config_linux_arm",
        ("linux", _) => "config_linux",
        _ => return None,
    };
    let path = distribution.join(directory);
    path.join("config.ini").is_file().then_some(path)
}

fn managed_go_path(report: &PreflightReport) -> Option<&Path> {
    report.languages[language_index(CourseLanguage::Go)]
        .managed
        .as_ref()
        .map(|runtime| runtime.executable.as_path())
}

fn language_index(language: CourseLanguage) -> usize {
    LANGUAGES
        .iter()
        .position(|(candidate, _, _)| *candidate == language)
        .expect("all course languages have a Preflight row")
}

impl LanguagePreflight {
    fn resolve(&mut self, checked: bool) {
        let system = self
            .system
            .iter()
            .find(|tool| tool.status == ProbeStatus::Ok)
            .map(|check| check.tool);
        let managed_lsp = self
            .managed
            .as_ref()
            .and_then(|runtime| runtime.language_server.as_ref());
        self.selected = match (
            system,
            self.managed.is_some(),
            managed_lsp.is_some(),
            self.prefer_managed,
        ) {
            (_, true, _, true) | (None, true, _, _) | (Some(_), true, true, _) => {
                Some(RuntimeSource::Managed)
            }
            (Some(tool), _, _, _) => Some(RuntimeSource::System { tool }),
            _ => None,
        };
        self.status = if self.selected.is_some() {
            ProbeStatus::Ok
        } else if self
            .system
            .iter()
            .any(|tool| tool.status == ProbeStatus::Warn)
        {
            ProbeStatus::Warn
        } else {
            ProbeStatus::Missing
        };
        let lsp_missing = self
            .lsp
            .as_ref()
            .is_none_or(|lsp| lsp.status != ProbeStatus::Ok);
        let runtime_missing = checked && self.status != ProbeStatus::Ok;
        self.can_install = (self.prefer_managed || checked)
            && (runtime_missing || lsp_missing)
            && !self
                .install
                .as_ref()
                .is_some_and(InstallProgress::is_running);
    }
}
