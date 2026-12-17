# Import a Git Course Pack and work in its Workspace

Use a test Git repository with a valid `codelab.json` at its root and a Starter. The [loopback fixture](#loopback-fixture) uses a disposable copy of the built-in Go / GoFrame pack.

## Driving it with the desktop window

1. On Camp Home, click **导入课程** in the header. In **导入或创作课程包**, select **Git 仓库**, enter the fixture URL, and click **拉取 Git 课程包**. Confirm the Workshop opens with:
   - Right-pane **练习说明** readable in read-only preview mode;
   - Center untrusted gate card (`WorkshopGateCard`) showing **Git 课程包** and **只读预览** badges, the normalized source URL (without the `.git` suffix), and **信任此课程**;
   - Bottom **验收结果** and **终端** locked until trusted.
   Capture `git-untrusted-preview.png`.
2. Click **信任此课程**, verify the normalized URL in the **信任此 Git 课程包？** confirmation dialog, and grant trust. Confirm the gate card updates to **选择工作区**. Click **选择工作区** and choose the empty `$VERIFY_TMP/git-workspace` folder through the native picker. Confirm the bound path in the editor utility strip and compare `task-api/main.go` against the fixture's Starter.
3. Change the fixture's Exercise 0 title in `codelab.json`, keeping the chapter ID and matcher, and commit the change. Click **拉取上游更新** in the right-pane manual header. Capture the updated Exercise 0 title and confirm the same bound Workspace path stays active. Compare the Starter again and retain `git-http.log`.
4. In the editor utility strip (or left rail **文件** toolbar), use **新建文件** to create `verification-note.txt`, then use **重命名文件** in the editor utility strip to rename it to `verification-renamed.txt`. Confirm the new path exists on disk and the old one is gone. Capture the renamed editor tab.
5. Open **设置** → **隐私与本地数据**. Match the fixture's normalized URL in **已信任的外部课程** and click **撤销信任** (or click **撤销信任** in the editor utility strip). Close Settings and confirm the Workshop returns to the untrusted **只读预览** gate card. Capture `git-revoked-readonly.png`.

## Loopback fixture

From the checkout root, create the fixture and Workspace. Python 3 and Git must be available.

```sh
mkdir "$VERIFY_TMP/git" "$VERIFY_TMP/git-workspace" &&
cp -R builtin-courses/go-goframe-practice "$VERIFY_TMP/git/course.git" &&
git -C "$VERIFY_TMP/git/course.git" init -q &&
git -C "$VERIFY_TMP/git/course.git" add . &&
git -C "$VERIFY_TMP/git/course.git" -c user.name=Fixture \
  -c user.email=fixture@example.test commit -qm 'Initial Course Pack'
```

Run the server in a separate terminal with the same scratch and evidence paths. Read the first line of the log for the import URL. Stage and commit the updated manifest before refreshing. Stop the fixture server with Ctrl+C before removing scratch state.

```sh
.agents/skills/verify-codelab-studio/scripts/serve-git-fixture.py "$VERIFY_TMP/git" \
  > "$VERIFY_EVIDENCE/git-http.log" 2>&1
```

[Import Modal](../../../../src/components/ImportCourseModal.tsx) · [Workshop Gate Card](../../../../src/components/workshop/WorkshopGateCard.tsx) · [Workspace Editor](../../../../src/workspace/WorkspaceEditor.tsx)
