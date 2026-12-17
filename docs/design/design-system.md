# CodeLab Studio — Camp + Workshop（A+B）双场景设计系统规范

> 根目录主规范：[DESIGN.md](../../DESIGN.md) · 令牌源文件：[src/styles/tokens.css](../../src/styles/tokens.css) · 同步副本：[tokens.css](./tokens.css) · Tailwind 映射：[tailwind.config.js](./tailwind.config.js)

---

## 1. 核心设计哲学

1. **双场景独立调性（Camp 首页 + Workshop 工坊）**：
   - **首页（Camp，默认浅色）**：采用暖纸林绿配色与过程式 Canvas 昼夜山景插画（零外部网络资源，完全符合 Tauri 离线 CSP），聚焦一键续学、课程库检索、真实本地工作区管理与诚实的本地学习活动热力图。
   - **工坊（Workshop，默认深色）**：采用石墨靛紫三栏结构（面向 `≥ 1024×720` 桌面端），服务长时间阅读、编码、原地内联多文件 Diff、无头验收（`⌘/Ctrl + Enter`）、终端/常驻服务排障与本机 ACP AI 助教对话。
   - 两个场景通过 `homeTheme` 与 `workbenchTheme` 独立持久化并首帧预水合，互不干扰。
2. **收缩后的极简主题契约**：已正式下线旧版独立外观抽屉、8 色 `data-accent` 预设与旧单主题控件；语言切换、双场景明暗外观、代码字号与默认外部 IDE 统一收编至四标签设置弹窗（`Editor & Desktop`），同时 Rust 核心保留对老版 `settings.json`（含 `theme` / `accent`）的无损兼容反序列化。
3. **统一三栏骨架与严格双 Tab**：引导式练习、普通实战与课程创作工作台共享同一套三栏工坊外壳——左栏原地切换「章节 / 文件」、中央承载多文件编辑器 + 原地内联多文件 Diff + 底部「验收结果 / 终端」双 Tab、右栏严格互斥「练习说明 / AI 助教」双 Tab（不引入第四栏）。
4. **WCAG 2.1 AA 对比度与动效克制**：四套双场景色板及共享浅/深语义、语法、徽章令牌全部通过 `≥ 4.5:1` 自动化校验；UI 字重封顶 `500`（Medium），数值采用 `JetBrains Mono + tabular-nums`；首页与工坊切换在支持内核且 `prefers-reduced-motion: no-preference` 时启用 View Transitions API，否则瞬时切换。

---

## 2. 四套双场景色板（WCAG 2.1 AA 实测校准）

| 语义令牌 | Camp Light（首页默认） | Camp Dark | Workshop Dark（工坊默认） | Workshop Light | 用途 |
|---|---|---|---|---|---|
| `--scene-paper` | `#ffffff` | `#181d1c` | `#191919` | `#ffffff` | 主内容区、代码编辑区底面 |
| `--scene-wash` | `#f6f7f5` | `#131816` | `#121214` | `#f7f7fb` | 侧栏、顶栏、次级轨道底面 |
| `--scene-stroke` | `#e4e7e3` | `#313936` | `#303035` | `#e4e4ed` | `1px` 分割线与卡片描边 |
| `--scene-ink` | `#1b2823` | `#f1f5f3` | `#f6f5fa` | `#20202e` | 标题、核心正文与活跃项文字 |
| `--scene-sub` | `#46544f` | `#c6d0cd` | `#c3c3d0` | `#46544f` | 副标题、说明正文 |
| `--scene-quiet` | `#67716c` | `#a2aea9` | `#a09fae` | `#67716c` | 路径、时间戳、次要标注（AA 校准） |
| `--scene-accent` | `#126349` | `#8be0be` | `#b9afff` | `#5846bd` | 主按钮、当前 Tab 指示、聚焦环 |
| `--scene-on-accent` | `#ffffff` | `#112b22` | `#21194b` | `#ffffff` | 实心强调按钮文字 |
| `--scene-select` | `#e3eee7` | `#213d32` | `#29253e` | `#ecebf9` | 侧栏选中态、当前章节、引导高亮底 |
| `--scene-good` | `#187457` | `#70dcb0` | `#70dcb0` | `#187457` | 验收通过、粘性完成态、运行就绪 |
| `--scene-bad` | `#b94124` | `#ffa085` | `#ffa085` | `#b94124` | 验收失败、高危确认、错误提示 |
| `--scene-sky` | `#faf4e5` | `#202f36` | — | — | 首页山景英雄卡底色与左侧文字雾化层 |

---

## 3. 桌面端结构与交互约束（`≥ 1024×720`）

- **首页（Camp）**：左可折叠侧栏（`244px` / `≤ 1220px` 缩至 `213px`，含 `⌘K` 快速查找、学习概览 / 课程库 / 工作区导航、最近工作区、新建课程、快捷键、真实 `PreflightPopover`）+ 主区（山景续学英雄卡 + `我的课程` 与真实 18 周学习活动热力图双列布局）。
- **工坊（Workshop）**：
  - **顶栏（`.desk-top`）**：返回首页（带未保存草稿保护）、`⌘K` 快速查找、上下章节切换、专注模式（`⌘/Ctrl + B` 同时收起左右两栏）、运行环境 `PreflightPopover`、工坊明暗切换与设置弹窗入口，在 `1024×720..1440×900` 中英双语下零折行、零裁切。
  - **左栏**：微型山景 + 课程切换器 + 分段进度轨 + 原地「章节 / 文件」切换。
  - **中栏**：多文件标签页编辑器 + 行内 `GuidedCodeNote` / `ChangeExplanation` 浮层 + 原地双列 Monaco 内联多文件 Diff（带过期版本冲突保护与显式合并确认）+ 底部「验收结果 / 终端」双 Tab（固定 `运行验收 ⌘↵`，运行命令或常驻服务自动切入终端并保留状态指示）。
  - **右栏**：严格互斥的「练习说明 / AI 助教」双 Tab；切回说明时保留助教流式会话与待审批工具权限并在标签显示状态点。
- **全量自动化守卫**：由 `scripts/check-guards.mjs` 与 `src/__tests__/tokens.contrast.test.ts` 强制保障——ADR-0002 Core 纯净性、Rust/TS 契约 1:1 一致、中英双语全树与术语表对齐、零硬编码 JSX、零原生 `<select>`、零旧版 `[data-accent]`/`[data-theme]` 规则、生产代码零原型目录/脚本残留以及 `tokens.css` 字节级同步。
