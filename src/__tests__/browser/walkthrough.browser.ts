import { expect, test } from "@playwright/test";

test("walkthrough stays simulated, works with reduced motion, and replays from Course and Settings", async ({ page }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.setViewportSize({ width: 1024, height: 720 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/src/__tests__/browser/workspace.html?walkthrough");

  const dialog = page.getByRole("dialog", { name: "A quick tour" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("Demo Workspace")).toBeVisible();
  await expect(dialog.getByText('fmt.Println("Hello")')).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Next" })).toBeInViewport();
  await expect(dialog.getByText("This line prints the greeting in the terminal. Select it, then see how changing the text affects the output.")).toBeVisible();

  await page.evaluate(() => window.workspaceSmoke.setLocale("zh-CN"));
  const localizedDialog = page.getByRole("dialog", { name: "快速导览" });
  await expect(localizedDialog.getByRole("heading", { name: "看看一次编辑如何改变输出" })).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(localizedDialog.getByText('fmt.Println("Hello, CodeLab!")')).toBeVisible();
  await expect(localizedDialog.getByText("已修改行")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("r");
  await expect(localizedDialog.getByText("Hello, CodeLab!", { exact: true })).toBeVisible();
  await expect(localizedDialog.getByText("进程以状态码 0 退出")).toBeVisible();
  await expect(localizedDialog.getByRole("button", { name: "完成导览" })).toBeInViewport();
  expect(await page.evaluate(() => window.workspaceSmoke.terminalInput())).toBe("");
  expect(await page.evaluate(() => window.workspaceSmoke.readMainFile())).toBe("package main\n");

  await localizedDialog.getByRole("button", { name: "完成导览" }).click();
  await expect(localizedDialog).toHaveCount(0);
  await page.getByRole("button", { name: "切换或导入 Course" }).click();
  await page.getByRole("menuitem", { name: "重播编辑器导览" }).click();
  await expect(page.getByRole("dialog", { name: "快速导览" })).toBeVisible();
  await page.getByRole("button", { name: "跳过导览" }).click();

  await page.getByRole("button", { name: "设置" }).click();
  const settings = page.getByRole("dialog", { name: "设置" });
  await settings.getByRole("tab", { name: "编辑器与桌面" }).click();
  await settings.getByRole("button", { name: "重播编辑器导览" }).click();
  const replayed = page.getByRole("dialog", { name: "快速导览" });
  await expect(replayed).toBeVisible();
  await expect(replayed.getByText('fmt.Println("Hello")')).toBeVisible();
  await replayed.getByRole("button", { name: "跳过导览" }).click();
  expect(await page.evaluate(() => window.workspaceSmoke.readMainFile())).toBe("package main\n");
  expect(pageErrors).toEqual([]);
});
