# Create and try an authored Course Pack

Use an empty scratch directory such as `$VERIFY_TMP/draft`, with an absolute path separate from the app data and learner Workspace. Have Go ready in Preflight to run the generated command.

## Driving it with the desktop window

1. From Camp Home, click **新建课程** in the left sidebar footer (or **导入课程** → **创作课程包**). In **创作课程包** (**新建草稿**), enter a **课程名称**, select **Go** in the custom **语言** `Select`, and enter `$VERIFY_TMP/draft` for **课程包目录**. Click **创建草稿**.
2. Confirm `DraftWorkbench` opens inside the new Workshop shell (`WorkshopTopBar` + dark/light workshop theme, **课程包草稿** badge, **源文件** custom `Select`, Monaco source editor, and live manual preview in the right pane). Capture `draft-workbench.png`.
3. Append a unique marker to the `Exercise 1` heading in `README.md` before `{#ex-1}`. Confirm the status pill switches to **有未保存的修改**, the live manual preview shows the marker, and `$VERIFY_TMP/draft/README.md` on disk still has the original heading. Wait for **试跑** to be enabled and click it.
4. If prompted to trust the draft directory for Trial Workspace, grant trust. Confirm the Trial Workshop opens with the **试跑工作区** (`Trial Workspace`) badge and temporary path in the editor utility strip. Independently confirm `$VERIFY_TMP/draft/README.md` on disk now contains the marker. Capture `trial-workspace.png`.
5. Click **运行命令** on the generated `go run main.go` block in the right-pane instructions. Confirm the bottom pane auto-switches to **终端** and prints `Hello` with exit code 0.
6. Click **返回草稿** in the editor utility strip. Confirm `DraftWorkbench` returns with the saved heading in `README.md` and verify the recorded temporary Trial Workspace directory has been removed from disk.

[Draft Workbench](../../../../src/authoring/DraftWorkbench.tsx) · [Import Modal](../../../../src/components/ImportCourseModal.tsx)
