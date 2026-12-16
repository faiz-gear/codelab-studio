# Save Starter source and reopen it after restart

Bind an empty Workspace from the Workshop gate card, switch to Exercise 1 (`ex-1`) to persist `lastChapterId`, edit the built-in Starter in Monaco, and verify both the saved text on disk and the resume chapter after restarting CodeLab Studio.

## Sub-features

- Materialize the Starter in a folder selected through the native picker from the center **选择工作区** gate card.
- Persist `lastChapterId` when switching chapters in the bound Workspace.
- Switch the left rail to **文件** (**Files**), open and save `task-api/main.go` in Monaco.
- Reopen the same Workspace after a full app exit and confirm both the resume chapter and saved marker.

## How to get to it (user POV)

Open the [built-in course](builtin-course.md) from Camp Home, click **选择工作区** in the center gate card, select Exercise 1 in the left rail **章节** view, then switch the left rail to **文件** and open `task-api/main.go`. After restarting, reopen the Workspace from Camp Home (**继续练习**, sidebar **最近打开**, or **工作区** view).

## Driving it with the desktop window

1. Complete [Launch and Doctor](../SKILL.md) and the [built-in course steps](builtin-course.md). Keep the launch terminal open. Use a second shell in the repo root for readback commands, with `VERIFY_TMP` and `VERIFY_EVIDENCE` set to the values printed by setup. Run the following and copy the printed folder path for the picker.

   ```sh
   VERIFY_WORKSPACE=$(cd "$VERIFY_TMP/workspace" && pwd -P)
   VERIFY_FILE="$VERIFY_WORKSPACE/task-api/main.go"
   VERIFY_LINE="package main // codelab-verify-${VERIFY_TMP##*.}"
   test -z "$(ls -A "$VERIFY_WORKSPACE")" &&
   printf 'folder=%s\nexpected=%s\n' "$VERIFY_WORKSPACE" "$VERIFY_LINE"
   ```

2. Click **选择工作区** (**Choose Workspace**) in the center gate card. On macOS, press `⌘⇧G`, paste the absolute path, wait for the matching folder suggestion, then press Return. Capture `03-picker.png` when the picker shows the temporary folder. Activate **Open** or press Return again to confirm the folder. Confirm the center editor replaces the gate card and the utility strip displays the bound Workspace path.
3. In the left rail (**章节** view), click Exercise 1 (**练习 1：让一个请求完成往返**, `ex-1`) so `lastChapterId` records `"ex-1"` in `$VERIFY_TMP/data/recents.json`.
4. Switch the left rail segmented toggle from **章节** to **文件** (**Files**), expand **task-api**, and click **main.go**. Confirm the editor bottom status path reads `task-api/main.go` and Monaco line 1 reads `package main`. Capture `04-starter.png`. Require a PASS on the disk baseline before typing.

   ```sh
   if cmp -s builtin-courses/go-goframe-practice/starter/task-api/main.go "$VERIFY_FILE"; then
     printf 'PASS Starter matches checkout before edit\n'
   else
     printf 'FAIL Starter missing or different before edit\n'
     false
   fi > "$VERIFY_EVIDENCE/file-assertions.log" 2>&1 &&
   cat "$VERIFY_EVIDENCE/file-assertions.log"
   ```

5. Focus Monaco's editable text area. Move the caret to the end of line 1 (`⌘↑`, then `⌘→` on macOS), then type the suffix of `VERIFY_LINE`, including the space before `//`. Confirm the editor tab shows the unsaved dot and status shows **有未保存的修改** (**Unsaved changes**). Capture `05-edited.png`. Click **保存** (**Save**) or press `⌘S` / `Ctrl+S`, wait for **所有修改已保存** (**All changes saved**), then capture `06-saved.png`. Run the disk assertion from the second shell and require a PASS.

   ```sh
   verify_saved_file() {
     if grep -nxF -- "$VERIFY_LINE" "$VERIFY_FILE"; then
       printf 'PASS %s %s\n' "$1" "$VERIFY_FILE"
     else
       printf 'FAIL %s expected line %s in %s\n' "$1" "$VERIFY_LINE" "$VERIFY_FILE"
       return 1
     fi
   }
   verify_saved_file after-save >> "$VERIFY_EVIDENCE/file-assertions.log" 2>&1 &&
   cat "$VERIFY_EVIDENCE/file-assertions.log"
   ```

6. Verify `$VERIFY_TMP/data/recents.json` records the bound `workspacePath` and `"lastChapterId": "ex-1"`.
7. Quit the app and confirm the first app and listener have exited using [Cleanup](../SKILL.md#cleanup). Keep both scratch directories at this point. In the launch shell, run `launch_verify 2`, or repeat the launch command with the same `CODELAB_DATA_DIR` and `launch-2.log`. Run Doctor again and record the new PID. Follow [Resume a Workspace](recent-workspace.md) to reopen the Workspace and inspect the resume chapter and saved file. Assert the file on disk again.

   ```sh
   verify_saved_file after-restart >> "$VERIFY_EVIDENCE/file-assertions.log" 2>&1 &&
   cat "$VERIFY_EVIDENCE/file-assertions.log"
   ```

8. Require both disk assertions, the `ex-1` resume chapter, and the marker visibly present in Monaco after restart. Record the result in `run.txt`. If an assertion fails, read `file-assertions.log` directly. For the full pass, leave the app and marker open and continue with [Workshop Layout](workshop-layout.md) and [Reference Solution inline diff](reference-solution.md). For a save-only pass, complete [Cleanup](../SKILL.md#cleanup) and verify the evidence survives.

## Gotchas

- The Starter has two `main.go` files (`task-api/main.go` and `task-api-gf/main.go`). Expand `task-api` in left-rail **文件** and verify the path in Monaco's bottom status bar.
- Start from an empty directory so the app materializes the Starter. The shell checks read the source independently of the editor. Type the marker in Monaco so the app is the only writer during the check.
- Check that the first PID exited and the second launch used the exact same `CODELAB_DATA_DIR`.

[App Workspace Binding](../../../../src/App.tsx) · [Workshop Left Rail](../../../../src/components/workshop/WorkshopLeftRail.tsx) · [Workspace Editor](../../../../src/workspace/WorkspaceEditor.tsx)
