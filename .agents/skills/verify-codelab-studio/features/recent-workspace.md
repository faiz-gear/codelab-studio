# Resume the same Workspace after restarting

Camp Home remembers the bound Workspace and its `lastChapterId` across a full desktop app restart.

## Sub-features

- Locate the previous Workspace on Camp Home (hero card **继续练习**, sidebar **最近打开**, and **工作区** view with full disk path).
- Reopen the bound Workspace directly without re-picking the folder.
- Automatically land on the saved `lastChapterId` resume chapter (`ex-1`) and verify the persisted source edit.

## How to get to it (user POV)

After restarting with the same `CODELAB_DATA_DIR`, inspect **Camp Home**:
- The hero card primary CTA now reads **继续练习** (**Continue**) for **Go 与 GoFrame 开发实践**.
- The left sidebar **最近打开** (**Recent**) lists the Workspace.
- The **工作区** (**Workspaces**) view lists the full temporary Workspace path, completion count, and relative timestamp.

## Driving it with the desktop window

1. Start the second app process with the same data directory after saving the edit and selecting `ex-1` in the [Workspace journey](workspace-save.md). Capture `07-camp-resume.png` showing the hero card (**继续练习**) and sidebar **最近打开**.
2. Open the **工作区** (**Workspaces**) sidebar view and confirm the row lists the exact original temporary Workspace path (`$VERIFY_WORKSPACE`). Capture `07b-workspaces-view.png`.
3. Click that Workspace row (or return to **学习概览** and click **继续练习**). Confirm the Workshop opens directly bound to `$VERIFY_WORKSPACE` (no gate card) AND automatically resumes to Exercise 1 (**练习 1：让一个请求完成往返**, `ex-1`) in the left rail and top bar chapter indicator.
4. Switch the left rail to **文件** (**Files**) → **task-api** → **main.go** (or click the **打开 task-api/main.go** entry-file link in the right-pane instructions).
5. Confirm Monaco shows the exact `VERIFY_LINE` on line 1 and the bottom status bar shows `task-api/main.go`. Capture `08-reopened.png` before making any further edits.

## Gotchas

- Match the full Workspace path in the **工作区** view when multiple Workspaces exist for the same course.
- `resolveResumeChapterId` resumes to `lastChapterId` if that chapter is not yet completed, or jumps to the next incomplete exercise once `lastChapterId` is completed.

[Resume Chapter Resolver](../../../../src/workspace/resumeChapter.ts) · [Camp Workspaces View](../../../../src/components/camp/CampWorkspacesView.tsx)
