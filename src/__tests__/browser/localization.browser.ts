import { expect, test } from "@playwright/test";

const CJK_REGEX = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/;
const BANNED_ZH_MIXED =
  /\b(?:Workspace|Course Pack|Managed Runtime|Permission Policy|Context Snapshot|Self-Check|Reference Solution|Command Block|Test Suite|Trust State|Trial Workspace|Light|Dark|Neutral|Violet|Rose|daemon|oneshot|Custom)\b|[（(](?:settings|recents|trust)[)）]/;

test("renders zero CJK in en-US chrome and zero banned mixed-English labels in zh-CN across Welcome Home, Appearance, Settings, Workbench, and Tutor", async ({
  context,
  page,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/src/__tests__/browser/workspace.html");

  // 1. Welcome Home in en-US must contain zero CJK anywhere
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Start today's local practice.");
  const enWelcomeText = await page.locator("body").innerText();
  expect(enWelcomeText).not.toMatch(CJK_REGEX);

  // 2. Open Appearance Drawer -> only allowed CJK in en-US is the "简体中文" locale autonym
  await page.getByRole("button", { name: "Appearance" }).click();
  const appearanceDialog = page.getByRole("dialog", { name: "Appearance customization" });
  await expect(appearanceDialog).toBeVisible();
  const enAppearanceWithoutAutonym = (await appearanceDialog.innerText()).replaceAll("简体中文", "");
  expect(enAppearanceWithoutAutonym).not.toMatch(CJK_REGEX);

  // Copy theme config in en-US uses localized theme & accent labels
  await appearanceDialog.getByRole("button", { name: "Copy theme config" }).click();
  await expect(page.getByText("Copied theme config (Light · Neutral)")).toBeVisible();

  // 3. Switch to zh-CN via Appearance Drawer and inspect Welcome Home + Appearance copy
  await appearanceDialog.getByRole("button", { name: "简体中文" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("开始今天的本地实战。");

  const zhAppearanceDialog = page.getByRole("dialog", { name: "外观定制" });
  const zhAppearanceText = await zhAppearanceDialog.innerText();
  expect(zhAppearanceText).not.toMatch(BANNED_ZH_MIXED);
  await zhAppearanceDialog.getByRole("button", { name: "复制主题配置" }).click();
  await expect(page.getByText("已复制主题配置（浅色 · 中性灰）")).toBeVisible();
  await page.keyboard.press("Escape");

  const zhWelcomeChrome = `${await page.locator("header").innerText()}\n${await page.locator("main").innerText()}`;
  expect(zhWelcomeChrome).not.toMatch(BANNED_ZH_MIXED);

  // 4. Open built-in Go course & bind workspace in zh-CN, check TopBar, Settings tabs, and AI Tutor drawer
  await page.getByRole("button", { name: "开始内置 Go / GoFrame 实战" }).click();
  await page.getByRole("button", { name: "选择工作区" }).click();
  await expect(page.getByRole("button", { name: "文件", exact: true })).toBeVisible();

  // Check Settings across all 4 tabs in zh-CN
  await page.getByRole("button", { name: "设置" }).click();
  const settingsDialog = page.getByRole("dialog", { name: "设置" });
  await expect(settingsDialog).toBeVisible();

  for (const tabName of ["ACP 助教", "四语言运行时", "编辑器与桌面", "隐私与本地数据"]) {
    await settingsDialog.getByRole("tab", { name: tabName }).click();
    const tabText = await settingsDialog.innerText();
    expect(tabText, `Settings tab ${tabName}`).not.toMatch(BANNED_ZH_MIXED);
  }

  // Select Custom ACP preset in zh-CN and verify localized badge in Settings and TutorDrawer
  await settingsDialog.getByRole("tab", { name: "ACP 助教" }).click();
  await settingsDialog.getByRole("combobox", { name: "本机 ACP Agent 预设" }).click();
  await settingsDialog.getByRole("option", { name: "自定义 ACP 启动命令" }).click();
  await expect(settingsDialog.getByText("自定义", { exact: true })).toBeVisible();
  await expect(settingsDialog.getByText("Custom", { exact: true })).toHaveCount(0);
  await settingsDialog.getByLabel("启动命令").fill("my-acp --stdio");
  await settingsDialog.getByRole("button", { name: "保存配置" }).click();

  await settingsDialog.getByRole("button", { name: "返回工作区" }).click();
  await expect(settingsDialog).toHaveCount(0);

  // Open AI Tutor Drawer and verify custom badge + zh-CN Context Snapshot preview
  await page.getByRole("button", { name: "AI 助教" }).click();
  const tutorDrawer = page.getByTestId("tutor-drawer");
  await expect(tutorDrawer).toBeVisible();
  await expect(tutorDrawer.getByText("ACP · 自定义")).toBeVisible();
  expect(await tutorDrawer.innerText()).not.toMatch(BANNED_ZH_MIXED);

  const chapterChip = tutorDrawer.getByTestId("context-chip-chapter");
  await chapterChip.getByRole("button", { name: /预览/ }).click();
  await expect(tutorDrawer.getByTestId("context-chip-preview")).toContainText("当前章节");
  await expect(tutorDrawer.getByTestId("context-chip-preview")).not.toContainText("Current Chapter");

  // 5. Switch back to en-US via Settings -> Editor & Desktop and verify chrome + active Course Pack switch live
  await page.getByRole("button", { name: "设置" }).click();
  await settingsDialog.getByRole("tab", { name: "编辑器与桌面" }).click();
  await settingsDialog.getByRole("button", { name: "English" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en-US");
  const enSettingsDialog = page.getByRole("dialog", { name: "Settings" });
  const enSettingsWithoutAutonym = (await enSettingsDialog.innerText()).replaceAll("简体中文", "");
  expect(enSettingsWithoutAutonym).not.toMatch(CJK_REGEX);

  await enSettingsDialog.getByRole("button", { name: "Return to Workspace" }).click();
  await expect(enSettingsDialog).toHaveCount(0);

  // Active Go course & Tutor Context Snapshot updated live to en-US with zero CJK
  await expect(page.getByTestId("manual-pane")).toContainText("Exercise 0: Write Down the System Rules");
  await expect(page.getByTestId("tutor-drawer").getByTestId("context-chip-chapter")).toContainText(
    "Exercise 0: Write Down the System Rules"
  );
  const enWorkbenchText = `${await page.locator("header.topbar").innerText()}\n${await page.getByTestId("manual-pane").innerText()}\n${await page.getByTestId("tutor-drawer").innerText()}`;
  expect(enWorkbenchText).not.toMatch(CJK_REGEX);

  expect(errors).toEqual([]);
});

test("switches built-in TypeScript guided Course Pack content live between en-US and zh-CN while preserving active chapter and workspace", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/src/__tests__/browser/workspace.html");

  // Open TypeScript Data Pipeline Lab in en-US and bind workspace
  await page
    .getByTestId("course-grid")
    .getByRole("button", { name: /TypeScript Data Pipeline Lab/ })
    .click();
  await page.getByRole("button", { name: "Choose Workspace" }).click();
  await expect(page.getByTestId("guided-exercise-header")).toBeVisible();

  // Navigate to Exercise 8 and open Explain changes index in en-US -> zero CJK in header & index
  await page
    .getByTestId("guided-exercise-header")
    .getByRole("button", { name: "Chapter outline" })
    .click();
  const drawer = page.getByTestId("chapter-outline-drawer");
  await expect(drawer).toBeVisible();
  expect(await drawer.innerText()).not.toMatch(CJK_REGEX);
  await drawer
    .getByRole("button", { name: /Exercise 8: Assemble the End-to-End Async Data Pipeline/ })
    .click();
  await expect(page.getByTestId("manual-pane")).toContainText(
    "Exercise 8: Assemble the End-to-End Async Data Pipeline"
  );
  expect(await page.getByTestId("manual-pane").innerText()).not.toMatch(CJK_REGEX);

  await page.getByTestId("explain-changes-toggle").click();
  const index = page.getByTestId("explain-changes-index");
  await expect(index).toBeVisible();
  expect(await index.innerText()).not.toMatch(CJK_REGEX);

  // Switch live to zh-CN via Appearance Drawer -> stays on ex-8 and localizes manual + Explain changes
  await page.getByRole("button", { name: "Appearance" }).click();
  const appearance = page.getByRole("dialog", { name: "Appearance customization" });
  await appearance.getByRole("button", { name: "简体中文" }).click();
  await page.keyboard.press("Escape");

  await expect(page.getByTestId("manual-pane")).toContainText(
    "练习 8：组装端到端异步数据流水线"
  );
  await expect(page.getByTestId("explain-changes-index")).toContainText(
    "按固定顺序串联清洗、去重、并发补全与聚合"
  );

  // Switch back to en-US -> stays on ex-8 with zero CJK
  await page.getByRole("button", { name: "外观" }).click();
  const zhAppearance = page.getByRole("dialog", { name: "外观定制" });
  await zhAppearance.getByRole("button", { name: "English" }).click();
  await page.keyboard.press("Escape");

  await expect(page.getByTestId("manual-pane")).toContainText(
    "Exercise 8: Assemble the End-to-End Async Data Pipeline"
  );
  expect(await page.getByTestId("manual-pane").innerText()).not.toMatch(CJK_REGEX);
  expect(await page.getByTestId("explain-changes-index").innerText()).not.toMatch(CJK_REGEX);

  expect(errors).toEqual([]);
});
