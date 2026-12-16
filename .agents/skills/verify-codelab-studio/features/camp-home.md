# Camp Home, Activity Heatmap & Quick Find

Camp Home (**学习营地首页**) is the default landing surface (`homeTheme: "light"` warm-paper palette, independent of `workbenchTheme: "dark"`). It provides navigation (**学习概览**, **课程库**, **工作区**), a procedural Canvas mountain landscape resume hero card, real 18-week learning activity tracking, shortcuts modal, and global `⌘K` Quick Find.

## Sub-features

- Independent home light/dark theme toggle (redraws the procedural Canvas mountain day/night scene without changing the Workshop theme).
- Collapsible sidebar (`收起侧栏` / `展开侧栏`), three views (**学习概览**, **课程库**, **工作区**), and **键盘快捷键** modal.
- Empty and post-completion 18-week real learning activity heatmap + streak counter, plus zero-duplicate sticky counting and Privacy clearing.
- Global `⌘/Ctrl + K` Quick Find on Camp Home (courses + recent workspaces) and inside Workshop (chapters + workspace files + course switch).

## How to get to it (user POV)

Launch CodeLab Studio with an empty `CODELAB_DATA_DIR` to land on **学习概览** (**Overview**). Use the top-right moon/sun icon button (**切换首页为深色外观** / **切换首页为浅色外观**) to toggle the home theme, the sidebar links to switch views, and `⌘K` (or **快速查找**) to open Quick Find.

## Driving it with the desktop window

1. On Launch 1 with fresh app data, confirm Camp Home opens in light theme with the procedural mountain hero card (**开始练习** / **Start**), **我的课程** list, and **学习记录** showing the empty state (**暂无完成记录**, `0 天`, `0 题`). Capture `01-camp-home-light.png`.
2. Click **切换首页为深色外观** in the Camp header. Confirm the warm-paper palette switches to dark Camp tones and the hero mountain landscape redraws into its night scene. Check `$VERIFY_TMP/data/settings.json` records `"homeTheme": "dark"` while `"workbenchTheme"` remains `"dark"`. Capture `01b-camp-home-dark.png`, then toggle back to light (**切换首页为浅色外观**).
3. Test sidebar collapse (**收起侧栏** -> **展开侧栏**) and click **键盘快捷键** in the sidebar footer to confirm the shortcuts dialog lists `⌘/Ctrl + K`, `⌘/Ctrl + B`, `⌘/Ctrl + S`, `⌘/Ctrl + Enter`, and `Esc`, then press `Esc` to close.
4. Press `⌘K` (or click **快速查找**). Confirm the Quick Find dialog shows **课程** results; type `TypeScript` and verify filtering works, then press `Esc` to dismiss.
5. Switch to **课程库** and verify custom `Select` filters for **按学习状态筛选** and **按编程语言筛选** (no native OS `<select>` popup). Switch to **工作区** and confirm the clean empty state (**暂无本地工作区记录**). Return to **学习概览**.
6. Later in the run, after completing at least one exercise in [Exercise Checks](exercise-checks.md), return to Camp Home via **返回首页**. Confirm **学习记录** now renders the 18-week heatmap with today's cell highlighted, `连续学习 1 天`, and `累计完成 1 题` (or the actual unique completed exercise count). Hover or focus today's cell and verify the detail line (`M月D日 · 完成 N 题`). Capture `camp-heatmap-populated.png`.
7. Rerun Checks on the same already-completed exercise, return to Camp Home, and confirm `累计完成` did NOT increment (sticky deduplication).
8. Open **设置** → **隐私与本地数据** and click **清空学习记录**. Close Settings and confirm Camp Home **学习记录** immediately returns to **暂无完成记录** (`0 天`, `0 题`). Capture `camp-heatmap-cleared.png`.

## Gotchas

- Never expect pre-populated fake streak/heatmap data on a fresh data directory; empty state is required until a real exercise completes.
- `⌘K` Quick Find inside a bound Workshop prioritizes **当前课程章节** and **工作区文件**, followed by **切换课程**.

[Camp Home](../../../../src/components/camp/CampHome.tsx) · [Hero Card](../../../../src/components/camp/CampHeroCard.tsx) · [Activity Card](../../../../src/components/camp/CampActivityCard.tsx) · [Command Palette](../../../../src/components/studio/CommandPalette.tsx)
