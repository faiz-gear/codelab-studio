# Recheck and install a Managed Runtime

Use the same isolated `CODELAB_DATA_DIR` as the desktop run. Runtime status reflects the host's installed tools. The install check needs network access to the bundled artifact URLs.

## Entry points

`PreflightPopover` is mounted in two surfaces:
- **Camp Home**: left sidebar footer button **运行环境** (`camp-foot-runtime`, showing ready count `N/4`).
- **Workshop**: top bar button **运行环境** (`topbar-preflight-button`, highlighting the active course language status).

## Driving it with the desktop window

1. Open **运行环境** from either Camp Home's sidebar footer or the Workshop top bar. Click **重新探测** and capture the resulting status for JS/TS, Go, Java, and Python. Click **管理运行时** and confirm Settings opens on **四语言运行时** with the matching tool statuses.
2. Choose **一键安装** for a missing runtime with a bundled artifact for this host. If system runtimes already cover all four languages, turn on **优先托管版** for a language without a managed copy to reveal the **一键安装** action. Capture the download/extract progress state (`正在下载` / `正在解压`). The Managed Python package includes uv and pytest support; Managed Java includes JUnit.
3. Capture the completion or error state. On success, confirm the language row identifies a **托管运行时** (`Managed Runtime`) and the installed files exist under `$VERIFY_TMP/data/runtimes`. On failure, record the displayed error and whether **重试** is offered.

[Preflight Popover](../../../../src/components/PreflightPopover.tsx) · [Runtime Panel](../../../../src/components/RuntimePanel.tsx)
