# Run and stop course commands (Bottom Terminal & Managed Daemon)

## Managed Daemon & auto-switch to Terminal

Use a bound scratch Workspace in the built-in Go / GoFrame course with Go ready in Preflight. Check that port 8080 is free before starting the exercise service.

1. In Exercise 1, confirm the bottom pane starts on the **验收结果** tab. Under **启动 / 测试** in the right-pane **练习说明**, find the `go run .` block with working directory `task-api` and click its **运行命令** button (Exercise 1 also has a root-directory command with the same button label).
2. Confirm the bottom pane **automatically switches to the `终端` tab**, selects the **常驻服务** (`Managed Daemon`) terminal tab, and prints the server listening message. Capture `11-daemon-terminal.png`.
3. Click back to the **验收结果** tab in the bottom pane and confirm the **终端** tab retains the running green indicator dot (`terminal-tab-daemon-running`, **常驻服务运行中**).
4. Make a trivial edit and save (`⌘S`) in `task-api/main.go` while the daemon is still running. Confirm the **终端** tab shows the stale indicator (**源码已改**, `terminal-tab-daemon-stale`) and switching to **终端** displays the stale-source notice with **重启**. Undo the trivial edit and save again.
5. Check from the shell that `curl -fsS http://127.0.0.1:8080/healthz` returns `{"status":"ok"}`. Click **停止（中断）** in the terminal toolbar and confirm the port 8080 listener is gone and the running indicator clears. Record both checks.

## Command confirmation (guarded high-risk command)

1. After returning to the disposable [Go draft](authored-trial.md), replace `go run main.go` in the first command block with `sh -c 'printf desktop-guard-ok'`. Click **试跑** to create a fresh Trial Workspace, then click **运行命令**. Capture **确认高危命令** with the exact command and Trial Workspace path.
2. Click **取消** and confirm no terminal tab starts. Run the same block again and click **仍要运行**. Confirm the bottom pane auto-switches to **终端**, prints `desktop-guard-ok`, and exits with code 0. Capture the terminal output, then click **返回草稿** to close the Trial Workspace.

[Workshop Bottom Pane](../../../../src/components/workshop/WorkshopBottomPane.tsx) · [Terminal Panel](../../../../src/execution/TerminalPanel.tsx) · [Execution Dialogs](../../../../src/execution/ExecutionDialogs.tsx)
