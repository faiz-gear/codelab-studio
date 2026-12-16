# Review a Reference Solution and restore the Starter (inline multi-file Diff)

Start in the built-in Go / GoFrame Workspace after [restart proof](recent-workspace.md), on Exercise 1 (`ex-1`) with `task-api/main.go` open and containing the saved run marker.

Reference Solution and Starter comparisons render **in place inside the center editor area** (`WorkspaceInlineDiff`) as a side-by-side Monaco Diff without opening a blocking modal or covering the right pane (**练习说明 / AI 助教**).

## Driving it with the desktop window

1. Confirm Exercise 1 (**练习 1：让一个请求完成往返**) is active and `task-api/main.go` is open. Click **对比参考** (`editor-compare-reference`) in the editor top header (or the **对比参考** button under **修改代码** in the right-pane instructions).
2. Confirm the center editor switches in place to the inline diff header (**我的代码 → 参考解答**) while the right pane remains visible and usable. If multiple files are part of the chapter solution, verify the custom file `Select` switcher (**要对比的文件**) selects `task-api/main.go` (or lets you switch between affected files). Wait for Monaco Diff to render and enable **合并到当前文件**. Capture `09-inline-diff-reference.png` showing the run marker on the left side and verify the marker is still unchanged on disk.
3. Click **合并到当前文件** (`inline-diff-merge`). Confirm the inline diff exits back to the editor (or advances to remaining solution files, after which you can click **返回编辑** / press `Esc`). Compare the Workspace file byte-for-byte with `builtin-courses/go-goframe-practice/solutions/ex-1/task-api/main.go` and record PASS in `file-assertions.log`.
4. With `task-api/main.go` open, click **对比初始模板** (`editor-compare-starter`) in the editor header. Confirm the inline diff header shows **我的代码 → 初始模板** and the right pane stays uncovered. Capture `10-inline-diff-starter.png`.
5. Click **恢复到当前文件** (`inline-diff-merge`), then compare `task-api/main.go` byte-for-byte with `builtin-courses/go-goframe-practice/starter/task-api/main.go`. Record both disk comparisons in `file-assertions.log`.
6. Optionally re-open **对比参考** and click **返回编辑** (`inline-diff-back`) or press `Esc` to confirm exiting inline Diff restores focus to the code editor without modifying disk.

## Gotchas

- Inline Diff applies stale-file protection: if the file changes on disk while Diff is open, click **重新加载对比** before merging.
- Pressing `Esc` exits inline Diff without collapsing Focus Mode.

[Workspace Inline Diff](../../../../src/workspace/WorkspaceComparison.tsx) · [Workspace Editor](../../../../src/workspace/WorkspaceEditor.tsx)
