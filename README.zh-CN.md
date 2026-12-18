# CodeLab Studio

阅读[英文版 README](README.md)。

CodeLab Studio 是运行在 macOS、Windows 和 Linux 上的本地优先桌面编程实践工作台。它在一个窗口中打开 Markdown 实践手册或 Course Pack，将浅色营地首页与深色三栏编码工作台结合，配套提供本地 Workspace、Monaco 代码编辑器、原生终端、无头 Exercise 验收、一键 Managed Runtime 与托管 LSP，以及可选的本机 ACP 助教。

应用不需要账号、订阅或远端服务。在离线状态下，你仍然可以阅读手册、编辑代码、运行终端命令并完成 Exercise 验收。

![CodeLab Studio 营地首页](website/public/screenshots/welcome-home.png)

![CodeLab Studio 三栏编码工作台](website/public/screenshots/workbench-live.png)

## 下载（`v0.2.0` Public Preview）

预构建的 Desktop Release 以 Public Preview 形式发布在 [GitHub Releases (`v0.2.0`)](https://github.com/faiz-gear/codelab-studio/releases/tag/v0.2.0)，并附带 [`SHA256SUMS.txt`](https://github.com/faiz-gear/codelab-studio/releases/download/v0.2.0/SHA256SUMS.txt) 校验清单。

| 平台 | 安装包 | 直接下载 | 安装说明 |
| --- | --- | --- | --- |
| macOS（Apple Silicon & Intel） | `CodeLab-Studio-0.2.0-macos-universal.dmg` | [下载 DMG](https://github.com/faiz-gear/codelab-studio/releases/download/v0.2.0/CodeLab-Studio-0.2.0-macos-universal.dmg) | 采用 ad-hoc 签名，尚未完成 Apple 公证；首次打开若触发提示，请在 **系统设置 → 隐私与安全性** 中允许。 |
| Windows（x64） | `CodeLab-Studio-0.2.0-windows-x64.exe` | [下载 NSIS 安装包](https://github.com/faiz-gear/codelab-studio/releases/download/v0.2.0/CodeLab-Studio-0.2.0-windows-x64.exe) | 预览版安装包尚未代码签名；若 SmartScreen 弹窗提示，点击 **更多信息 → 仍要运行**。 |
| Linux（x64） | `CodeLab-Studio-0.2.0-linux-x64.AppImage` | [下载 AppImage](https://github.com/faiz-gear/codelab-studio/releases/download/v0.2.0/CodeLab-Studio-0.2.0-linux-x64.AppImage) | 基于 Ubuntu 22.04 构建，运行前执行 `chmod +x`；需要系统支持 AppImage/FUSE。 |

## 核心能力

CodeLab Studio 将只读的 Course 内容与可写的本地代码目录分离。下文中的领域术语均以 [`GLOSSARY.md`](GLOSSARY.md) 为准。

- **营地首页与三栏编码工作台。** CodeLab Studio 采用双场景桌面布局（`≥ 1024×720`）：
  - **营地首页（默认浅色）：** 暖纸森绿主题与程序化昼夜山谷插画，提供可折叠侧边栏（**学习概览**、**课程库**、**工作区** 与最近打开列表）、一键续学主卡、仅存本地的 18 周学习记录热力图与连续天数统计，以及全局 `⌘/Ctrl + K` 快速查找。
  - **三栏编码工作台（默认深色）：** 石墨靛蓝编码桌面，包含左侧常驻 `章节 / 文件` 导轨、中间 Monaco 编辑器 + 可拖拽调节的底部 `验收结果 / 终端` 面板（支持终端最大化）、右侧严格互斥的 `练习说明 / AI 助教` 双标签栏，以及 `⌘/Ctrl + B` 专注模式。
- **分离只读 Course 与可写 Workspace。** Course 是只读的内容与规则源，Workspace 是绑定到某门 Course 的本地可写目录。同一门 Course 可以绑定多个 Workspace。首次绑定空目录时，CodeLab Studio 会把 Course 的 Starter 文件（初始代码与可见测试）复制到该目录；绑定非空目录时，已有文件保持不变。
- **四种 Course 来源与内置创作。** 支持打开内置 Course Pack、本地 Course Pack 目录、单文件 Markdown 或缓存后的 Git 仓库。你也可以在 **创作课程包** 中新建或编辑草稿并查看实时 Schema 诊断，点击 **试跑** 在隔离的临时 Trial Workspace 中以学习者视角演练，不改动草稿源文件。
- **聚焦引导流与原地 Reference Solution 变更说明。** 对比 Reference Solution 或 Starter 文件时，直接在中间编辑器原地展开双列 Diff（不会遮挡右侧说明），只有你显式确认后才会写入磁盘。带有 `changeExplanations` 的练习（如 TypeScript 练习 1 与练习 8）支持按文件分组的 **变更说明** 索引与行内代码注释，解释改动内容、原因与最终行为；TypeScript 练习 1 还提供聚焦分步引导流。
- **带冲突保护的编辑器与一键托管语言服务（LSP）。** 编辑器基于 Monaco 并监听 Workspace 磁盘变化：外部 IDE 修改未改动文件时自动重载，存在未保存草稿时清晰提示 **加载磁盘版** 或 **保留草稿**。内置一键托管 LSP 安装与管理（`gopls@v0.21.1`、`typescript-language-server@4.3.3`、`pyright-langserver` `1.1.407` 与 `jdtls`），按当前打开文件最近的 Module Root 自动激活、支持状态监控与断线重连；未安装时平稳保持语法高亮。
- **原生终端与 Managed Daemon。** 交互终端在 Unix 上基于 `openpty`，在 Windows 上基于 ConPTY，支持可拖拽分栏与终端最大化。CodeLab Studio 会把 `daemon` 类型的 Command Block 路由到具名服务终端，把 `oneshot` 类型的 Command Block 路由到空闲终端。验收运行前，若章节声明了所需服务且尚未启动或源码已更新，工作台会自动启动或重启该 Managed Daemon。若目标端口已被外部进程占用，工作台报告 `DAEMON_PORT_CONFLICT` 且绝不强杀外部进程。
- **无头 Exercise 验收。** 自动 Check 运行在 Unix 独立进程组或 Windows Job Object 中，不污染交互终端。支持的 Check 类型包括 `http_assert`、`command_test`、`test_suite` 和 `self_check`。语言适配器调用真实本地测试框架（`go test -json -race`、`bun test` 或 Node、`pytest --json-report`、`javac` 与 JUnit 5），输出结构化的预期与实际 Diff。所有必选 Check 通过后，Exercise 标记为完成（后续修改保持粘性直至重置），并自动记入本地学习热力图。完整 Check 规则与超时说明见 [`docs/verification.md`](docs/verification.md)。
- **隔离的 Managed Runtime。** **运行环境** 并行探测本机工具链与语言服务。当系统工具链缺失、版本过低或在 **设置** 中开启 **优先托管版** 时，CodeLab Studio 会将经 SHA-256 校验的归档包解压到隔离的 `runtimes/` 目录，不改动系统 `PATH`。支持的 Managed Runtime 包括 Bun `1.3.13`、Go `1.23.12`、Eclipse Temurin JDK `21.0.13.1+2` 与 JUnit `1.13.4`，以及 `uv` `0.11.6`、Python `3.12.13` 与 `pytest` `8.4.2`。
- **本机 ACP 助教。** **AI 助教** 通过 ACP（基于 stdio 的 JSON-RPC 2.0 Agent Client Protocol）连接你本机已认证的编码 Agent CLI。内置预设覆盖 Claude Code（`claude-agent-acp`）、Codex CLI（`codex-acp`）、Gemini CLI（`gemini --acp`）、OpenCode（`opencode acp`）与自定义命令，并提供内置安装/登录指引与握手测试。在练习说明、编辑器代码或终端报错中划选任意片段，点击浮现的 **划词问 AI** 胶囊即可携带引用直接提问。每次提问附带可逐项移除的四维 Context Snapshot（输入上限 6,000 tokens，自动过滤 `.env`、`*secret*` 与 `*key*`），支持 **苏格拉底式引导** 与 **直接解答** 两种风格，并默认通过 `guided_readonly`（可切换 `strict_ask_all`）Permission Policy 对写入、命令执行和越界读取强制弹窗审批。v1 仅支持本机 ACP 助教，无需外部 LLM API Key，范围决策见 [ADR-0004](docs/adr/0004-v1-acp-only-ai-tutor.md)。
- **完整中英双语体验与独立双场景主题。** 支持在简体中文（`zh-CN`，默认）与英文（`en-US`）之间实时热切换，界面与全部 4 套内置 Course Pack 同步切换，完整保留工作区状态与学习进度。营地首页（`homeTheme`，默认浅色）与编码工作台（`workbenchTheme`，默认深色）独立切换浅/深色主题，并提供紧凑 / 标准 / 大号三档代码字号（`12.5px`、`13.5px`、`15px`）。

## 内置 Course Pack

应用内置 4 套中英双语（`zh-CN` 与 `en-US`）Course Pack，共 31 个 Exercise。每套 Course Pack 都包含双语 Markdown 实践手册、Starter 文件、自动验收规则与 Reference Solution。

| Course ID | 语言 | Exercise 数量 | 托管运行时 / 托管 LSP | 目录 |
| --- | --- | --- | --- | --- |
| `go-goframe-practice` | Go | 10 | Go `1.23.12` / `gopls` | [`builtin-courses/go-goframe-practice`](builtin-courses/go-goframe-practice) |
| `java-rate-limiter` | Java 21 | 7 | Temurin JDK 21 + JUnit 5 / `jdtls` | [`builtin-courses/java-rate-limiter`](builtin-courses/java-rate-limiter) |
| `python-data-clean` | Python | 6 | `uv` + Python `3.12.13` + `pytest` / `pyright-langserver` | [`builtin-courses/python-data-clean`](builtin-courses/python-data-clean) |
| `ts-data-pipeline` | TypeScript | 8 | Bun `1.3.13` 或 Node 22+ / `typescript-language-server` | [`builtin-courses/ts-data-pipeline`](builtin-courses/ts-data-pipeline) |

运行以下命令可重新核对上述 Course ID、语言与 Exercise 数量：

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

## 环境要求

从源码构建或运行测试前，先准备以下工具：

- Node.js 22 或更新版本，以及 `pnpm` 12。
- Rust stable 工具链，包含 `rustfmt` 和 `clippy`，支持 Rust edition 2024。
- Go 1.22 或更新版本，用于运行完整的 Rust 集成测试套件。
- 本机已安装的 ACP 兼容代理 CLI 或适配器，例如 `claude-agent-acp`（Claude Code）、`codex-acp`（Codex CLI）、`gemini` 或 `opencode`，用于启用 **AI 助教**。

在 Debian 或 Ubuntu 上构建前，先安装 Tauri 2 所需的系统库：

```sh
sudo apt-get update && sudo apt-get install -y --no-install-recommends \
	libwebkit2gtk-4.1-dev \
	libayatana-appindicator3-dev \
	librsvg2-dev \
	libssl-dev \
	patchelf
```

## 本地运行与验证

按以下步骤在开发模式下启动桌面应用：

1. 安装前端依赖：

```sh
pnpm install
```

2. 启动 Tauri 2 桌面窗口：

```sh
pnpm tauri dev
```

如果需要在本地测试时隔离应用数据，在启动前设置 `CODELAB_DATA_DIR`：

```sh
CODELAB_DATA_DIR=/tmp/codelab-studio-data pnpm tauri dev
```

使用以下命令打包或运行各类验证套件：

| 命令 | 用途 |
| --- | --- |
| `pnpm tauri build` | 为当前平台构建 Tauri 桌面安装包。 |
| `pnpm run check:all` | 依次运行 ESLint、Stylelint、`scripts/check-guards.mjs`、TypeScript 类型检查、`cargo fmt`、Vitest、Vite 构建、`cargo clippy` 与 `cargo test --workspace`。 |
| `pnpm test` | 运行 Vitest 单元测试与 `CoreClient` 边界测试。 |
| `pnpm run test:browser` | 运行 Playwright 浏览器边界测试，覆盖营地首页、三栏工作台、Monaco、xterm.js、焦点与布局。 |
| `pnpm run check:rust` | 运行 `cargo fmt --all -- --check`、`cargo clippy --workspace --all-targets -- -D warnings` 与 `cargo test --workspace`。 |
| `pnpm run check:guards` | 运行架构纯净度、IPC 契约一致性、国际化与 CSS 令牌守卫检查。 |

首次运行 `pnpm run test:browser` 前，先安装 Playwright 的 Chromium 运行壳：

```sh
pnpm exec playwright install --with-deps chromium --only-shell
```

## Course Pack 目录格式

Course Pack 是包含标准 Markdown 手册以及可选元信息、Starter、验收规则和参考代码的目录。以下结构对应 `crates/codelab-core/src/course/pack.rs` 的解析契约：

- `codelab.json` 声明 `schemaVersion` `"1.0"`、`courseId`、`title`，以及可选的 `language`、`entryFile`、`starterDir`、`checksFile`、`dependencies`、`chapters`（可附带 `guidance` 引导流与 `changeExplanations` 变更说明）及 `translations`（例如指向 `README.en-US.md` 的 `en-US` 译文）。
- `README.md` 或 `entryFile` 指定的路径存放 Markdown 实践手册。
- `starter/` 存放初始代码文件，仅在学习者绑定空目录时复制。
- `.codelab-checks.json` 按章节声明自动 Check 与可选的 `requiresDaemon` 常驻服务。
- `solutions/<chapterId>/` 存放可选的 Reference Solution 文件快照，用于原地双列 Diff 对照。

以下是一个最小化的 `codelab.json` 示例：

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

没有 `codelab.json` 的单文件 Markdown 同样可以直接打开。CodeLab Studio 会按 H2 标题切分 Chapter，将 `bash`、`sh`、`zsh` 代码围栏识别为 Command Block，并使用 `ammonia` 清洗 HTML。

## 信任边界与本地存储

CodeLab Studio 不是操作系统或容器级进程沙箱。一旦你信任某门 Course 并运行命令或验收，派生进程会以你当前的本地用户权限运行。工作台在执行前提供三层应用级护栏，安全模型见 [ADR-0005](docs/adr/0005-trust-and-consent-guardrails.md)：

- **独立于 Workspace 的 Trust State。** 外部本地 Course 与 Git Course 在你显式授信前锁定为只读预览。信任记录保存在应用数据目录的 `trust.json` 中，Course Pack 无法自行伪造信任状态。
- **规范路径边界校验。** 所有文件读写都经过 `cap-std` 规范根目录校验，阻断 `..` 路径穿越与指向 Course Pack 或 Workspace 根目录之外的软链接。
- **结构化高危命令检查。** 任何 Command Block、验收命令或 ACP 命令执行前，都会经由 `tree-sitter-bash` 解析语法树。遇到无法解析的 Shell 语法，以及 `rm -rf`、`sudo`、`doas`、`mkfs`、`dd if=`、管道注入 Shell、`eval`、`source` 等破坏性命令时，必须由你显式确认后才会执行。

CodeLab Studio 在两处本地目录保存状态。所有 JSON 存储均采用原子写入，文件损坏时会将原文件隔离为 `.corrupt.*` 备份并恢复默认值：

- **应用数据目录。** CodeLab Studio 默认使用操作系统对应的 Tauri 应用数据目录，设置 `CODELAB_DATA_DIR` 后使用该目录。目录内保存 `settings.json`、`recents.json`、`trust.json`、`activity.json`、`runtime-preferences.json` 和 `runtimes/`。
- **Workspace 元数据目录。** CodeLab Studio 将 Workspace 状态保存在 `<workspace>/.codelab/`，你可以把该目录加入 `.gitignore`。目录内保存 `workspace.json`、`progress.json`、`metrics.json`、`tutor-history.json` 和 `command-cwds.json`。

## 架构与仓库结构

`crates/codelab-core` 是唯一的领域真源，不依赖 Tauri，设计决策见 [ADR-0002](docs/adr/0002-rust-core-as-domain-authority.md)。`src-tauri` 仅把 `AppCommand`、`codelab://core-event` 事件流、原生文件选择器和退出清理钩子转发给 `codelab_core::App`。`src` 中的 React 前端只通过 `CoreClient` 与后端通信。

仓库将应用代码、内置课程、官网、守卫脚本和文档组织在七个主要目录中：

| 路径 | 职责 |
| --- | --- |
| [`crates/codelab-core`](crates/codelab-core) | 脱离 Tauri 的 Rust 领域核心，负责课程解析、工作区、托管运行时、托管 LSP、PTY 执行、无头验收、学习记录、ACP 助教与持久化。 |
| [`src-tauri`](src-tauri) | 薄 Tauri 2 桌面外壳与 IPC 事件桥接层。 |
| [`src`](src) | 基于 React 19、TypeScript、Monaco、xterm.js 和 Tailwind CSS 的桌面界面（营地首页与三栏编码工作台）。 |
| [`builtin-courses`](builtin-courses) | 四套中英双语内置 Course Pack，包含 Starter、验收规则和 Reference Solution。 |
| [`website`](website) | 部署到 GitHub Pages 的中英双语官网与下载落地页。 |
| [`scripts`](scripts) | 位于 [`scripts/check-guards.mjs`](scripts/check-guards.mjs) 的仓库守卫脚本。 |
| [`docs`](docs) | 验收参考文档、发布流程指南、9 份 ADR、视觉设计规范与历史 PRD。 |

运行以下命令可列出仓库中全部已跟踪的顶层目录：

```sh
git ls-tree -d --name-only HEAD
```

## 相关文档

下表列出领域词汇、架构决策、验收规则与编码规范。当早期产品文档与 ADR 存在冲突时，以 ADR 为准。

| 文档 | 内容范围 |
| --- | --- |
| [`GLOSSARY.md`](GLOSSARY.md) | 规范领域术语与避免使用的近义词。 |
| [`docs/adr/`](docs/adr/) | 9 份架构决策记录，编号 `0001` 至 `0009`。运行 `ls -1 docs/adr/*.md` 可列出全部文件。 |
| [`docs/verification.md`](docs/verification.md) | Check 配置结构、语言测试适配器、超时与 Managed Daemon 规则。 |
| [`docs/releasing.md`](docs/releasing.md) | Desktop Release 打包、校验和核对与 Public Preview 发布步骤。 |
| [`CODING_STANDARDS.md`](CODING_STANDARDS.md) | 架构边界、崩溃安全持久化、错误本地化与界面工程规范。 |
| [`DESIGN.md`](DESIGN.md) | 营地 + 工作台双场景色彩令牌、字号排版、对比度要求与布局规范。 |
| [`PRODUCT.md`](PRODUCT.md) | 早期产品简报，仅作背景参考。 |

## 许可证

本仓库尚未添加 `LICENSE` 文件。
