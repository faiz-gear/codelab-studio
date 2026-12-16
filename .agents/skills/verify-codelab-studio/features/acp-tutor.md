# Check ACP Tutor, Right-Pane Dual Tabs & Context Snapshot

In the Three-Column Workshop, the right pane uses **strictly mutually exclusive `练习说明 / AI 助教` dual tabs** (`WorkshopRightPane`)—never a fourth side-by-side column. Switching back to **练习说明** keeps the ACP session mounted so active streaming, unread replies, or pending permission approvals are preserved and indicated by a status dot on the **AI 助教** tab.

Use a trusted scratch Workspace. Use an installed, authenticated ACP-compatible agent to check a live response. For a local protocol check, copy the `FAKE_ACP_AGENT_JS` fixture from the Core seam test to a scratch `.cjs` file and set the ACP launch command to `node /absolute/path/to/fixture.cjs`. Keep prompts and selections within the disposable course material. [ACP fixture](../../../../crates/codelab-core/tests/tutor_seam.rs)

The built-in **Claude Code** preset launches `claude-agent-acp` (`@agentclientprotocol/claude-agent-acp`) and **Codex CLI** launches `codex-acp` (`@agentclientprotocol/codex-acp`), reusing each provider's local CLI login (`claude auth login` / `codex login`). Check logins with `claude auth status` or `codex login status`. If an adapter is not installed globally, first verify the missing-adapter guidance in Settings, then install the adapter into the run's scratch directory for a live check. [Claude Agent ACP](https://github.com/agentclientprotocol/claude-agent-acp) · [Codex ACP](https://github.com/agentclientprotocol/codex-acp#authentication)

```sh
npm install --prefix "$VERIFY_TMP/adapter" --cache "$VERIFY_TMP/npm-cache" \
  --no-audit --no-fund @agentclientprotocol/claude-agent-acp@0.113.0
printf '%s\n' "$VERIFY_TMP/adapter/node_modules/.bin/claude-agent-acp"
```

Paste the printed path into **启动命令** (or add its `.bin` directory to `PATH` before launch to verify the default preset command directly). Capture the successful handshake and the completed response. The handshake checks the protocol connection (and `auth/status` when advertised by the adapter). Sending a prompt also checks the agent's session and provider authentication.

## Driving it with the desktop window

1. Open **设置** → **ACP 助教**. Select the local agent preset or enter its launch command. Click **测试 ACP 握手** and capture the returned agent name (`ACP 握手成功 · ...`) or the exact prerequisite error. Confirm the default **引导只读（推荐默认）** permission policy, save if changed, and close Settings.
2. In Go Exercise 1, confirm the right pane shows only two tabs: **练习说明** (`workshop-instructions-tab`) and **AI 助教** (`workshop-tutor-tab`), with **练习说明** active. Click **AI 助教** and confirm **练习说明** hides while the AI Tutor panel fills the right pane (no 4th column). Switch back to **练习说明**.
3. Open `task-api/main.go` and use output from the [daemon run](command-execution.md) for the terminal region. Select at least two characters in the right-pane **练习说明**, Monaco editor, and bottom **终端** in turn. Capture each floating selection pill (`selection-ask-pill`), click **提问** (or **解释概念** / **解释代码** / **诊断报错**), and confirm the right pane **automatically switches to `AI 助教`** with the quote card naming the matching source (**手册选区**, **代码选区**, **终端选区**). Switch back to **练习说明** between selections.
4. Open **课后思考题** in **练习说明** and click **问 AI · 聊聊思考题**. In the [TypeScript Starter failure](exercise-checks.md), click **问 AI** on a failed check row and **问 AI 分析验收结果** in the bottom **验收结果** panel. Confirm each switches the right pane to **AI 助教** with the matching quote card.
5. With Exercise 1 open and results recorded, switch the bottom pane to **终端**, use **新建终端**, and enter `echo 'error: address already in use (verification fixture)'`. Click **问 AI** in the recovery strip and capture the **端口冲突** quote. Preview the **活跃文件** and **终端报错** 4D context chips. Capture the file path, fixture line, and `~... / 6000 tok` budget. Remove a populated chip, confirm the token estimate drops, and click **恢复默认上下文**.
6. With a successful handshake, send a short question from the scratch course. While the reply is streaming (or once a reply/permission card arrives), switch the right pane tab back to **练习说明** and confirm:
   - The **AI 助教** tab displays a status dot (`workshop-tutor-tab-indicator`) for streaming, unread reply, or pending permission approval.
   - Switching back to **AI 助教** shows the completed streamed reply (or intact permission card) with zero lost messages.
   If handshake fails, record the unavailable agent prerequisite for this step; the tab-switching, selection, and 4D context chip steps still run before an agent starts.

[Workshop Right Pane](../../../../src/components/workshop/WorkshopRightPane.tsx) · [Tutor Drawer](../../../../src/tutor/TutorDrawer.tsx) · [Workbench Ask AI routes](../../../../src/components/CourseWorkbench.tsx) · [Context Snapshot](../../../../crates/codelab-core/src/tutor/context.rs)
