# Check Settings, Independent Themes, Activity Privacy & Workspace-local Data

Use the isolated app data directory and a bound scratch Workspace with at least one completed [Exercise Check](exercise-checks.md).

## Driving it with the desktop window

1. Open **设置** from the Camp Home header icon button or the Workshop top-bar icon button (`workshop-settings-button`). Confirm **四语言运行时** starts selected. Use the arrow keys, `Home`, and `End` to move across the four tabs: **ACP 助教**, **四语言运行时**, **编辑器与桌面**, and **隐私与本地数据**. Capture the focused and selected tabs. Press `Escape` and confirm focus returns to the **设置** button.
2. Reopen **设置** and select **编辑器与桌面**. Confirm there is no separate Appearance drawer or 8-color accent preset; instead verify:
   - Independent **首页外观** (`浅色` / `深色`) and **工坊外观** (`浅色` / `深色`) radio groups;
   - **界面语言** (`简体中文` / `English`);
   - **代码字号** (`紧凑 12.5` / `标准 13.5` / `大字 15`) with live **代码预览**;
   - **默认外部 IDE** custom `Select`.
   Change **代码字号**, **首页外观** / **工坊外观**, or **界面语言**. Capture the updated UI, verify `$VERIFY_TMP/data/settings.json` persists `homeTheme`, `workbenchTheme`, `codeFontSize`, `locale`, and `preferredIde`, and confirm changes survive reopening Settings. Restore original preferences before continuing.
3. Select **隐私与本地数据**:
   - Check **全局学习活动记录** badge (`累计完成 N 题 · 连续 M 天`). After verifying the populated Camp Home heatmap, click **清空学习记录**, confirm the badge resets to `累计完成 0 题 · 连续 0 天`, and verify Camp Home's **学习记录** returns to **暂无完成记录**.
   - Click **刷新统计** under **本地交互指标汇总** and capture the counters. Compare **点击运行验收** (`verify_chapter_clicked`) or **展开文件树** (`file_tree_open`) with `.codelab/metrics.json` in the active Workspace. Record counts and event names in `run.txt`.
4. Record a checksum for the Exercise entry file. Click **重置当前练习进度**, click **取消** once, and confirm the **已完成** badge is still present. Repeat and click **确认重置进度**. Confirm the completion badge clears while the entry-file checksum is unchanged. Use the [Git recipe](git-course-pack.md) to exercise **已信任的外部课程** revocation from this tab.
5. After a live [Tutor exchange](acp-tutor.md), click **一键清空对话历史** in that Workspace. Close Settings, switch to the right-pane **AI 助教** tab, and confirm the previous prompt and reply are gone.

[Settings dialog](../../../../src/components/RuntimeSettingsDialog.tsx) · [Editor settings](../../../../src/components/EditorSettingsPanel.tsx) · [Privacy settings](../../../../src/components/PrivacySettingsPanel.tsx)
