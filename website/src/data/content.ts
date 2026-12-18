export type Locale = "zh-CN" | "en-US";
export type PlatformId = "macos" | "windows" | "linux";
export type CourseId = "go" | "ts" | "python" | "java";

export const REPO_URL = "https://github.com/faiz-gear/codelab-studio";
export const RELEASE_VERSION = "v0.2.0";
export const RELEASE_TAG_URL = `${REPO_URL}/releases/tag/${RELEASE_VERSION}`;
export const CHECKSUMS_URL = `${REPO_URL}/releases/download/${RELEASE_VERSION}/SHA256SUMS.txt`;

export interface InstallerAsset {
  id: PlatformId;
  fileName: string;
  formatLabel: string;
  downloadUrl: string;
  verifyCmd: string;
}

export const INSTALLERS: Record<PlatformId, InstallerAsset> = {
  macos: {
    id: "macos",
    fileName: "CodeLab-Studio-0.2.0-macos-universal.dmg",
    formatLabel: "DMG",
    downloadUrl: `${REPO_URL}/releases/download/${RELEASE_VERSION}/CodeLab-Studio-0.2.0-macos-universal.dmg`,
    verifyCmd: "shasum -a 256 CodeLab-Studio-0.2.0-macos-universal.dmg",
  },
  windows: {
    id: "windows",
    fileName: "CodeLab-Studio-0.2.0-windows-x64.exe",
    formatLabel: "NSIS .exe",
    downloadUrl: `${REPO_URL}/releases/download/${RELEASE_VERSION}/CodeLab-Studio-0.2.0-windows-x64.exe`,
    verifyCmd: "Get-FileHash .\\CodeLab-Studio-0.2.0-windows-x64.exe -Algorithm SHA256",
  },
  linux: {
    id: "linux",
    fileName: "CodeLab-Studio-0.2.0-linux-x64.AppImage",
    formatLabel: "AppImage",
    downloadUrl: `${REPO_URL}/releases/download/${RELEASE_VERSION}/CodeLab-Studio-0.2.0-linux-x64.AppImage`,
    verifyCmd: "sha256sum CodeLab-Studio-0.2.0-linux-x64.AppImage",
  },
};

export const GO_EX1_RAW_MARKDOWN: Record<Locale, string> = {
  "zh-CN": `## 练习 1：让一个请求完成往返

先理解 HTTP 服务最小需要什么。在 \`task-api/main.go\` 中为健康检查路由加上 \`GET\` 方法前缀（Go 1.22+）：

\`\`\`go
mux.HandleFunc("GET /healthz", healthz)
\`\`\`

启动本地服务：

\`\`\`bash
go run .
\`\`\`

在另一个终端逐条验证：

\`\`\`bash
curl -i http://127.0.0.1:8080/healthz
curl -i -X POST http://127.0.0.1:8080/healthz
curl -i http://127.0.0.1:8080/missing
\`\`\`

**验收：**
- GET /healthz 返回 200 和 {"status":"ok"}
- POST /healthz 返回 405 Method Not Allowed
- GET /missing 返回 404 Not Found`,
  "en-US": `## Exercise 1: Complete one HTTP round-trip

See the smallest piece an HTTP server needs. In \`task-api/main.go\`, prefix the health route with \`GET\` (Go 1.22+):

\`\`\`go
mux.HandleFunc("GET /healthz", healthz)
\`\`\`

Start the local server:

\`\`\`bash
go run .
\`\`\`

In a second terminal, verify each request:

\`\`\`bash
curl -i http://127.0.0.1:8080/healthz
curl -i -X POST http://127.0.0.1:8080/healthz
curl -i http://127.0.0.1:8080/missing
\`\`\`

**Checks:**
- GET /healthz returns 200 with {"status":"ok"}
- POST /healthz returns 405 Method Not Allowed
- GET /missing returns 404 Not Found`,
};

export const GO_EX1_STARTER_CODE: Record<Locale, string> = {
  "zh-CN": `package main

import (
\t"encoding/json"
\t"net/http"
)

func healthz(w http.ResponseWriter, _ *http.Request) {
\tw.Header().Set("Content-Type", "application/json")
\t_ = json.NewEncoder(w).Encode(map[string]string{
\t\t"status": "ok",
\t})
}

func routes() *http.ServeMux {
\tmux := http.NewServeMux()
\t// TODO: 给 /healthz 补上 GET 方法前缀
\tmux.HandleFunc("/healthz", healthz)
\treturn mux
}`,
  "en-US": `package main

import (
\t"encoding/json"
\t"net/http"
)

func healthz(w http.ResponseWriter, _ *http.Request) {
\tw.Header().Set("Content-Type", "application/json")
\t_ = json.NewEncoder(w).Encode(map[string]string{
\t\t"status": "ok",
\t})
}

func routes() *http.ServeMux {
\tmux := http.NewServeMux()
\t// TODO: prefix /healthz with GET method
\tmux.HandleFunc("/healthz", healthz)
\treturn mux
}`,
};

export const GO_EX1_SOLUTION_CODE: Record<Locale, string> = {
  "zh-CN": `package main

import (
\t"encoding/json"
\t"net/http"
)

func healthz(w http.ResponseWriter, _ *http.Request) {
\tw.Header().Set("Content-Type", "application/json")
\t_ = json.NewEncoder(w).Encode(map[string]string{
\t\t"status": "ok",
\t})
}

func routes() *http.ServeMux {
\tmux := http.NewServeMux()
\t// 已补全 Go 1.22+ 方法路由前缀
\tmux.HandleFunc("GET /healthz", healthz)
\treturn mux
}`,
  "en-US": `package main

import (
\t"encoding/json"
\t"net/http"
)

func healthz(w http.ResponseWriter, _ *http.Request) {
\tw.Header().Set("Content-Type", "application/json")
\t_ = json.NewEncoder(w).Encode(map[string]string{
\t\t"status": "ok",
\t})
}

func routes() *http.ServeMux {
\tmux := http.NewServeMux()
\t// Added Go 1.22+ method route prefix
\tmux.HandleFunc("GET /healthz", healthz)
\treturn mux
}`,
};

export interface CourseItem {
  id: CourseId;
  badge: string;
  exerciseCount: number;
  runtime: string;
  lsp: string;
  runner: Record<Locale, string>;
  entryFile: string;
  accent: "teal" | "yellow" | "pink";
  title: Record<Locale, string>;
  summary: Record<Locale, string>;
  chapters: Record<Locale, string[]>;
  snippet: string;
}

export const BUILTIN_COURSES: CourseItem[] = [
  {
    id: "go",
    badge: "Go",
    exerciseCount: 10,
    runtime: "Go 1.23.12",
    lsp: "gopls",
    runner: {
      "zh-CN": "go test -json -race + HTTP 断言",
      "en-US": "go test -json -race + HTTP assertions",
    },
    entryFile: "task-api/main.go",
    accent: "teal",
    title: {
      "zh-CN": "Go 与 GoFrame 开发实践手册",
      "en-US": "Go & GoFrame Engineering Handbook",
    },
    summary: {
      "zh-CN": "围绕同一个任务管理 API，从标准库 net/http、并发锁、SQLite 持久化到迁移 GoFrame ORM，支持中英实时切换与 10 个递进实战练习。",
      "en-US": "Build one Task API from Go stdlib net/http, concurrency, and SQLite persistence through a full GoFrame migration across 10 bilingual exercises.",
    },
    chapters: {
      "zh-CN": [
        "练习 0：写清楚系统的规则",
        "练习 1：让一个请求完成往返",
        "练习 2：在内存中实现任务管理",
        "练习 3：把业务规则从 HTTP 中提取出来",
        "练习 4：让状态跨越进程重启",
        "练习 5：让一次动作中的多次写入保持一致",
        "练习 6：让请求停止时，工作也能停止",
        "练习 7：迁移到 GoFrame HTTP 层",
        "练习 8：迁移到 GoFrame ORM",
        "练习 9：端到端行为一致性回归验收",
      ],
      "en-US": [
        "Ex 0: Define system rules & API contract",
        "Ex 1: Complete one HTTP round-trip",
        "Ex 2: In-memory task store",
        "Ex 3: Extract domain rules from HTTP",
        "Ex 4: Persist state across restarts",
        "Ex 5: Keep multi-write transactions atomic",
        "Ex 6: Propagate context cancellation",
        "Ex 7: Migrate HTTP layer to GoFrame",
        "Ex 8: Migrate storage to GoFrame ORM",
        "Ex 9: End-to-end parity verification",
      ],
    },
    snippet: `mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, _ *http.Request) {
    w.Header().Set("Content-Type", "application/json; charset=utf-8")
    _ = json.NewEncoder(w).Encode(map[string]string{"status": "ok"})
})`,
  },
  {
    id: "ts",
    badge: "TypeScript",
    exerciseCount: 8,
    runtime: "Bun 1.3.13 / Node 22+",
    lsp: "typescript-language-server",
    runner: {
      "zh-CN": "bun test / Node 原生 TS",
      "en-US": "bun test / native Node TS",
    },
    entryFile: "src/pipeline.ts",
    accent: "yellow",
    title: {
      "zh-CN": "TypeScript 数据流水线实战",
      "en-US": "TypeScript Data Pipeline Lab",
    },
    summary: {
      "zh-CN": "多文件函数判题，内置练习 1 聚焦引导流与参考解答变更说明索引：覆盖不可变过滤、字段归一化、去重聚合、游标分页与有界并发调度。",
      "en-US": "Multi-file function grading with a focused Exercise 1 guided flow and Reference Solution Change Explanations across filtering, dedup, pagination, and bounded concurrency.",
    },
    chapters: {
      "zh-CN": [
        "练习 1：成年用户筛选与不可变映射（含引导流与变更说明）",
        "练习 2：原始事件清洗与字段归一化",
        "练习 3：按 ID 去重并保留最新事件",
        "练习 4：按类目分组汇总金额与峰值延迟",
        "练习 5：确定性游标分页器",
        "练习 6：Promise.allSettled 容错批量收集",
        "练习 7：有界并发任务调度器",
        "练习 8：组装端到端异步数据流水线（含跨文件变更说明）",
      ],
      "en-US": [
        "Ex 1: Adult user filtering & immutable mapping (guided flow + notes)",
        "Ex 2: Raw event cleaning & field normalization",
        "Ex 3: Deduplicate by ID keeping latest event",
        "Ex 4: Category aggregation & peak latency",
        "Ex 5: Deterministic cursor pagination",
        "Ex 6: Fault-tolerant Promise.allSettled batch",
        "Ex 7: Bounded concurrency scheduler",
        "Ex 8: End-to-end async pipeline (multi-file change explanations)",
      ],
    },
    snippet: `export async function runWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T) => Promise<R>
): Promise<R[]>`,
  },
  {
    id: "python",
    badge: "Python",
    exerciseCount: 6,
    runtime: "uv 0.11.6 + Python 3.12.13",
    lsp: "pyright-langserver",
    runner: {
      "zh-CN": "pytest --json-report",
      "en-US": "pytest --json-report",
    },
    entryFile: "src/cleaner.py",
    accent: "teal",
    title: {
      "zh-CN": "Python 数据清洗与订单统计",
      "en-US": "Python Data Cleaning & Order Analytics",
    },
    summary: {
      "zh-CN": "通过 uv 隔离 Python 3.12 与 pytest 环境，搭配托管 pyright 补全，依次完成无效订单过滤、dataclass CSV 解析、去重、Top-N 排行与异常检测。",
      "en-US": "Isolated Python 3.12 & pytest via uv with managed pyright completion: clean malformed orders, parse CSV with dataclasses, deduplicate, compute Top-N categories, and flag anomalies.",
    },
    chapters: {
      "zh-CN": [
        "练习 1：清洗无效订单并按类目汇总金额",
        "练习 2：使用 dataclass 解析与校验订单 CSV",
        "练习 3：按订单号去重并保留最新状态",
        "练习 4：计算消费额 Top-N 类目排行",
        "练习 5：检测异常金额与重复订单",
        "练习 6：组装端到端订单统计报表",
      ],
      "en-US": [
        "Ex 1: Filter invalid orders & sum by category",
        "Ex 2: Parse & validate CSV with dataclasses",
        "Ex 3: Deduplicate orders keeping latest state",
        "Ex 4: Compute Top-N spending categories",
        "Ex 5: Detect anomalous amounts & duplicates",
        "Ex 6: Build end-to-end order summary report",
      ],
    },
    snippet: `@dataclass(frozen=True)
class OrderRecord:
    order_id: str
    category: str
    amount_cents: int`,
  },
  {
    id: "java",
    badge: "Java 21",
    exerciseCount: 7,
    runtime: "Temurin JDK 21 + JUnit 5",
    lsp: "jdtls",
    runner: {
      "zh-CN": "javac + JUnit 5 Console",
      "en-US": "javac + JUnit 5 Console",
    },
    entryFile: "src/main/java/.../TokenBucket.java",
    accent: "pink",
    title: {
      "zh-CN": "Java 21 并发限流器实战",
      "en-US": "Java 21 Concurrent Rate Limiter Lab",
    },
    summary: {
      "zh-CN": "使用 Temurin JDK 21、JUnit 5 与托管 jdtls，逐步手写线程安全的令牌桶、固定窗口、滑动日志、租户隔离与虚拟线程压测器。",
      "en-US": "Build thread-safe rate limiters with Temurin JDK 21, JUnit 5, and managed jdtls: token bucket, fixed window, sliding log, tenant isolation, and virtual-thread load runner.",
    },
    chapters: {
      "zh-CN": [
        "练习 1：线程安全的固定令牌桶",
        "练习 2：按时间均匀补充的令牌桶",
        "练习 3：固定时间窗口计数器",
        "练习 4：滑动时间窗口日志限流器",
        "练习 5：按租户 Key 隔离的并发限流器",
        "练习 6：Java 21 虚拟线程并发压测器",
        "练习 7：突发与持续双层组合限流器",
      ],
      "en-US": [
        "Ex 1: Thread-safe fixed token bucket",
        "Ex 2: Time-refilling token bucket",
        "Ex 3: Fixed time-window counter",
        "Ex 4: Sliding window log limiter",
        "Ex 5: Per-tenant concurrent rate limiter",
        "Ex 6: Java 21 virtual-thread load runner",
        "Ex 7: Composite burst & sustained limiter",
      ],
    },
    snippet: `public final class TokenBucket {
    private long tokens;
    public synchronized boolean tryAcquire() { ... }
}`,
  },
];

export const COPY = {
  "zh-CN": {
    nav: {
      tryIt: "互动试玩",
      markdown: "营地与工作台",
      courses: "四门双语课",
      tutor: "本机 AI 助教",
      download: "下载 v0.2.0",
      github: "GitHub 仓库",
      downloadShort: "下载 v0.2.0",
      langSwitch: "EN",
      builtInLabel: "4 套中英双语课 · 31 题",
      sidebarNoteTitle: "v0.2.0 · 离线可用 · 免登录",
      sidebarNoteBody: "零账号、零订阅。全新营地首页与三栏工作台、一键托管运行时与 LSP，中英实时切换全程本地运行。",
    },
    hero: {
      titleLine1: "别光看文档，",
      titleHighlight: "直接跑通",
      titleLine2Rest: "一门新语言。",
      subtitle:
        "AI 时代想快速上手 Go、TypeScript、Python 或 Java？把任意静态 Markdown 教程或内置双语课程包放进 CodeLab Studio：在全新营地首页追踪进度，在三栏深色工作台一窗读步骤、写代码、对比变更说明并跑真实测试验收。",
      ctaSecondary: "先改一行代码试试",
      downloadFor: {
        macos: "下载 macOS 通用版 v0.2.0",
        windows: "下载 Windows x64 版 v0.2.0",
        linux: "下载 Linux x64 版 v0.2.0",
      },
      metaLine: "v0.2.0 公开预览 · macOS / Windows / Linux · 中英双语课程 · 托管 LSP · 离线可用",
      staticCardTag: "静态 README.md",
      staticCardLine1: "## 练习 1：让一个请求完成往返",
      staticCardLine2: "```bash  go run .  ```",
      liveCardHeader: "task-api/main.go · 三栏工作台",
      liveTogglePass: "3/3 已通过",
      liveToggleFail: "2/3 点我验收",
      marginCalloutPass: "补上 GET 前缀，POST 405 立刻变绿！",
      marginCalloutFail: "点击右上角试跑，看路由补全后立刻变绿",
      steps: [
        {
          n: "1",
          title: "营地首页一键续学",
          desc: "支持单文件 .md、Git 仓库或 4 套中英双语内置课，带 18 周本地学习热力图与 ⌘K 快速查找。",
        },
        {
          n: "2",
          title: "三栏工作台同窗编码",
          desc: "可拖拽分栏、终端最大化、行内参考 Diff 与变更说明；缺运行时或 LSP 一键隔离安装。",
        },
        {
          n: "3",
          title: "真实测试框架验收",
          desc: "直接跑 go test、bun test、pytest、JUnit 5，输出清晰预期/实际 Diff，并可划词向本机 AI 助教提问。",
        },
      ],
    },
    playground: {
      heading: "点一下，看静态 Markdown 怎么变成活工作台",
      lead: "下面复刻了内置 Go 课程的「练习 1」。先切到静态原文感受日常切窗口的断点，再切回工作台改一行代码、查看行内参考 Diff 与变更说明，并点击运行验收。",
      previewBadge: "浏览器轻量试玩 · 真实桌面端运行本机 go test",
      tabStatic: "静态 README.md 原文",
      tabLive: "交互工作台",
      staticPainLabel: "以前读博客 / GitHub 教程：",
      staticPainText: "复制命令 → 切终端 → 手建目录 → 切 IDE 改代码 → 切回浏览器核对预期状态码……一题切 20+ 次窗口。",
      transformBtn: "一键转为交互工作台",
      step1Title: "启动本地服务",
      step1Sub: "task-api · 常驻 daemon（保存源码后验收前自动热重启）",
      step2Title: "修改 task-api/main.go",
      step2Sub: "把路由 \"/healthz\" 改为 Go 1.22+ 方法前缀 \"GET /healthz\"，或原地展开参考 Diff 与变更说明。",
      step3Title: "运行无头验收",
      runBtn: "运行验收",
      runningBtn: "验收中...",
      diffBtn: "原地对比参考与说明",
      closeDiffBtn: "返回编辑器",
      applyDiffBtn: "确认合并到当前文件",
      resetBtn: "重置初始代码",
      stickyDoneBadge: "已验收 · 完成态已粘性保留",
      expectedLabel: "预期",
      actualLabel: "实际",
      diffBeforeTitle: "当前 Workspace · main.go",
      diffAfterTitle: "Reference Solution · 参考版本",
      diffExplainTitle: "变更说明 · 1 处改动（按文件分组）",
      diffExplainWhat: "改动内容：为 /healthz 路由补充 Go 1.22+ 的 GET 方法前缀。",
      diffExplainWhy: "改动原因：不限定方法会匹配所有 HTTP 动词，导致 POST /healthz 误返回 200 而非 405。",
      hintAfterPass: "3/3 全部通过！在真实桌面端，你的代码改动留在本地 Workspace 目录，进度写入 .codelab/progress.json，并自动记入营地首页热力图。",
      hintBeforePass: "当前第 2 项未通过：未限定 GET 前缀时 POST 也会返回 200。试着把右侧第 18 行改成 \"GET /healthz\" 再点「运行验收」。",
      checks: [
        { id: "v1", label: "GET /healthz 返回 200 {\"status\":\"ok\"}", ms: "4ms" },
        {
          id: "v2",
          label: "POST /healthz 返回 405 Method Not Allowed",
          ms: "3ms",
          expected: "405 Method Not Allowed",
          actualFail: "200 OK（路由未限定 GET 方法前缀）",
        },
        { id: "v3", label: "GET /missing 返回 404 Not Found", ms: "2ms" },
      ],
    },
    markdownSection: {
      heading: "全新营地首页与三栏编码工作台，打开任意 Markdown",
      lead: "v0.2.0 引入双场景桌面布局：白天在浅色营地首页回看 18 周本地学习热力图并一键续学；进入课程后切入深色三栏工作台，支持拖拽分栏、终端最大化、行内参考 Diff 变更说明与 ⌘B 专注模式。",
      tabWorkbench: "真实桌面端 · 三栏编码工作台",
      tabWelcome: "真实桌面端 · 营地首页",
      captionWorkbench: "截取自 CodeLab Studio v0.2.0 桌面端：左侧章节/文件导轨 + 中间 Monaco 编辑器、Go LSP 就绪与底部验收面板 + 右侧「练习说明 / AI 助教」双标签",
      captionWelcome: "截取自 CodeLab Studio v0.2.0 桌面端：暖纸森绿营地首页、程序化昼夜山谷插画、4 套中英双语课程与 18 周本地学习热力图",
      calloutNote: "营地与工作台独立切换浅/深色，中英界面与课程实时同步",
      pillars: [
        {
          icon: "folder" as const,
          title: "营地概览、三栏工作台与原地参考变更说明",
          body: "只读 Course 与可写本地 Workspace 彻底分离。对比参考解答时在编辑器中原地展开双列 Diff，配套按文件分组的变更说明索引与行内注释，TypeScript 练习 1 还提供聚焦分步引导流。",
        },
        {
          icon: "shield" as const,
          title: "三层执行护栏，绝不替你盲目跑命令",
          body: "外部目录与 Git 仓库先以只读预览打开，显式授信后才能执行；路径读写受 cap-std 规范边界限制；rm -rf / sudo / 管道执行等高危 Shell 语法执行前必经 AST 检测弹窗确认。",
        },
        {
          icon: "code" as const,
          title: "与外部 IDE 共存，双语实时切换不丢进度",
          body: "工作区就是你硬盘上的真实文件夹，外部修改静默重载、草稿冲突清晰提示。界面与 4 套内置课程均支持简体中文 / English 实时热切换，完整保留当前进度与工作区状态。",
        },
      ],
    },
    coursesSection: {
      heading: "4 套中英双语实战课，运行时与 LSP 一键隔离装好",
      lead: "每套课程均提供完整的简体中文 / English 实践手册、Starter 工程、可见测试与 Reference Solution，并配套托管运行时与一键托管语言服务。",
      exercisesUnit: "题",
      runtimeLabel: "托管运行时",
      lspLabel: "托管语言服务",
      runnerLabel: "真实测试适配器",
      entryLabel: "入口文件",
      syllabusHeading: "完整练习目录",
      preflightTitle: "环境体检 · 一键托管运行时与托管语言服务（LSP）",
      preflightBody:
        "并行探测本机工具链与语言服务；缺失或版本过低时，在工作台内一键安装 SHA-256 校验的托管运行时与托管 LSP 到隔离目录——自动按最近 Module Root 激活补全与悬停文档、支持状态监测与重连，不改动系统 PATH。",
      runtimePills: [
        "Go 1.23.12 · gopls",
        "Bun 1.3.13 · ts-language-server",
        "uv + Python 3.12 · pyright",
        "Temurin JDK 21 · jdtls",
      ],
    },
    tutorSection: {
      heading: "内置 Claude Code / Codex ACP 预设，划词即可问本机助教",
      lead: "v0.2.0 内置 claude-agent-acp（Claude Code）、codex-acp（Codex CLI）、Gemini CLI 与 OpenCode 预设及安装登录指引，通过开放的 ACP（stdio JSON-RPC 2.0）协议直接连接你本机代理——无需额外配置 API Key；不装 AI 也 100% 离线可用。",
      agentsLabel: "内置本机 ACP 预设（点选查看配置指引）",
      setupGuideLabel: "安装与登录指引",
      selectionHint: "在练习手册、编辑器代码或终端报错中划选任意片段，点击浮现的「问 AI」胶囊即可附带上下文直接发问。",
      contextTitle: "可检视、可删减的 Context Snapshot",
      contextSub: "每次提问附带的 4 维上下文完全透明，硬上限 6,000 tokens，自动过滤 .env / *secret* / *key* 敏感文件。点击任意胶囊可移除：",
      chips: [
        { id: "chapter", label: "练习 1 章节摘要", tokens: 320 },
        { id: "file", label: "task-api/main.go (L14-20)", tokens: 410 },
        { id: "err", label: "验收失败 Diff (v2: 405 vs 200)", tokens: 260 },
        { id: "term", label: "终端日志尾 (go run .)", tokens: 190 },
      ],
      restoreChips: "恢复全部上下文",
      filterNote: "已自动过滤 .env · *secret* · *key*",
      modeSocratic: "引导思考（默认）",
      modeDirect: "直接解答",
      socraticReply:
        "你注册的是 \"/healthz\"，在 Go 1.22+ 的 ServeMux 里不写方法名会匹配所有 HTTP 方法。先想想：怎么在模式字符串里只允许 GET，让 POST 自动触发 405？",
      directReply:
        "把第 18 行 mux.HandleFunc(\"/healthz\", healthz) 改为 mux.HandleFunc(\"GET /healthz\", healthz)。Go 1.22 起 ServeMux 原生支持「方法 + 路径」模式，其余方法会自动返回 405 Method Not Allowed。",
      permTitle: "ACP 权限审批 · guided_readonly",
      permDesc: "默认自动放行 Workspace 内非敏感只读；涉及写入文件、执行终端命令或越界读取时，必须经你逐次批准。",
      permRequest: "请求修改 task-api/main.go（第 18 行）",
      permAllow: "允许本次写入",
      permDeny: "拒绝",
      permAllowedState: "已放行本次写入（仅限当前文件，随时可切换为 strict_ask_all 逐项审批）",
      permDeniedState: "已拒绝写入，你可以继续自己手写或在原地参考 Diff 中对照修改。",
      permReset: "重演审批",
    },
    downloadSection: {
      heading: "下载 CodeLab Studio v0.2.0 公开预览版",
      lead: "所有桌面安装包均由 GitHub Actions 自动构建并直接发布在 GitHub Releases（v0.2.0 Pre-release），附带 SHA-256 校验清单。",
      detectedTag: "推荐",
      downloadCta: "直接下载安装包",
      allReleasesLink: "前往 v0.2.0 GitHub Release 查看完整发行说明与安装包",
      checksumsLink: "查看 SHA256SUMS.txt",
      copyCmd: "复制校验命令",
      copiedCmd: "已复制",
      firstLaunchTitle: "公开预览版首次打开说明（诚实透明）",
      platforms: {
        macos: {
          name: "macOS（Apple Silicon & Intel 通用）",
          short: "macOS Universal",
          noteTitle: "macOS 尚未经过 Apple 公证",
          noteBody:
            "打开 DMG 将 CodeLab Studio 拖入「应用程序」文件夹。由于 v0.2.0 公开预览版采用 ad-hoc 签名、尚未完成 Apple 公证，首次打开时 macOS 可能会弹出 Gatekeeper 安全提示，请在「系统设置 → 隐私与安全性」中选择「仍要打开」。",
        },
        windows: {
          name: "Windows x64（NSIS 安装包）",
          short: "Windows x64",
          noteTitle: "Windows 安装包尚未代码签名",
          noteBody:
            "直接运行 .exe 安装程序。由于 v0.2.0 公开预览版尚未购买代码签名证书，Microsoft Defender SmartScreen 可能会显示安全提示，点击「更多信息 → 仍要运行」即可继续。",
        },
        linux: {
          name: "Linux x64（AppImage · Ubuntu 22.04 构建）",
          short: "Linux x64",
          noteTitle: "赋予可执行权限后直接运行",
          noteBody:
            "下载后执行 chmod +x CodeLab-Studio-0.2.0-linux-x64.AppImage 并运行。如新版 Ubuntu 提示缺少 libfuse2，可参阅 v0.2.0 GitHub Release 发行说明中的启动步骤。",
        },
      },
      authorTitle: "也在写技术博客或团队实战文档？",
      authorBody:
        "无需自建在线教学平台。沿用你的标准 Markdown，加上一份轻量 codelab.json（支持双语 translations 与变更说明）和 .codelab-checks.json，即可在内置「创作课程包」与隔离的 Trial Workspace 中试跑分发。",
      authorLink: "查看 Course Pack 目录规范",
    },
    footer: {
      tagline: "本地优先的桌面编程实践工作台 · 营地首页与三栏工作台 · 离线完整可用",
      docsZh: "简体中文文档",
      docsEn: "English README",
      releases: "v0.2.0 Releases",
      repo: "GitHub 仓库",
    },
  },
  "en-US": {
    nav: {
      tryIt: "Interactive Lab",
      markdown: "Camp & Workshop",
      courses: "4 Bilingual Courses",
      tutor: "Local AI Tutor",
      download: "Download v0.2.0",
      github: "GitHub",
      downloadShort: "Download v0.2.0",
      langSwitch: "中文",
      builtInLabel: "4 Bilingual Courses · 31 Exercises",
      sidebarNoteTitle: "v0.2.0 · Offline-complete · No login",
      sidebarNoteBody: "Zero accounts, zero subscriptions. New Camp Home & 3-column Workshop, one-click Managed Runtimes & LSPs, and live bilingual switching—all local.",
    },
    hero: {
      titleLine1: "Stop reading static docs.",
      titleHighlight: "Run your next",
      titleLine2Rest: " language.",
      subtitle:
        "Picking up Go, TypeScript, Python, or Java in the AI coding era? Open any Markdown tutorial or built-in bilingual Course Pack in CodeLab Studio: track progress in Camp Home, then drop into the dark three-column Workshop to code, inspect Change Explanations, and verify with real tests.",
      ctaSecondary: "Try editing 1 line below",
      downloadFor: {
        macos: "Download macOS Universal v0.2.0",
        windows: "Download Windows x64 v0.2.0",
        linux: "Download Linux x64 v0.2.0",
      },
      metaLine: "v0.2.0 Public Preview · macOS / Windows / Linux · Bilingual Courses · Managed LSPs · Offline",
      staticCardTag: "Static README.md",
      staticCardLine1: "## Exercise 1: One HTTP round-trip",
      staticCardLine2: "```bash  go run .  ```",
      liveCardHeader: "task-api/main.go · Three-Column Workshop",
      liveTogglePass: "3/3 Passed",
      liveToggleFail: "2/3 Click to verify",
      marginCalloutPass: "Add GET prefix — POST 405 turns green!",
      marginCalloutFail: "Click top-right badge to flip 2/3 → 3/3",
      steps: [
        {
          n: "1",
          title: "Resume from Camp Home",
          desc: "Open a single .md file, Git repo, or 4 bilingual built-in courses with an 18-week local activity heatmap and ⌘K Quick Find.",
        },
        {
          n: "2",
          title: "Code in the 3-column Workshop",
          desc: "Resizable splitters, terminal maximize, inline Reference Diff with Change Explanations, and one-click Managed Runtimes & LSPs.",
        },
        {
          n: "3",
          title: "Verify with real test runners",
          desc: "Runs real go test, bun test, pytest, and JUnit 5 with structured Expected vs Actual diffs—plus select-to-ask local AI Tutor.",
        },
      ],
    },
    playground: {
      heading: "Flip a static Markdown tutorial into a live workbench",
      lead: "Below is a browser preview of Exercise 1 from the built-in Go course. View the static README first, then switch to the live workbench, edit one line, inspect the inline Reference Diff & Change Explanation, and run checks.",
      previewBadge: "Lightweight browser preview · Desktop runs real local go test",
      tabStatic: "Static README.md",
      tabLive: "Interactive Workbench",
      staticPainLabel: "The old static-tutorial loop:",
      staticPainText: "Copy command → jump to terminal → create folder → switch to IDE → jump back to browser to check expected status codes… 20+ switches per exercise.",
      transformBtn: "Turn into Interactive Workbench",
      step1Title: "Start local daemon",
      step1Sub: "task-api · Managed Daemon (restarts automatically when source edits land)",
      step2Title: "Edit task-api/main.go",
      step2Sub: "Prefix \"/healthz\" with Go 1.22+ \"GET /healthz\", or inspect the inline Reference Diff & Change Explanation.",
      step3Title: "Run headless verification",
      runBtn: "Run checks",
      runningBtn: "Verifying...",
      diffBtn: "Inline Reference Diff & Notes",
      closeDiffBtn: "Return to Editor",
      applyDiffBtn: "Apply to Current File",
      resetBtn: "Reset starter",
      stickyDoneBadge: "Passed · Sticky completion recorded",
      expectedLabel: "Expected",
      actualLabel: "Actual",
      diffBeforeTitle: "Your Workspace · main.go",
      diffAfterTitle: "Reference Solution",
      diffExplainTitle: "Change Explanation · 1 change (grouped by file)",
      diffExplainWhat: "What changed: prefixed /healthz with Go 1.22+ GET method routing.",
      diffExplainWhy: "Why it matters: omitting the method matches every HTTP verb, so POST /healthz returns 200 instead of 405.",
      hintAfterPass: "All 3/3 checks passed! In the desktop app, edits stay in your local Workspace directory, progress persists atomically in .codelab/progress.json, and completions update your Camp Home heatmap.",
      hintBeforePass: "Check 2 failed: without the GET prefix, POST also returns 200. Edit line 18 to \"GET /healthz\" and click Run checks.",
      checks: [
        { id: "v1", label: "GET /healthz returns 200 {\"status\":\"ok\"}", ms: "4ms" },
        {
          id: "v2",
          label: "POST /healthz returns 405 Method Not Allowed",
          ms: "3ms",
          expected: "405 Method Not Allowed",
          actualFail: "200 OK (route missing GET method prefix)",
        },
        { id: "v3", label: "GET /missing returns 404 Not Found", ms: "2ms" },
      ],
    },
    markdownSection: {
      heading: "Camp Home + Three-Column Workshop for any Markdown tutorial",
      lead: "v0.2.0 introduces a dual-scene desktop layout: review your 18-week local learning heatmap and resume from light Camp Home, then code in the dark three-column Workshop with resizable splitters, terminal maximize, inline Reference Diff Change Explanations, and ⌘B Focus Mode.",
      tabWorkbench: "Real Desktop App · Three-Column Workshop",
      tabWelcome: "Real Desktop App · Camp Home",
      captionWorkbench: "Captured from CodeLab Studio v0.2.0: left Chapters/Files rail, center Monaco editor with Go LSP ready & bottom Checks panel, and right Instructions / AI Tutor dual tabs",
      captionWelcome: "Captured from CodeLab Studio v0.2.0: warm-paper Camp Home with procedural day/night mountain landscape, 4 bilingual Course Packs, and 18-week local activity heatmap",
      calloutNote: "Independent Camp & Workshop themes · live zh-CN / en-US sync",
      pillars: [
        {
          icon: "folder" as const,
          title: "Camp overview, 3-column Workshop & inline Change Explanations",
          body: "Course sources stay strictly read-only while edits live in your local Workspace. Compare Reference Solutions inline with a file-grouped Change Explanation index and code notes, plus a focused guided flow on TypeScript Exercise 1.",
        },
        {
          icon: "shield" as const,
          title: "Three execution guardrails before any shell command runs",
          body: "External folders and Git repos open in read-only preview until trusted; cap-std enforces canonical path containment; tree-sitter-bash inspects shell ASTs to gate destructive patterns like rm -rf or sudo.",
        },
        {
          icon: "code" as const,
          title: "Coexists with external IDEs & live bilingual switching",
          body: "Your Workspace is a real folder on disk with automatic clean reloads and clear draft conflict prompts. Switch both the UI and all 4 built-in Course Packs live between en-US and zh-CN without losing progress.",
        },
      ],
    },
    coursesSection: {
      heading: "4 bilingual engineering courses with Managed Runtimes & LSPs",
      lead: "Every built-in Course Pack ships full en-US and zh-CN manuals, Starter code, visible tests, Reference Solutions, and one-click isolated runtimes & language servers.",
      exercisesUnit: "ex",
      runtimeLabel: "Managed Runtime",
      lspLabel: "Managed LSP",
      runnerLabel: "Real Test Adapter",
      entryLabel: "Entry File",
      syllabusHeading: "Exercise Syllabus",
      preflightTitle: "Preflight · One-Click Managed Runtimes & Language Servers (LSP)",
      preflightBody:
        "Preflight checks local toolchains and language servers in parallel. Install SHA-256 verified Managed Runtimes and Managed LSPs into an isolated directory—activating per nearest Module Root with live status & reconnect without touching your global PATH.",
      runtimePills: [
        "Go 1.23.12 · gopls",
        "Bun 1.3.13 · ts-language-server",
        "uv + Python 3.12 · pyright",
        "Temurin JDK 21 · jdtls",
      ],
    },
    tutorSection: {
      heading: "Built-in Claude Code & Codex ACP presets with select-to-ask guidance",
      lead: "v0.2.0 ships claude-agent-acp (Claude Code), codex-acp (Codex CLI), Gemini CLI, and OpenCode presets with built-in setup & auth guidance over ACP (stdio JSON-RPC 2.0)—zero extra API keys, and the workbench stays 100% functional offline without AI.",
      agentsLabel: "Built-in local ACP presets (click for setup & auth guidance)",
      setupGuideLabel: "Setup & auth guidance",
      selectionHint: "Highlight text anywhere in instructions, editor code, or terminal errors and click the Selection Ask pill to attach quote context directly to AI Tutor.",
      contextTitle: "Inspectable, removable Context Snapshot",
      contextSub: "Every turn attaches a transparent 4D snapshot capped at 6,000 input tokens while filtering .env, *secret*, and *key* files. Click any chip to remove it:",
      chips: [
        { id: "chapter", label: "Ex 1 Chapter Summary", tokens: 320 },
        { id: "file", label: "task-api/main.go (L14-20)", tokens: 410 },
        { id: "err", label: "Failed Check Diff (v2: 405 vs 200)", tokens: 260 },
        { id: "term", label: "Terminal Tail (go run .)", tokens: 190 },
      ],
      restoreChips: "Restore all chips",
      filterNote: "Auto-filtered: .env · *secret* · *key*",
      modeSocratic: "Socratic Guidance (Default)",
      modeDirect: "Direct Answer",
      socraticReply:
        "You registered \"/healthz\" without an HTTP verb, so Go 1.22+'s ServeMux matches every method. How can you constrain that pattern to GET so POST automatically yields 405?",
      directReply:
        "Change line 18 from mux.HandleFunc(\"/healthz\", healthz) to mux.HandleFunc(\"GET /healthz\", healthz). Since Go 1.22, ServeMux supports method-prefixed routes and returns 405 Method Not Allowed for other methods.",
      permTitle: "ACP Permission Policy · guided_readonly",
      permDesc: "Allows non-sensitive reads inside the Workspace by default, while gating file writes, terminal commands, and out-of-workspace reads behind explicit approval cards.",
      permRequest: "Requests edit to task-api/main.go (line 18)",
      permAllow: "Allow write",
      permDeny: "Deny",
      permAllowedState: "Write approved for this request (switch to strict_ask_all in Settings anytime).",
      permDeniedState: "Write denied — keep editing yourself or inspect the inline Reference Solution diff.",
      permReset: "Replay prompt",
    },
    downloadSection: {
      heading: "Download CodeLab Studio v0.2.0 Public Preview",
      lead: "Built by GitHub Actions and distributed directly from GitHub Releases (v0.2.0 Pre-release) alongside SHA256SUMS.txt.",
      detectedTag: "Recommended",
      downloadCta: "Download installer",
      allReleasesLink: "View v0.2.0 release notes & installation details on GitHub Releases",
      checksumsLink: "SHA256SUMS.txt",
      copyCmd: "Copy checksum command",
      copiedCmd: "Copied",
      firstLaunchTitle: "Honest first-launch notes for Public Preview",
      platforms: {
        macos: {
          name: "macOS (Apple Silicon & Intel Universal)",
          short: "macOS Universal",
          noteTitle: "Ad-hoc signed · Not Apple notarized yet",
          noteBody:
            "Open the DMG and drag CodeLab Studio into Applications. Because v0.2.0 Public Preview is ad-hoc signed without Apple notarization, macOS may show a Gatekeeper prompt on first launch — allow it via System Settings → Privacy & Security.",
        },
        windows: {
          name: "Windows x64 (NSIS Installer)",
          short: "Windows x64",
          noteTitle: "Unsigned preview installer",
          noteBody:
            "Run the .exe installer. Because the v0.2.0 preview is unsigned, Microsoft Defender SmartScreen may display a prompt — select More info → Run anyway to continue.",
        },
        linux: {
          name: "Linux x64 (AppImage · Built on Ubuntu 22.04)",
          short: "Linux x64",
          noteTitle: "Mark executable and run",
          noteBody:
            "Run chmod +x CodeLab-Studio-0.2.0-linux-x64.AppImage and launch it. On newer Ubuntu releases requiring libfuse2, check the launch steps in the v0.2.0 GitHub Release notes.",
        },
      },
      authorTitle: "Writing technical blogs or team onboarding handbooks?",
      authorBody:
        "Skip hosting a proprietary learning site. Keep authoring in standard Markdown, add a lightweight codelab.json (with bilingual translations & Change Explanations) and .codelab-checks.json, and test drafts inside an isolated Trial Workspace.",
      authorLink: "Read the Course Pack format spec",
    },
    footer: {
      tagline: "Local-first desktop programming workbench · Camp Home & 3-Column Workshop · Offline-complete",
      docsZh: "简体中文文档",
      docsEn: "English README",
      releases: "v0.2.0 Releases",
      repo: "GitHub Repository",
    },
  },
} as const;
