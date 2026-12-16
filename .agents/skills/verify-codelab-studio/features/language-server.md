# Check Module Root language support in Monaco

Use the restored built-in Go Workspace. Go and a compatible `gopls` must be visible on the launcher's PATH (or installed as a Managed Runtime) to exercise the ready state. Record the Go LSP row in [Preflight](runtime-preflight.md).

## Driving it with the desktop window

1. In the Workshop left rail, switch to **文件** (**Files**) → **task-api** → **main.go**. Capture the Go LSP status (`Go LSP 就绪`, `Go LSP 启动中`, `Go LSP 缺失`, or `Go LSP 已降级`) in Monaco's bottom status bar alongside the language label and `task-api/main.go` path. Click the LSP status button to confirm it opens **设置** on **四语言运行时**, then close Settings.
2. With LSP ready, hover over `http.NewServeMux` and capture documentation. On macOS, focus the identifier and use `⌘K`, then `⌘I` to open hover from the keyboard. Replace `NewServeMux()` with `NewSer` and trigger completion with `⌘I` on macOS or `Ctrl+Space` on Linux and Windows. Replace it with `MissingVerifySymbol()` and capture the diagnostic. Undo the edits and confirm the status returns to **所有修改已保存**. Switch to `task-api-gf/main.go` via the left rail **文件** tree and capture hover on the local `configure` call when the second module is ready.
3. If the status instead reports **Go LSP 缺失** or **Go LSP 已降级**, capture it and the Preflight tool status. Confirm Monaco still accepts an edit and Undo. Record the exact tool or setup required to reach ready.

[Editor integration](../../../../src/workspace/monacoLanguage.ts) · [Module Root resolution](../../../../crates/codelab-core/src/lsp/mod.rs) · [Workspace Editor](../../../../src/workspace/WorkspaceEditor.tsx)
