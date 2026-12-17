# Three-Column Workshop Layout & Focus Mode

The learning Workshop renders a unified three-column desktop layout (`≥ 1024×720`) with a dedicated top bar (`WorkshopTopBar`), left rail (**章节 / 文件**), center stage (editor + bottom **验收结果 / 终端**), and right pane (**练习说明 / AI 助教**). Its default theme is dark (`workbenchTheme: "dark"`), independent of Camp Home.

## Sub-features

- Workshop top bar: **返回首页**, `⌘K` **快速查找**, chapter prev/next & chapter picker dropdown, **运行环境** popover, **专注模式** (`⌘B`), independent workshop light/dark toggle (**切换工坊为浅色外观** / **切换工坊为深色外观**), and **设置**.
- Left rail: miniature procedural mountain landscape, course switcher button, clickable segmented progress track, and in-place **章节** / **文件** toggle.
- Resizable splitters: left rail splitter, right pane splitter, and bottom pane splitter (drag + double-click reset, preserving minimum center editor width).
- Focus Mode: `⌘/Ctrl + B` or top-bar button hides both left and right panes; pressing `⌘/Ctrl + B` again or `Esc` restores all three columns.
- Unified three-column guided exercises: exercises with `guidance` (such as TypeScript Exercise 1) remain inside the three-column Workshop with inline **作者说明** note and **变更说明** index rather than hiding the manual pane.

## Driving it with the desktop window

1. Inside a bound built-in Go Workspace, confirm the Workshop opens in its dark theme while Camp Home remains light. Toggle **切换工坊为浅色外观** in the top bar and confirm only the Workshop switches to light; verify `$VERIFY_TMP/data/settings.json` shows `"workbenchTheme": "light"` while `"homeTheme"` is untouched, then switch back to dark. Capture `workshop-three-col.png`.
2. In the left rail, verify the miniature landscape, course switcher, segmented progress track, and chapter list (showing guide + exercise items with state dots and entry filenames). Click **文件** (**Files**) to switch the left rail in place to the workspace file tree (confirming **新建文件**, **定位当前文件**, **刷新文件树** controls), then switch back to **章节** (**Chapters**).
3. Drag the left rail splitter, right pane splitter, and bottom panel splitter (or focus each `role="separator"` and use arrow keys), confirming the center editor remains usable without clipping or button wrapping. Double-click each splitter (or press `Home`) to reset to defaults.
4. Press `⌘B` (or click **专注模式**). Confirm both the left rail and right pane hide while the center editor and bottom pane fill the window width. Capture `workshop-focus-mode.png`. Press `Esc` (with focus outside text inputs/overlays) or `⌘B` to restore the three-column layout.
5. Press `⌘K` inside the Workshop. Confirm Quick Find lists **当前课程章节**, **工作区文件**, and **切换课程**. Filter for `main.go` and press Return to open the file, or press `Esc` to close.
6. When testing the TypeScript built-in course (Exercise 1 has `guidance`), confirm the three-column Workshop structure remains intact alongside the inline **作者说明** card and editor **变更说明** toggle.

## Gotchas

- `Esc` only exits Focus Mode when no modal, command palette, popover, listbox, inline Diff, or text input/editor is active.
- Leaving the Workshop via **返回首页** with unsaved edits prompts **切换工作区前如何处理未保存的修改？** (**保存并切换** / **放弃修改** / **取消**).

[Workshop Top Bar](../../../../src/components/workshop/WorkshopTopBar.tsx) · [Workshop Left Rail](../../../../src/components/workshop/WorkshopLeftRail.tsx) · [Workshop Right Pane](../../../../src/components/workshop/WorkshopRightPane.tsx) · [Workshop Bottom Pane](../../../../src/components/workshop/WorkshopBottomPane.tsx)
