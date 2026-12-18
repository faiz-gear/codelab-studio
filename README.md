# CodeLab Studio

Read this document in [Simplified Chinese](README.zh-CN.md).

CodeLab Studio is a local-first desktop workbench for hands-on code practice on macOS, Windows, and Linux. It opens a Markdown manual or a Course Pack in one window, pairing a Camp Home overview with a dark three-column Workshop featuring a Monaco code editor, native terminals, headless Exercise verification, Managed Runtimes and Managed LSPs, and an optional local ACP AI Tutor.

CodeLab Studio requires no account, no subscription, and no remote server. You can read manuals, edit code, run terminal commands, and verify Exercises completely offline.

![CodeLab Studio Camp Home](website/public/screenshots/welcome-home-en.png)

![CodeLab Studio Three-Column Workshop](website/public/screenshots/workbench-live-en.png)

## Download (`v0.2.0` Public Preview)

Prebuilt Desktop Releases are published as Public Previews on [GitHub Releases (`v0.2.0`)](https://github.com/faiz-gear/codelab-studio/releases/tag/v0.2.0) alongside [`SHA256SUMS.txt`](https://github.com/faiz-gear/codelab-studio/releases/download/v0.2.0/SHA256SUMS.txt).

| Platform | Installer | Direct Download | Notes |
| --- | --- | --- | --- |
| macOS (Apple Silicon & Intel) | `CodeLab-Studio-0.2.0-macos-universal.dmg` | [Download DMG](https://github.com/faiz-gear/codelab-studio/releases/download/v0.2.0/CodeLab-Studio-0.2.0-macos-universal.dmg) | Ad-hoc signed, not Apple notarized. Approve first launch in **System Settings → Privacy & Security** if prompted. |
| Windows (x64) | `CodeLab-Studio-0.2.0-windows-x64.exe` | [Download NSIS .exe](https://github.com/faiz-gear/codelab-studio/releases/download/v0.2.0/CodeLab-Studio-0.2.0-windows-x64.exe) | Unsigned preview installer. Select **More info → Run anyway** if SmartScreen prompts. |
| Linux (x64) | `CodeLab-Studio-0.2.0-linux-x64.AppImage` | [Download AppImage](https://github.com/faiz-gear/codelab-studio/releases/download/v0.2.0/CodeLab-Studio-0.2.0-linux-x64.AppImage) | Built on Ubuntu 22.04. Run `chmod +x` before launching; requires AppImage/FUSE support. |

## Core capabilities

CodeLab Studio separates read-only Course content from your writable code directory. Each domain term below follows [`GLOSSARY.md`](GLOSSARY.md).

- **Camp Home & Three-Column Workshop.** CodeLab Studio pairs two coordinated desktop scenes (`≥ 1024×720`):
  - **Camp Home (default Light):** Warm-paper forest green home with a procedural day/night mountain valley illustration, collapsible sidebar (**Overview**, **Catalog**, **Workspaces**, and recent Workspaces), instant resume hero card, an honest local-only 18-week learning activity heatmap & streak, and global `⌘/Ctrl + K` Quick Find.
  - **Three-Column Workshop (default Dark):** Graphite-indigo coding bench with a persistent left `Chapters / Files` rail, a center Monaco editor + resizable bottom `Checks / Terminal` panel (with terminal maximize), a strictly two-tab right `Instructions / AI Tutor` column, draggable splitters, and `⌘/Ctrl + B` Focus Mode.
- **Separate Course and Workspace.** A Course is a read-only content source, and a Workspace is a writable local directory bound to one Course. One Course can bind to multiple Workspaces. When you bind an empty directory, CodeLab Studio copies the Course Starter files (initial source code and visible tests) into that directory; existing files in a non-empty directory stay untouched.
- **Four Course sources and built-in authoring.** Open built-in Course Packs, local Course Pack directories, single Markdown files, or cached Git repositories. Create or edit a Course Pack in **Author Course Pack** with live schema diagnostics, and select **Start trial** to test drafts in an isolated Trial Workspace that leaves draft source files untouched.
- **Guided Exercise flow & inline Reference Solution Change Explanations.** Compare a Reference Solution or Starter file **in-place** inside the center Monaco editor without opening a modal that obscures the manual, and apply changes to disk only after explicit confirmation. Exercises with `changeExplanations` (such as TypeScript Exercises 1 and 8) include a file-grouped **Change Explanation** index and inline code notes explaining *what* changed, *why*, and the *resulting behavior*, alongside a focused step-by-step guided flow on TypeScript Exercise 1.
- **Editor with conflict protection & One-Click Managed Language Servers.** Monaco watches disk changes in your Workspace—clean buffers auto-reload when edited in an external IDE, while unsaved drafts prompt to **Load Disk** or **Keep Draft**. Built-in one-click **Managed LSP** installation (`gopls@v0.21.1`, `typescript-language-server@4.3.3`, `pyright-langserver` `1.1.407`, and `jdtls`) manages status, reconnect lifecycle, and automatic Workspace activation at the nearest Module Root, degrading cleanly to syntax highlighting when uninstalled.
- **Native terminals and Managed Daemons.** Interactive terminals run through Unix `openpty` and Windows ConPTY with resizable splitters and terminal maximize. CodeLab Studio routes `daemon` Command Blocks to named service tabs and `oneshot` Command Blocks to idle terminals. Before verification runs, CodeLab Studio starts any required Managed Daemon or restarts it after source edits. If an external process holds the port, CodeLab Studio reports `DAEMON_PORT_CONFLICT` and never kills that external process.
- **Headless Exercise verification.** Automated Checks run in an isolated process group on Unix or a Job Object on Windows. Supported Check types are `http_assert`, `command_test`, `test_suite`, and `self_check`. Language adapters run `go test -json -race`, `bun test` or Node, `pytest --json-report`, and `javac` with JUnit 5, then report structured expected and actual diffs. Passing all required Checks marks the Exercise complete (sticky across later edits until reset) and records the completion in your local learning activity heatmap. See [`docs/verification.md`](docs/verification.md) for the Check schema and timeouts.
- **Managed Runtimes.** **Preflight** checks local toolchains and language servers in parallel. When a system toolchain is absent or outdated—or when **Prefer Managed Runtime** is enabled in **Settings**—CodeLab Studio installs SHA-256 verified archives into an isolated `runtimes/` directory without touching your system `PATH`. Supported Managed Runtimes are Bun `1.3.13`, Go `1.23.12`, Eclipse Temurin JDK `21.0.13.1+2` with JUnit `1.13.4`, and `uv` `0.11.6` with Python `3.12.13` and `pytest` `8.4.2`.
- **Local ACP AI Tutor.** **AI Tutor** connects to a local coding agent over ACP (Agent Client Protocol over stdio JSON-RPC 2.0). Built-in presets cover Claude Code (`claude-agent-acp`), Codex CLI (`codex-acp`), Gemini CLI (`gemini --acp`), OpenCode (`opencode acp`), and custom commands—complete with built-in setup/auth guidance and handshake testing. Highlight any text in the manual, editor, or terminal to open the **Selection Ask** pill and attach quote context directly. Each prompt attaches a removable 4D Context Snapshot capped at 6,000 input tokens (filtering `.env`, `*secret*`, and `*key*`), supports **Socratic Guidance** and **Direct Answer** styles, and enforces `guided_readonly` (default) or `strict_ask_all` Permission Policies with explicit approval cards. Version 1 supports local ACP agents only and requires no external LLM API keys; see [ADR-0004](docs/adr/0004-v1-acp-only-ai-tutor.md).
- **Full bilingual experience & independent dual-scene themes.** Live switching between `en-US` and `zh-CN` updates both the application UI and all 4 built-in Course Packs while preserving Workspace state and learning progress. Camp Home (`homeTheme`, default Light) and Workshop (`workbenchTheme`, default Dark) toggle Light/Dark independently, alongside Compact / Standard / Large code font size presets (`12.5px`, `13.5px`, `15px`).

## Built-in Course Packs

The binary embeds 4 bilingual (`zh-CN` & `en-US`) Course Packs with 31 Exercises in total. Each Course Pack ships localized Markdown manuals, Starter files, automated Checks, and Reference Solutions.

| Course ID | Language | Exercises | Managed Runtime / LSP | Directory |
| --- | --- | --- | --- | --- |
| `go-goframe-practice` | Go | 10 | Go `1.23.12` / `gopls` | [`builtin-courses/go-goframe-practice`](builtin-courses/go-goframe-practice) |
| `java-rate-limiter` | Java 21 | 7 | Temurin JDK 21 + JUnit 5 / `jdtls` | [`builtin-courses/java-rate-limiter`](builtin-courses/java-rate-limiter) |
| `python-data-clean` | Python | 6 | `uv` + Python `3.12.13` + `pytest` / `pyright-langserver` | [`builtin-courses/python-data-clean`](builtin-courses/python-data-clean) |
| `ts-data-pipeline` | TypeScript | 8 | Bun `1.3.13` or Node 22+ / `typescript-language-server` | [`builtin-courses/ts-data-pipeline`](builtin-courses/ts-data-pipeline) |

Run this command to regenerate the Course Pack IDs, languages, and Exercise counts:

```sh
node -e '
	const fs = require("fs");
	for (const dir of fs.readdirSync("builtin-courses").sort()) {
		const m = JSON.parse(fs.readFileSync(`builtin-courses/${dir}/codelab.json`, "utf8"));
		const exercises = m.chapters.filter((c) => c.kind === "exercise").length;
		console.log(`${m.courseId}\t${m.language}\t${exercises}`);
	}
'
```

## Prerequisites

Install these tools before you build or test CodeLab Studio from source:

- Node.js 22 or newer and `pnpm` 12.
- The Rust stable toolchain with `rustfmt` and `clippy` for Rust edition 2024.
- Go 1.22 or newer for the full Rust integration test suite.
- A local ACP-compatible agent CLI or adapter, such as `claude-agent-acp` (for Claude Code), `codex-acp` (for Codex CLI), `gemini`, or `opencode`, for the **AI Tutor**.

On Debian or Ubuntu, install the Tauri 2 system libraries before you build:

```sh
sudo apt-get update && sudo apt-get install -y --no-install-recommends \
	libwebkit2gtk-4.1-dev \
	libayatana-appindicator3-dev \
	librsvg2-dev \
	libssl-dev \
	patchelf
```

## Run and verify locally

Follow these steps to start the desktop app in development mode:

1. Install frontend dependencies:

```sh
pnpm install
```

2. Launch the Tauri 2 desktop window:

```sh
pnpm tauri dev
```

To isolate app data for a local run, set `CODELAB_DATA_DIR` before you launch:

```sh
CODELAB_DATA_DIR=/tmp/codelab-studio-data pnpm tauri dev
```

Use these commands to build the desktop bundle and run verification suites:

| Command | Purpose |
| --- | --- |
| `pnpm tauri build` | Build the Tauri desktop bundle for the current platform. |
| `pnpm run check:all` | Run ESLint, Stylelint, `scripts/check-guards.mjs`, TypeScript typecheck, `cargo fmt`, Vitest, Vite build, `cargo clippy`, and `cargo test --workspace`. |
| `pnpm test` | Run Vitest unit and `CoreClient` seam tests. |
| `pnpm run test:browser` | Run Playwright browser seam tests for Camp Home, Workshop, Monaco, xterm.js, focus, and layout. |
| `pnpm run check:rust` | Run `cargo fmt --all -- --check`, `cargo clippy --workspace --all-targets -- -D warnings`, and `cargo test --workspace`. |
| `pnpm run check:guards` | Run architecture, IPC contract parity, i18n, and CSS token guards. |

Before you run `pnpm run test:browser` for the first time, install the Playwright Chromium shell:

```sh
pnpm exec playwright install --with-deps chromium --only-shell
```

## Course Pack format

A Course Pack is a directory that pairs a standard Markdown manual with optional metadata, Starter files, Checks, and Reference Solutions. The layout below matches `crates/codelab-core/src/course/pack.rs`:

- `codelab.json` declares `schemaVersion` `"1.0"`, `courseId`, `title`, optional `language`, `entryFile`, `starterDir`, `checksFile`, `dependencies`, `chapters` (with optional `guidance` and `changeExplanations`), and optional `translations` (e.g. `en-US` pointing to `README.en-US.md`).
- `README.md`, or the path set in `entryFile`, holds the Markdown practice manual.
- `starter/` holds initial Workspace files copied only when a learner binds an empty directory.
- `.codelab-checks.json` declares automated Checks and optional `requiresDaemon` services per Chapter.
- `solutions/<chapterId>/` holds optional Reference Solution file snapshots for inline side-by-side diffs.

Here is a minimal `codelab.json` manifest:

```json
{
	"schemaVersion": "1.0",
	"courseId": "example-go-lab",
	"title": "Example Go Lab",
	"language": "go",
	"entryFile": "README.md",
	"starterDir": "starter",
	"checksFile": ".codelab-checks.json",
	"chapters": [
		{
			"chapterId": "ex-1",
			"title": "Exercise 1: Return JSON",
			"kind": "exercise",
			"match": {
				"headingPrefix": "Exercise 1:"
			},
			"entryFile": "main.go"
		}
	]
}
```

A single Markdown file also opens without `codelab.json`. CodeLab Studio splits Chapters at H2 headings, turns `bash`, `sh`, and `zsh` fenced blocks into Command Blocks, and sanitizes HTML with `ammonia`.

## Trust boundaries and local storage

CodeLab Studio is not an OS or container sandbox. Once you trust a Course and run commands or Checks, spawned processes run with your local user permissions. Three application guardrails apply before execution. See [ADR-0005](docs/adr/0005-trust-and-consent-guardrails.md) for the security model:

- **Trust State outside Workspaces.** External local Courses and Git Courses open in read-only preview until you trust them. Trust records persist in `trust.json` inside the app data directory so a Course Pack cannot forge its own trust.
- **Canonical path containment.** Every file read and write goes through `cap-std` canonical root checks that block `..` traversal and symlinks outside the Course Pack or Workspace root.
- **Structured command inspection.** Before any Command Block, Check command, or ACP command runs, `tree-sitter-bash` parses the shell AST. CodeLab Studio asks you to confirm unparseable shell syntax and destructive commands such as `rm -rf`, `sudo`, `doas`, `mkfs`, `dd if=`, piped shells, `eval`, and `source`.

CodeLab Studio stores state in two local locations. Every JSON store writes atomically and quarantines corrupt files under `.corrupt.*` backups on recovery:

- **App data directory.** CodeLab Studio uses the OS Tauri app data directory by default, or the path in `CODELAB_DATA_DIR` when set. That directory holds `settings.json`, `recents.json`, `trust.json`, `activity.json`, `runtime-preferences.json`, and `runtimes/`.
- **Workspace metadata directory.** CodeLab Studio stores Workspace state in `<workspace>/.codelab/`, and you can add that directory to `.gitignore`. That directory holds `workspace.json`, `progress.json`, `metrics.json`, `tutor-history.json`, and `command-cwds.json`.

## Architecture and repository layout

`crates/codelab-core` is the single domain authority and has no dependency on Tauri. See [ADR-0002](docs/adr/0002-rust-core-as-domain-authority.md). `src-tauri` forwards `AppCommand` calls, `codelab://core-event` events, native dialogs, and shutdown hooks directly to `codelab_core::App`. The React frontend in `src` communicates with the backend only through `CoreClient`.

The repository organizes application code, built-in Course Packs, website, verification guards, and documentation into seven main directories:

| Path | Role |
| --- | --- |
| [`crates/codelab-core`](crates/codelab-core) | Tauri-free Rust domain core for Courses, Workspaces, Managed Runtimes, Managed LSPs, PTY execution, verification, activity tracking, ACP tutor, and storage. |
| [`src-tauri`](src-tauri) | Thin Tauri 2 desktop shell and IPC event bridge. |
| [`src`](src) | React 19, TypeScript, Monaco, xterm.js, and Tailwind CSS desktop interface (Camp Home + Three-Column Workshop). |
| [`builtin-courses`](builtin-courses) | Four embedded bilingual Course Packs with Starter files, Checks, and Reference Solutions. |
| [`website`](website) | Bilingual landing and download website deployed to GitHub Pages. |
| [`scripts`](scripts) | Repository guard runner in [`scripts/check-guards.mjs`](scripts/check-guards.mjs). |
| [`docs`](docs) | Verification reference, release guide, 9 ADRs, design specification, and PRD archive. |

Run this command to list every top-level tracked directory in the repository:

```sh
git ls-tree -d --name-only HEAD
```

## Documentation

The documents below define the domain vocabulary, architecture decisions, verification rules, and engineering standards. When earlier product briefs differ from the ADRs, follow the ADRs.

| Document | Scope |
| --- | --- |
| [`GLOSSARY.md`](GLOSSARY.md) | Canonical domain terms and avoided synonyms. |
| [`docs/adr/`](docs/adr/) | Nine Architecture Decision Records, `0001` through `0009`. Run `ls -1 docs/adr/*.md` to list them. |
| [`docs/verification.md`](docs/verification.md) | Check schema, language test adapters, timeouts, and Managed Daemon rules. |
| [`docs/releasing.md`](docs/releasing.md) | Desktop Release packaging, checksum verification, and Public Preview publishing flow. |
| [`CODING_STANDARDS.md`](CODING_STANDARDS.md) | Architecture seams, crash-safe persistence, error localization, and UI craft rules. |
| [`DESIGN.md`](DESIGN.md) | Camp + Workshop dual-scene color tokens, typography, contrast targets, and layout rules. |
| [`PRODUCT.md`](PRODUCT.md) | Early product brief kept for background context. |

## License

No `LICENSE` file exists in this repository yet.
