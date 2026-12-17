---
name: CodeLab Studio
description: Dual-scene Camp + Workshop (A+B) learning studio with warm-paper forest green Home, graphite-indigo 3-column coding Workshop, procedural day/night mountain landscape, WCAG 2.1 AA contrast, and View Transitions motion.
colors:
  camp-light-paper: "#ffffff"
  camp-light-wash: "#f6f7f5"
  camp-light-stroke: "#e4e7e3"
  camp-light-ink: "#1b2823"
  camp-light-sub: "#46544f"
  camp-light-quiet: "#67716c"
  camp-light-accent: "#126349"
  camp-light-on-accent: "#ffffff"
  camp-light-select: "#e3eee7"
  camp-light-good: "#187457"
  camp-light-bad: "#b94124"
  camp-light-sky: "#faf4e5"
  camp-dark-paper: "#181d1c"
  camp-dark-wash: "#131816"
  camp-dark-stroke: "#313936"
  camp-dark-ink: "#f1f5f3"
  camp-dark-sub: "#c6d0cd"
  camp-dark-quiet: "#a2aea9"
  camp-dark-accent: "#8be0be"
  camp-dark-on-accent: "#112b22"
  camp-dark-select: "#213d32"
  camp-dark-good: "#70dcb0"
  camp-dark-bad: "#ffa085"
  camp-dark-sky: "#202f36"
  workshop-dark-paper: "#191919"
  workshop-dark-wash: "#121214"
  workshop-dark-stroke: "#303035"
  workshop-dark-ink: "#f6f5fa"
  workshop-dark-sub: "#c3c3d0"
  workshop-dark-quiet: "#a09fae"
  workshop-dark-accent: "#b9afff"
  workshop-dark-on-accent: "#21194b"
  workshop-dark-select: "#29253e"
  workshop-dark-good: "#70dcb0"
  workshop-dark-bad: "#ffa085"
  workshop-light-paper: "#ffffff"
  workshop-light-wash: "#f7f7fb"
  workshop-light-stroke: "#e4e4ed"
  workshop-light-ink: "#20202e"
  workshop-light-sub: "#46544f"
  workshop-light-quiet: "#67716c"
  workshop-light-accent: "#5846bd"
  workshop-light-on-accent: "#ffffff"
  workshop-light-select: "#ecebf9"
  workshop-light-good: "#187457"
  workshop-light-bad: "#b94124"
  activity-streak: "#d36f34"
typography:
  display:
    fontFamily: '"Geist", -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", "Hiragino Sans GB", sans-serif'
    fontSize: "2rem"
    fontWeight: 500
    lineHeight: 1.12
    letterSpacing: "-0.03em"
  headline:
    fontFamily: '"Geist", -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", "Hiragino Sans GB", sans-serif'
    fontSize: "1.4375rem"
    fontWeight: 500
    lineHeight: 1.24
    letterSpacing: "-0.025em"
  title:
    fontFamily: '"Geist", -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", "Hiragino Sans GB", sans-serif'
    fontSize: "1.0625rem"
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: "-0.02em"
  body:
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", "Hiragino Sans GB", sans-serif'
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "-0.01em"
  label:
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", "Hiragino Sans GB", sans-serif'
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "-0.01em"
  code:
    fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace'
    fontSize: "0.84375rem"
    fontWeight: 400
    lineHeight: 1.63
    letterSpacing: "0em"
    fontFeature: '"tnum" 1'
rounded:
  xs: "5px"
  control: "8px"
  control-lg: "12px"
  panel: "14px"
  card: "15px"
  modal: "16px"
  surface: "22px"
  pill: "9999px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "5": "18px"
  "6": "20px"
  "8": "24px"
  "10": "32px"
  "12": "40px"
---

# Design System: CodeLab Studio (Camp + Workshop A+B)

## Overview

**Creative North Star: "Basecamp by Day, Focused Workshop by Night"**

CodeLab Studio separates the two cognitive modes of hands-on software engineering practice into two coordinated visual surfaces:

1. **Camp (Home Surface · Default Light):** Warm-paper forest green with a procedural day/night mountain valley illustration (`Canvas 2D`, zero external network assets). Camp centers on instant resumption, course discovery, real local Workspace management, and honest local-only learning activity tracking (18-week heatmap + streak).
2. **Workshop (Coding Surface · Default Dark):** Graphite-indigo three-column engineering bench (`≥ 1024×720`) built for extended reading, multi-file editing, in-place inline Diff review, deterministic headless verification (`⌘/Ctrl + Enter`), live terminal/daemon execution, and local ACP AI Tutor guidance.

Both scenes remember their Light/Dark preference independently (`homeTheme` and `workbenchTheme` persisted authoritatively in `codelab-core` and pre-hydrated synchronously before first paint). Legacy single-theme controls, the standalone Appearance drawer, and the 8-color `data-accent` preset grid are permanently retired.

**Key Characteristics:**
- **Four calibrated dual-scene palettes** (`Camp Light`, `Camp Dark`, `Workshop Dark`, `Workshop Light`) where every foreground, muted caption, accent, status indicator, selection wash, and sky overlay passes **WCAG 2.1 AA (≥ 4.5:1)**.
- **Strict desktop geometry (`≥ 1024×720`)**: collapsible Camp sidebar + overview/catalog/workspaces views; unified 3-column Workshop with persistent left `Chapters / Files` rail, center multi-file editor + inline multi-file Diff + bottom `Checks / Terminal` dual tabs, and strictly mutually exclusive right `Instructions / AI Tutor` dual tabs (never a 4th side-by-side column).
- **Procedural Landscape + View Transitions**: deterministic Canvas 2D mountain valley shifts smoothly between day and night palettes and morphs from the Camp hero card into the Workshop left-rail ridge via the View Transitions API when `prefers-reduced-motion: no-preference`.
- **Unified Settings & Zero Native `<select>`**: interface language (`zh-CN` / `en-US`, 100% key-aligned), independent Home/Workshop themes, code font size, preferred external IDE, 4-language managed runtimes, local ACP Tutor presets, and local-only privacy controls live inside the unified 4-tab Settings modal; every dropdown across the app uses the custom accessible `<Select>` combobox.

## Colors

Surface palettes are bound to `html[data-surface="camp" | "workshop"][data-surface-theme="light" | "dark"]` via `--scene-*` tokens in [tokens.css](src/styles/tokens.css) (mirrored byte-for-byte in [docs/design/tokens.css](docs/design/tokens.css)). Shared overlays, badges, and syntax colors resolve from `html[data-surface-theme="light" | "dark"]`.

### Dual-Scene Palette Matrix (WCAG 2.1 AA ≥ 4.5:1)

| Token | Camp Light (Default) | Camp Dark | Workshop Dark (Default) | Workshop Light | Role |
|---|---|---|---|---|---|
| `--scene-paper` | `#ffffff` | `#181d1c` | `#191919` | `#ffffff` | Primary content & editor surface |
| `--scene-wash` | `#f6f7f5` | `#131816` | `#121214` | `#f7f7fb` | Sidebars, topbar, recessed rails & trays |
| `--scene-stroke` | `#e4e7e3` | `#313936` | `#303035` | `#e4e4ed` | `1px` structural hairlines & pane borders |
| `--scene-ink` | `#1b2823` | `#f1f5f3` | `#f6f5fa` | `#20202e` | Primary headings, active titles, body ink |
| `--scene-sub` | `#46544f` | `#c6d0cd` | `#c3c3d0` | `#46544f` | Secondary prose, descriptions, metadata |
| `--scene-quiet` | `#67716c` | `#a2aea9` | `#a09fae` | `#67716c` | Quiet captions, timestamps, paths (AA calibrated) |
| `--scene-accent` | `#126349` | `#8be0be` | `#b9afff` | `#5846bd` | Primary CTA, active tab underline, focus ring |
| `--scene-on-accent` | `#ffffff` | `#112b22` | `#21194b` | `#ffffff` | Ink on filled primary accent buttons |
| `--scene-select` | `#e3eee7` | `#213d32` | `#29253e` | `#ecebf9` | Active navigation row, chapter step, guided highlight wash |
| `--scene-good` | `#187457` | `#70dcb0` | `#70dcb0` | `#187457` | Passed checks, sticky completion dot, ready runtime |
| `--scene-bad` | `#b94124` | `#ffa085` | `#ffa085` | `#b94124` | Failed checks, destructive confirmation, errors |
| `--scene-sky` | `#faf4e5` | `#202f36` | — | — | Camp Hero Landscape backdrop & left legibility fog |

### Activity Heatmap & Categorical Tones

- **Activity Heatmap (Camp):** 18-week × 7-day grid with 5 heat stops (`--scene-heat-0..4`): forest greens over `#e4e7e3` in Camp Light and luminous pine greens (`#28563e` → `#8ddaa6`) over `#313936` in Camp Dark; streak flame accent `--scene-streak: #d36f34`.
- **Categorical & Status Tones:** Shared `--tone-sky` (Go), `--tone-amber` (JS/TS, warnings, conflicts, ACP permission cards), `--tone-teal` (Python), `--tone-rose` (Java, destructive states), `--tone-green` (success/daemon running), and `--tone-violet` (AI/ACP context chips) use the `color-mix(in oklab, var(--tone) var(--badge-tint), var(--surface))` soft-wash formula (`10%` Light / `14%` Dark) paired with `var(--badge-ink)` (`86%` Light / `94%` Dark) to clear AA on every surface.
- **Monaco & xterm Sync:** Monaco editor/diff surfaces (`arc-light` `#ffffff` / `arc-dark` `#191919`) and xterm.js terminal palettes follow `settings.workbenchTheme` directly.

### Named Rules

- **The Dual-Scene Independence Rule:** Switching Camp Light/Dark never mutates Workshop Dark/Light, and vice versa. Cold start opens Camp using `homeTheme`; entering a Course or Draft switches `data-surface="workshop"` and applies `workbenchTheme`.
- **The Zero Legacy Accent Rule:** No `data-accent` selectors, 8-color swatch rows, or `data-theme` selectors exist in production CSS or wire contracts. Legacy `settings.json` files containing old `theme`/`accent` fields still deserialize losslessly in Rust (`homeTheme` falls back to legacy `theme`, `workbenchTheme` defaults to `"dark"`).

## Typography

- **Display Font:** `Geist` (fallback `-apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", "Hiragino Sans GB", sans-serif`)
- **Body Font:** `Inter` (same bilingual CJK fallback stack)
- **Code / Mono Font:** `JetBrains Mono` (fallback `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`)

### Hierarchy

- **Display** (`500`, `2rem` / `32px`, `1.12` line-height, `-0.03em` tracking): Camp resume hero course title and top-level Camp view headings.
- **Headline** (`500`, `1.4375rem` / `23px`, `1.24` line-height, `-0.025em` tracking): Active exercise heading in the Workshop right-pane manual.
- **Title** (`500`, `1.0625rem` / `17px`, `1.3` line-height, `-0.02em` tracking): Brand wordmark, course list headings, modal titles, settings section titles.
- **Body** (`400`, `0.875rem` / `14px`, `1.5–1.68` line-height, `-0.01em` tracking): Exercise manual prose, Camp descriptions, AI Tutor markdown responses.
- **Label** (`500`, `0.75rem–0.8125rem` / `12px–13px`, `1.4` line-height, `-0.01em` tracking): Buttons, tabs, segmented controls, badges, form labels, status footers.
- **Code / Mono** (`400` / `500`, user-configurable `--code-size` presets `12.5px` / `13.5px` / `15px` with `--code-lh = round(size + 8.5)`, `tabular-nums`): Monaco editor & diff, xterm terminal, command blocks, file tabs, paths, progress ratios, latencies, and token budgets.

### Named Rules

- **The Medium-Ceiling Rule (Guarded):** UI chrome typography caps at `font-weight: 500` (only `.md-prose strong` in rendered markdown prose may exceed `500`), enforced automatically by `css-font-weight-ceiling` in `scripts/check-guards.mjs`.
- **The Tabular Figures Rule:** All live counters (`4 / 10`, streak days, check durations, line/column readouts, token counts) use `JetBrains Mono` with `font-variant-numeric: tabular-nums`.

## Procedural Landscape & Motion

### Procedural Day/Night Mountain Landscape (`Landscape.tsx`)

- Rendered on a `<canvas class="lab-valley" aria-hidden="true">` with deterministic PRNG (`seed = 148`), capped DPR (`<= 2`), zero external image URLs, and full Tauri CSP compliance.
- **Day Mode (`dark = false`):** Warm golden sky gradient (`#f9eed7` → `#ffe0ad`), coral sun disk (`#ff925b`), soft cloud ribbons, six layered forest-green mountain ridges, lookout tower, pine silhouettes, subtle paper grain, and a left-side legibility fog gradient (`--scene-sky` fading to transparent) so hero text clears WCAG AA everywhere.
- **Night Mode (`dark = true`):** Deep slate-teal night sky (`#172b3b` → `#617379`), 87 deterministic stars, warm moon (`#ffe4a6`), deep pine silhouettes, amber-lit lookout tower windows, and dark fog overlay (`#202f36`).
- **Dual Placement:** Full-bleed backdrop in Camp's resume hero card (`.camp-resume`) and compact cropped ridge banner at the top of the Workshop left rail (`.desk-ridge`).

### View Transitions & Reduced Motion

- **Surface Transition Choreography:** Transitioning between Camp and Workshop invokes `document.startViewTransition` (guarded by `prefers-reduced-motion: no-preference` and desktop width) assigning shared `view-transition-name: studio-valley` to `.camp-resume` and `.desk-ridge` (`0.32s cubic-bezier(0.2, 0.8, 0.2, 1)`) so the mountain hero smoothly contracts into the Workshop left rail.
- **Reduced Motion Fallback:** Under `@media (prefers-reduced-motion: reduce)`, all `--duration-*` tokens collapse to `0ms`, CSS animations/transitions clamp to `0.01ms`, and `runSurfaceViewTransition` executes synchronously without view-transition animations.

## Desktop Layout & Geometry (`≥ 1024×720`)

CodeLab Studio is strictly a desktop workspace targeting `1024×720` through `1440×900+` (no `≤ 740px` mobile 3-tab layouts).

### 1. Camp Home Shell

- **Two-region grid (`.camp`):** Collapsible left sidebar (`244px` default, `213px` at `≤ 1220px`, `0px` collapsed) beside scrollable main canvas (`max-width: 1300px`, `padding: 0 5% 16px`).
- **Camp Sidebar (`.camp-side`):** Brand return-to-overview button → `⌘K` Quick Find trigger → primary views (`Overview`, `Course Catalog`, `Workspaces`) → Recent Workspaces list (top 5) → Footer actions (`New Course`, `Shortcuts`, real `PreflightPopover` runtime status).
- **Overview View:** Compact header (sidebar toggle, view heading, `Import Course`, Home Light/Dark toggle, `Settings`) → Mountain Resume Hero Card (`clamp(268px, 33vh, 324px)`, clickable segmented progress track, smart resume primary CTA) → 2-column split (`1.7fr` Course list with custom `<Select>` filter + `1fr` real 18-week Learning Activity heatmap with empty state).
- **Global `⌘/Ctrl + K` Quick Find:** Context-aware command palette—searches all Courses and Recent Workspaces from Camp, or current Course chapters, Workspace files, and fast Course switching from Workshop.

### 2. Workshop Three-Column Shell (Unified for Guided, Standard & Authoring)

- **Compact Top Bar (`.desk-top`, `height <= 56px`):** Back to Home (guarded by unsaved-draft confirmation), Quick Find (`⌘K`), Previous/Current/Next chapter jumper, Focus Mode (`⌘/Ctrl + B`), `PreflightPopover` runtime status, Workshop Light/Dark toggle, and Settings icon. Zero horizontal wrapping across `1024×720..1440×900` in both `zh-CN` and `en-US`.
- **Three Resizable Columns (`.desk-panes`):**
  1. **Left Rail (`.desk-chapters`):** Micro `<Landscape>` ridge, Course switcher trigger, segmented progress track, and in-place `Chapters / Files` switcher (`Chapters` lists guides + exercises with live status dots & entry file names; `Files` mounts the lazy `WorkspaceTree` with file creation). Resizable via vertical splitter (double-click resets).
  2. **Center Column (`.desk-writing`):**
     - **Editor & In-Place Inline Multi-File Diff:** Multi-file tab strip (dirty indicator + close), `Save`, custom `<Select>` External IDE launcher, `Compare Reference` / `Compare Starter`, `Explain changes` index toggle, guided target locator pill, external disk-conflict recovery bar, and bottom language/path/LSP status bar. Clicking `Compare Reference` or `Compare Starter` switches the center editor **in-place** to a dual-column Monaco Diff with a multi-file `<Select>` bar, stale-revision protection, explicit `Apply to Current File` confirmation, and `Return to Editor`—never opening a full-screen modal that hides the right pane. Guided exercises stay inside this exact 3-column skeleton with inline `GuidedCodeNote` / `ChangeExplanationEditorLayer` overlays (no layout-switching guided chrome).
     - **Unified Bottom Panel (`Checks / Terminal`):** Resizable via horizontal `.split-y` splitter (double-click resets). Defaults to `Checks` with persistent primary `Run Checks ⌘↵` CTA (`Mark Complete` for self-check-only exercises, plus `Next Exercise →` / `Back Home` on completion), export record, and reset progress. Running a tutorial command block or Managed Daemon auto-switches to `Terminal` (`xterm.js` multi-tab viewport, daemon live/stale-source indicator badge on the tab, port-conflict Ask AI, high-risk command confirmation, CWD override, maximize).
  3. **Right Column (`.desk-guide`):** **Strictly mutually exclusive `Instructions / AI Tutor` dual tabs** (never a 4th column). `Instructions` hosts the 3-step guided manual or linear fallback, executable command blocks, self-checks synced with the bottom Checks tab, collapsible secondary commands/reflections, and Git refresh / hot-reload banners. `AI Tutor` hosts the local ACP Tutor (`TutorDrawer`) with streaming turns, removable 4D context snapshot chips, Socratic/Direct teaching style toggle, `TutorPermissionCard` approvals, and Agent file Diff review. Switching back to `Instructions` keeps the ACP Tutor mounted so streaming turns and pending permissions persist seamlessly with an indicator dot on the `AI Tutor` tab. Selecting text anywhere (`SelectionAskPill`) or clicking any "Ask AI" trigger switches directly to `AI Tutor` with attached context.
- **Focus Mode (`⌘/Ctrl + B`):** Simultaneously hides both left and right columns so the center editor and bottom panel span full width; press `⌘/Ctrl + B` again or `Escape` (when no dialog/popover is open) to restore all three columns.
- **Workspace / Trust Gate Card:** Entering an unbound built-in Course or untrusted external/Git Course lands inside the Workshop with the right-pane manual readable immediately and a calm gate card in the center column for Workspace selection or explicit Trust confirmation (zero command execution or file writes before trust).
- **Authoring Workbench (`DraftWorkbench`):** Reuses the Workshop topbar, theme tokens, and split layout for live draft editing, preview, diagnostics, and Trial Workspace round-trips.

## Components & Accessibility

- **Custom Accessible `<Select>` (Zero Native `<select>`):** Every dropdown (Camp course filter, External IDE picker, Inline Diff file switcher, ACP preset picker, Authoring file/language picker) uses `src/components/Select.tsx` (`role="combobox"` + top-layer `popover="manual"` `role="listbox"`, full arrow/Home/End/Enter/Escape keyboard handling). Native `<select>` in production JSX is statically banned by `no-native-select-jsx` in `scripts/check-guards.mjs` and verified in Playwright.
- **Focus Management & Overlays:** Universal `:focus-visible` double ring (`--focus-outline`), focus trapping (`trapFocusOnTab`) and opener focus restoration across `RuntimeSettingsDialog`, `ImportCourseModal`, `CommandPalette`, `ShortcutsModal`, and `WorkspaceDialog`. Top-center floating `ToastStack` stays clear of editor controls and the AI composer.
- **Bilingual Integrity (`zh-CN` / `en-US`):** 100% key, nullability, and `{placeholder}` parity, zero hardcoded natural-language JSX, zero CJK outside `zh-CN.ts` (except `"简体中文"` autonym in `EditorSettingsPanel.tsx`), and strict natural-Chinese glossary enforcement via `scripts/check-guards.mjs`.

## Do's and Don'ts

### Do

- **Do** derive all Camp and Workshop colors from `--scene-*` tokens (or shared light/dark semantic tokens) and verify every new color pair clears WCAG 2.1 AA (≥ 4.5:1) in `src/__tests__/tokens.contrast.test.ts`.
- **Do** keep `src/styles/tokens.css` and `docs/design/tokens.css` byte-for-byte identical and register every stylesheet under `src/styles/` in `src/styles/loadStyles.ts`.
- **Do** keep the Workshop right pane strictly two-tab (`Instructions / AI Tutor`) and render reference/starter comparisons inline inside the center editor pane.
- **Do** honor `prefers-reduced-motion: reduce` across CSS transitions, View Transitions, and status pulse indicators.
- **Do** use `<Select>` for every dropdown and route all user-visible text and ARIA labels through `src/i18n/`.

### Don't

- **Don't** reintroduce standalone appearance drawers, 8-color `data-accent` presets, legacy `[data-theme=...]` selectors, or prototype directories/scripts (`src/prototype/`, `PrototypeSwitcher`, `pnpm prototype`).
- **Don't** render native `<select>` elements anywhere in `src/`.
- **Don't** add a 4th side-by-side Workshop column or switch away from the 3-column Workshop skeleton for guided exercises.
- **Don't** exceed `font-weight: 500` in UI chrome or add unverified external image/font network requests that violate Tauri's offline CSP.
- **Don't** add `≤ 740px` mobile tab layouts; preserve the `≥ 1024×720` desktop geometry floor.
