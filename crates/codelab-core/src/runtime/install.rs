use std::collections::{BTreeMap, HashMap};
use std::env;
use std::ffi::OsString;
use std::fs::{self, File, OpenOptions};
use std::io;
use std::path::{Path, PathBuf};
use std::sync::{LazyLock, Mutex, MutexGuard};
use std::thread;
use std::time::Duration;

use flate2::read::GzDecoder;
use serde::Deserialize;

use crate::execution::{Process, spawn_runtime_installer};
use crate::{CourseLanguage, DomainError, ErrorCode};

use super::probe::executable_name;
use super::{InstallProgress, ManagedRuntime, RuntimeArtifact, RuntimeDownloadAdapter};

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Catalog {
    bun_version: String,
    go_version: String,
    java_version: String,
    python_version: String,
    platforms: HashMap<String, PlatformArtifacts>,
    junit: RuntimeArtifact,
    jdtls: RuntimeArtifact,
    python_wheels: Vec<RuntimeArtifact>,
    windows_python_wheel: RuntimeArtifact,
}

#[derive(Deserialize)]
struct PlatformArtifacts {
    bun: RuntimeArtifact,
    go: RuntimeArtifact,
    java: RuntimeArtifact,
    uv: RuntimeArtifact,
    python: RuntimeArtifact,
}

// The catalog uses publisher digests. Python builds and installation keys match
// the pinned uv release's download-metadata.json.
static CATALOG: LazyLock<Catalog> = LazyLock::new(|| {
    serde_json::from_str(include_str!("artifacts.json")).expect("bundled runtime catalog")
});

#[derive(Clone, Copy)]
enum Layout {
    Wrapped,
    Flat,
    File,
}

struct Asset<'a> {
    artifact: &'a RuntimeArtifact,
    destination: PathBuf,
    layout: Layout,
}

pub(super) struct RuntimeRecipe {
    version: &'static str,
    directory: String,
    executable: PathBuf,
    test_executor: PathBuf,
    uv: Option<PathBuf>,
    required_files: Vec<PathBuf>,
    assets: Vec<Asset<'static>>,
}

impl RuntimeRecipe {
    pub(super) fn for_language(language: CourseLanguage) -> Option<Self> {
        let catalog = &*CATALOG;
        let os = env::consts::OS;
        let arch = env::consts::ARCH;
        let platform = catalog.platforms.get(&format!("{os}-{arch}"))?;
        let mut recipe = match language {
            CourseLanguage::JsTs => Self::toolchain(
                "bun",
                &catalog.bun_version,
                &platform.bun,
                PathBuf::from(executable_name("bun")),
            ),
            CourseLanguage::Go => Self::toolchain(
                "go",
                &catalog.go_version,
                &platform.go,
                Path::new("bin").join(executable_name("go")),
            ),
            CourseLanguage::Java => {
                // The Windows ARM64 build uses Temurin's x64 JDK under Windows emulation.
                let home = if os == "macos" { "Contents/Home" } else { "" };
                let bin = Path::new(home).join("bin");
                let mut recipe = Self::toolchain(
                    "java",
                    &catalog.java_version,
                    &platform.java,
                    bin.join(executable_name("java")),
                );
                recipe.test_executor = PathBuf::from(catalog.junit.filename());
                recipe.assets.push(Asset {
                    artifact: &catalog.junit,
                    destination: recipe.test_executor.clone(),
                    layout: Layout::File,
                });
                recipe.required_files.push(
                    Path::new("toolchain")
                        .join(bin)
                        .join(executable_name("javac")),
                );
                recipe
            }
            CourseLanguage::Python => Self::python(catalog, platform, os, arch),
        };
        recipe.required_files.push(recipe.executable.clone());
        recipe.required_files.push(recipe.test_executor.clone());
        Some(recipe)
    }

    fn toolchain(
        name: &str,
        version: &'static str,
        artifact: &'static RuntimeArtifact,
        executable: PathBuf,
    ) -> Self {
        let destination = PathBuf::from("toolchain");
        let executable = destination.join(executable);
        Self {
            version,
            directory: format!("{name}-{version}"),
            test_executor: executable.clone(),
            executable,
            uv: None,
            required_files: Vec::new(),
            assets: vec![Asset {
                artifact,
                destination,
                layout: Layout::Wrapped,
            }],
        }
    }

    fn python(
        catalog: &'static Catalog,
        platform: &'static PlatformArtifacts,
        os: &str,
        arch: &str,
    ) -> Self {
        let version = &catalog.python_version;
        let python_os = if os == "macos" { "darwin" } else { os };
        let libc = if os == "linux" { "gnu" } else { "none" };
        let install_dir =
            Path::new("python").join(format!("cpython-{version}-{python_os}-{arch}-{libc}"));
        let (python, site_packages) = if os == "windows" {
            ("python.exe", "Lib/site-packages")
        } else {
            ("bin/python3.12", "lib/python3.12/site-packages")
        };
        let uv_dir = PathBuf::from("uv");
        let uv = uv_dir.join(executable_name("uv"));
        let executable = install_dir.join(python);
        let site_packages = install_dir.join(site_packages);
        let mut assets = vec![
            Asset {
                artifact: &platform.uv,
                destination: uv_dir,
                layout: if os == "windows" {
                    Layout::Flat
                } else {
                    Layout::Wrapped
                },
            },
            Asset {
                artifact: &platform.python,
                destination: install_dir,
                layout: Layout::Wrapped,
            },
        ];
        // These pinned wheels are pure Python. Their root contents are importable
        // from site-packages, so python -m pytest works after relocating the tree.
        let wheels = catalog
            .python_wheels
            .iter()
            .chain((os == "windows").then_some(&catalog.windows_python_wheel));
        assets.extend(wheels.map(|artifact| Asset {
            artifact,
            destination: site_packages.clone(),
            layout: Layout::Flat,
        }));
        Self {
            version,
            directory: format!("python-{version}"),
            test_executor: executable.clone(),
            executable,
            uv: Some(uv.clone()),
            required_files: vec![
                uv,
                site_packages.join("pytest/__main__.py"),
                site_packages.join("pytest_jsonreport/plugin.py"),
            ],
            assets,
        }
    }

    pub(super) fn installed(&self, install_dir: &Path) -> Option<ManagedRuntime> {
        self.runtime_at(&install_dir.join(&self.directory))
    }

    fn runtime_at(&self, root: &Path) -> Option<ManagedRuntime> {
        self.required_files
            .iter()
            .all(|path| root.join(path).is_file())
            .then(|| ManagedRuntime {
                version: self.version.to_owned(),
                executable: root.join(&self.executable),
                test_executor: root.join(&self.test_executor),
                uv: self.uv.as_ref().map(|path| root.join(path)),
                language_server: language_server_path(root),
            })
    }

    pub(super) fn install(
        &self,
        root: &Path,
        downloader: &dyn RuntimeDownloadAdapter,
        installers: &InstallerProcesses,
        language: CourseLanguage,
        mut publish: impl FnMut(InstallProgress),
    ) -> Result<ManagedRuntime, DomainError> {
        installers.ensure_open()?;
        if let Some(existing) = self.installed(root) {
            if downloader.supports_managed_language_servers() {
                self.install_server(
                    root,
                    &existing,
                    language,
                    downloader,
                    installers,
                    &mut publish,
                )?;
            }
            return Ok(self.installed(root).unwrap_or(existing));
        }
        fs::create_dir_all(root).map_err(install_error)?;
        let staging = tempfile::Builder::new()
            .prefix(".install-")
            .tempdir_in(root)
            .map_err(install_error)?;
        let payload = staging.path().join("runtime");
        fs::create_dir(&payload).map_err(install_error)?;
        for asset in &self.assets {
            installers.ensure_open()?;
            let artifact = asset.artifact.filename().to_owned();
            let download = staging.path().join("download");
            publish(InstallProgress::Downloading {
                artifact: artifact.clone(),
                received_bytes: 0,
                total_bytes: None,
            });
            {
                let mut file = File::create(&download).map_err(install_error)?;
                downloader.download(
                    asset.artifact,
                    &mut file,
                    &mut |received_bytes, total_bytes| {
                        publish(InstallProgress::Downloading {
                            artifact: artifact.clone(),
                            received_bytes,
                            total_bytes,
                        });
                    },
                )?;
            }
            installers.ensure_open()?;
            let destination = payload.join(&asset.destination);
            publish(InstallProgress::Extracting { artifact });
            unpack(asset, &download, &destination, staging.path()).map_err(install_error)?;
        }

        if self.runtime_at(&payload).is_none() {
            return Err(DomainError::new(ErrorCode::RuntimeInstallFailed));
        }
        installers.ensure_open()?;

        // Multiple app processes can stage independently. Only one publishes a given
        // release, and a concurrent installer can reuse the complete published tree.
        let lock = OpenOptions::new()
            .create(true)
            .truncate(false)
            .write(true)
            .open(root.join(format!(".{}.lock", self.directory)))
            .map_err(install_error)?;
        lock.lock().map_err(install_error)?;
        installers.ensure_open()?;
        if let Some(existing) = self.installed(root) {
            return Ok(existing);
        }
        let destination = root.join(&self.directory);
        if destination.symlink_metadata().is_ok() {
            fs::rename(&destination, staging.path().join("incomplete")).map_err(install_error)?;
        }
        fs::rename(&payload, &destination).map_err(install_error)?;
        let published = self
            .installed(root)
            .ok_or_else(|| DomainError::new(ErrorCode::RuntimeInstallFailed))?;
        if downloader.supports_managed_language_servers() {
            self.install_server(
                root,
                &published,
                language,
                downloader,
                installers,
                &mut publish,
            )?;
        }
        Ok(self.installed(root).unwrap_or(published))
    }

    fn install_server(
        &self,
        root: &Path,
        runtime: &ManagedRuntime,
        language: CourseLanguage,
        downloader: &dyn RuntimeDownloadAdapter,
        installers: &InstallerProcesses,
        publish: &mut impl FnMut(InstallProgress),
    ) -> Result<(), DomainError> {
        match language {
            CourseLanguage::Java => {
                install_jdtls(root, &self.directory, downloader, installers, publish)
            }
            _ => install_language_server(runtime, root.join(&self.directory), language, installers),
        }
    }
}

fn install_jdtls(
    root: &Path,
    directory: &str,
    downloader: &dyn RuntimeDownloadAdapter,
    installers: &InstallerProcesses,
    publish: &mut impl FnMut(InstallProgress),
) -> Result<(), DomainError> {
    installers.ensure_open()?;
    let artifact = &CATALOG.jdtls;
    let runtime_root = root.join(directory);
    let staging = tempfile::Builder::new()
        .prefix(".jdtls-")
        .tempdir_in(root)
        .map_err(install_error)?;
    let download = staging.path().join("jdtls.tar.gz");
    let name = artifact.filename().to_owned();
    publish(InstallProgress::Downloading {
        artifact: name.clone(),
        received_bytes: 0,
        total_bytes: None,
    });
    let mut file = File::create(&download).map_err(install_error)?;
    downloader.download(artifact, &mut file, &mut |received_bytes, total_bytes| {
        publish(InstallProgress::Downloading {
            artifact: name.clone(),
            received_bytes,
            total_bytes,
        });
    })?;
    installers.ensure_open()?;
    publish(InstallProgress::Extracting { artifact: name });
    unpack(
        &Asset {
            artifact,
            destination: runtime_root.join("lsp"),
            layout: Layout::Flat,
        },
        &download,
        &runtime_root.join("lsp"),
        staging.path(),
    )
    .map_err(install_error)
}

fn language_server_path(root: &Path) -> Option<PathBuf> {
    let candidates = [
        root.join("lsp/node_modules/.bin/typescript-language-server"),
        root.join("lsp/node_modules/.bin/pyright-langserver"),
        root.join("lsp/bin").join(executable_name("gopls")),
        root.join("lsp").join(executable_name("gopls")),
        root.join("lsp/bin/pyright-langserver"),
        root.join("lsp/pyright-langserver"),
        root.join("lsp/pyright/langserver.py"),
        root.join("lsp/pyright/dist/langserver.index.js"),
    ];
    candidates
        .into_iter()
        .find(|path| path.is_file())
        .or_else(|| {
            fs::read_dir(root.join("lsp/plugins"))
                .ok()?
                .filter_map(Result::ok)
                .map(|entry| entry.path())
                .find(|path| {
                    path.extension().is_some_and(|ext| ext == "jar")
                        && path.file_name().is_some_and(|name| {
                            name.to_string_lossy()
                                .starts_with("org.eclipse.equinox.launcher_")
                        })
                        && super::jdtls_configuration_directory(path).is_some()
                })
        })
}

fn install_language_server(
    runtime: &ManagedRuntime,
    root: PathBuf,
    language: CourseLanguage,
    installers: &InstallerProcesses,
) -> Result<(), DomainError> {
    let lsp = root.join("lsp");
    fs::create_dir_all(&lsp).map_err(install_error)?;
    let mut env = BTreeMap::new();
    let (program, args) = match language {
        CourseLanguage::JsTs => (
            &runtime.executable,
            vec![
                "add".into(),
                "--no-save".into(),
                "--cwd".into(),
                lsp.into_os_string(),
                "typescript@6.0.2".into(),
                "typescript-language-server@4.3.3".into(),
            ],
        ),
        CourseLanguage::Go => {
            let bin = lsp.join("bin");
            fs::create_dir_all(&bin).map_err(install_error)?;
            env.insert("GOBIN".into(), bin.into_os_string());
            (
                &runtime.executable,
                vec!["install".into(), "golang.org/x/tools/gopls@v0.21.1".into()],
            )
        }
        CourseLanguage::Python => (
            runtime
                .uv
                .as_ref()
                .ok_or_else(|| DomainError::new(ErrorCode::RuntimeInstallFailed))?,
            vec![
                "pip".into(),
                "install".into(),
                "--python".into(),
                runtime.executable.as_os_str().to_owned(),
                "--target".into(),
                lsp.into_os_string(),
                "pyright==1.1.407".into(),
            ],
        ),
        CourseLanguage::Java => return Ok(()),
    };
    installers.run(language, &root, program, args, env)
}

/// A closed registry rejects new processes even if a download finishes after shutdown.
pub(super) struct InstallerProcesses(Mutex<Option<HashMap<CourseLanguage, Process>>>);

impl Default for InstallerProcesses {
    fn default() -> Self {
        Self(Mutex::new(Some(HashMap::new())))
    }
}

impl InstallerProcesses {
    fn lock(&self) -> MutexGuard<'_, Option<HashMap<CourseLanguage, Process>>> {
        self.0.lock().unwrap_or_else(|poison| poison.into_inner())
    }

    pub(super) fn ensure_open(&self) -> Result<(), DomainError> {
        self.lock().as_ref().map(|_| ()).ok_or_else(install_failed)
    }

    pub(super) fn shutdown(&self) {
        // Drop and reap the owned process trees before releasing the lock.
        *self.lock() = None;
    }

    fn run(
        &self,
        language: CourseLanguage,
        directory: &Path,
        program: &Path,
        args: Vec<OsString>,
        env: BTreeMap<OsString, OsString>,
    ) -> Result<(), DomainError> {
        {
            let mut guard = self.lock();
            let processes = guard.as_mut().ok_or_else(install_failed)?;
            let process = spawn_runtime_installer(program.to_owned(), args, directory, env)
                .map_err(install_error)?;
            processes.insert(language, process);
        }
        loop {
            {
                let mut guard = self.lock();
                let processes = guard.as_mut().ok_or_else(install_failed)?;
                let process = processes.get_mut(&language).ok_or_else(install_failed)?;
                if let Some(exit) = process.reap_if_exited() {
                    processes.remove(&language);
                    return (exit == 0).then_some(()).ok_or_else(install_failed);
                }
            }
            thread::sleep(Duration::from_millis(20));
        }
    }
}

fn install_failed() -> DomainError {
    DomainError::new(ErrorCode::RuntimeInstallFailed)
}

fn unpack(
    asset: &Asset<'_>,
    download: &Path,
    destination: &Path,
    staging: &Path,
) -> io::Result<()> {
    if matches!(asset.layout, Layout::File) {
        return fs::rename(download, destination);
    }
    let target = if matches!(asset.layout, Layout::Wrapped) {
        staging.join("unpacked")
    } else {
        destination.to_path_buf()
    };
    fs::create_dir_all(&target)?;
    let input = File::open(download)?;
    if asset.artifact.filename().ends_with(".tar.gz") {
        let mut archive = tar::Archive::new(GzDecoder::new(input));
        archive.set_overwrite(false);
        archive.unpack(&target)?;
    } else {
        zip::ZipArchive::new(input)?.extract(&target)?;
    }
    if matches!(asset.layout, Layout::Wrapped) {
        let mut entries = fs::read_dir(&target)?;
        let folder = entries
            .next()
            .transpose()?
            .ok_or(io::ErrorKind::InvalidData)?;
        if !folder.file_type()?.is_dir() || entries.next().is_some() {
            return Err(io::ErrorKind::InvalidData.into());
        }
        fs::create_dir_all(destination.parent().ok_or(io::ErrorKind::InvalidInput)?)?;
        fs::rename(folder.path(), destination)?;
        fs::remove_dir(target)?;
    }
    Ok(())
}

fn install_error(_: io::Error) -> DomainError {
    DomainError::new(ErrorCode::RuntimeInstallFailed)
}

#[cfg(test)]
mod tests {
    use std::path::{Path, PathBuf};
    use std::sync::Arc;
    use std::time::Duration;

    use tempfile::TempDir;

    use crate::CourseLanguage;
    use crate::runtime::{
        HostProbeResult, HostTool, HostToolchainProbe, RuntimeAdapters, RuntimeManager,
    };

    use super::RuntimeRecipe;

    struct Host {
        bun: Option<PathBuf>,
    }

    impl HostToolchainProbe for Host {
        fn probe(&self, _: HostTool, _: Duration) -> HostProbeResult {
            HostProbeResult::Missing
        }

        fn locate_executable(&self, tool: HostTool) -> Option<PathBuf> {
            (tool == HostTool::Bun).then(|| self.bun.clone()).flatten()
        }
    }

    fn install_fixture(data_dir: &Path, language: CourseLanguage) -> PathBuf {
        let recipe = RuntimeRecipe::for_language(language).unwrap();
        let runtime = data_dir.join("runtimes").join(&recipe.directory);
        for path in &recipe.required_files {
            let path = runtime.join(path);
            std::fs::create_dir_all(path.parent().unwrap()).unwrap();
            std::fs::write(path, "fixture").unwrap();
        }
        runtime
    }

    fn manager(data_dir: &Path, bun: Option<PathBuf>) -> Arc<RuntimeManager> {
        RuntimeManager::open(
            data_dir,
            RuntimeAdapters {
                host: Arc::new(Host { bun }),
                ..RuntimeAdapters::default()
            },
            |_| {},
            |_| {},
        )
        .unwrap()
        .0
    }

    #[test]
    fn managed_pyright_uses_available_bun_without_nodeenv() {
        let dir = TempDir::new().unwrap();
        let data_dir = dir.path().join("data");
        let runtime = install_fixture(&data_dir, CourseLanguage::Python);
        let server = runtime.join("lsp/pyright/dist/langserver.index.js");
        std::fs::create_dir_all(server.parent().unwrap()).unwrap();
        std::fs::write(&server, "fixture").unwrap();
        let bun = dir.path().join("host/bin/bun");
        let manager = manager(&data_dir, Some(bun.clone()));

        let launch = manager
            .language_server_launch(CourseLanguage::Python)
            .expect("managed Pyright launch");
        assert_eq!(launch.executable, bun);
        assert_eq!(launch.args, ["run", server.to_str().unwrap(), "--stdio",]);
    }

    #[test]
    fn managed_jdtls_uses_its_platform_configuration_directory() {
        let dir = TempDir::new().unwrap();
        let data_dir = dir.path().join("data");
        let runtime = install_fixture(&data_dir, CourseLanguage::Java);
        let distribution = runtime.join("lsp");
        let plugins = distribution.join("plugins");
        std::fs::create_dir_all(&plugins).unwrap();
        let launcher = plugins.join("org.eclipse.equinox.launcher_test.jar");
        std::fs::write(&launcher, "fixture").unwrap();
        let configuration = match (std::env::consts::OS, std::env::consts::ARCH) {
            ("macos", "aarch64") => "config_mac_arm",
            ("macos", _) => "config_mac",
            ("windows", _) => "config_win",
            ("linux", "aarch64") => "config_linux_arm",
            ("linux", _) => "config_linux",
            _ => return,
        };
        let configuration = distribution.join(configuration);
        std::fs::create_dir_all(&configuration).unwrap();
        std::fs::write(configuration.join("config.ini"), "fixture").unwrap();
        let manager = manager(&data_dir, None);

        let launch = manager
            .language_server_launch(CourseLanguage::Java)
            .expect("managed JDT LS launch");
        assert_eq!(
            launch.args[0],
            format!(
                "-Dosgi.sharedConfiguration.area={}",
                configuration.display()
            )
        );
    }
}
