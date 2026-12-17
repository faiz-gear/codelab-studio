import { expect, test } from "@playwright/test";

test("Monaco preserves a draft after a disk change and renders a side-by-side diff", async ({ page }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.goto("/src/__tests__/browser/workspace.html");
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await page.getByRole("button", { name: "Choose Workspace" }).click();
  await page.getByRole("button", { name: "Files", exact: true }).click();
  const tree = page.getByRole("navigation", { name: "Files" });
  await tree.getByRole("button", { name: "main.go", exact: true }).click();

  const firstLine = page.locator(".workspace-text-editor .monaco-editor .view-line").first();
  await expect(firstLine).toHaveText("package main");
  await firstLine.click();
  await page.keyboard.press("End");
  await page.keyboard.type(" // learner draft");
  await expect(page.getByRole("img", { name: "Unsaved changes" })).toBeVisible();

  const externalText = "package main\n// external edit\n";
  await page.evaluate((text) => window.workspaceSmoke.replaceMainFile(text), externalText);
  const conflict = page.getByRole("region", { name: "Changed on disk" });
  await expect(conflict).toBeVisible();
  await expect(firstLine).toHaveText("package main // learner draft");
  await conflict.getByRole("button", { name: "Keep draft" }).click();
  await expect(conflict).toBeHidden();
  expect(await page.evaluate(() => window.workspaceSmoke.readMainFile())).toBe(externalText);

  await firstLine.click();
  await page.keyboard.press("ControlOrMeta+s");
  await expect
    .poll(() => page.evaluate(() => window.workspaceSmoke.readMainFile()))
    .toBe("package main // learner draft\n");
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Compare files" }).click();
  await tree.getByRole("button", { name: "other.go", exact: true }).click();
  const comparison = page.getByRole("region", { name: "main.go and other.go" });
  const diff = comparison.locator(".monaco-diff-editor.side-by-side");
  await expect(diff.getByText("package main // learner draft", { exact: true })).toBeVisible();
  await expect(diff.getByText("package second", { exact: true })).toBeVisible();
  await expect(diff.locator(".line-insert").first()).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test("renders Reference Solution & Starter inline multi-file Monaco Diff in-place without obscuring right Instructions/Tutor at 1440x900 and 1024x720", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/src/__tests__/browser/workspace.html");
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await page.getByRole("button", { name: "Choose Workspace" }).click();
  await page.getByRole("button", { name: "Files", exact: true }).click();
  await page.getByRole("navigation", { name: "Files" }).getByRole("button", { name: "main.go", exact: true }).click();

  // Open in-place Reference Solution diff from editor top bar
  await page.getByTestId("editor-compare-reference").click();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect(page.locator("select")).toHaveCount(0);
  await expect(page.getByTestId("manual-pane")).toBeVisible();

  const inlineDiff = page.getByTestId("inline-diff-view");
  await expect(inlineDiff).toBeVisible();
  const header = inlineDiff.getByTestId("inline-diff-header");
  await expect(header).toContainText("My code");
  await expect(header).toContainText("Reference Solution");

  const diff = inlineDiff.locator(".monaco-diff-editor.side-by-side");
  await expect(diff.getByText("package main", { exact: true }).first()).toBeVisible();
  await expect(diff.getByText("// reference implementation", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => window.workspaceSmoke.readMainFile())).toBe("package main\n");

  // Verify layout & zero horizontal overflow at 1024x720 in both Workshop Dark and Workshop Light
  await page.setViewportSize({ width: 1024, height: 720 });
  for (const toggleTheme of [false, true]) {
    if (toggleTheme) {
      await page.getByTestId("workshop-theme-toggle").click();
      await expect(page.locator("html")).toHaveAttribute("data-surface-theme", "light");
    }
    const metrics = await page.evaluate(() => {
      const doc = document.documentElement;
      const rightPane = document.querySelector<HTMLElement>('[data-testid="manual-pane"]')?.getBoundingClientRect();
      const diffRect = document.querySelector<HTMLElement>('[data-testid="inline-diff-view"]')?.getBoundingClientRect();
      const statusBar = document.querySelector<HTMLElement>('[data-testid="editor-status-bar"]')?.getBoundingClientRect();
      return {
        scrollWidth: doc.scrollWidth,
        innerWidth: window.innerWidth,
        rightVisible: Boolean(rightPane && rightPane.width >= 260),
        diffWidth: diffRect?.width ?? 0,
        statusHeight: statusBar?.height ?? 0,
      };
    });
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
    expect(metrics.rightVisible).toBe(true);
    expect(metrics.diffWidth).toBeGreaterThanOrEqual(420);
    expect(metrics.statusHeight).toBeGreaterThanOrEqual(24);
  }
  // Toggle back to dark
  await page.getByTestId("workshop-theme-toggle").click();
  await page.setViewportSize({ width: 1440, height: 900 });

  // Right pane remains interactive (can switch to AI Tutor while Diff is open)
  await page.getByRole("tab", { name: "AI Tutor" }).click();
  await expect(page.getByTestId("tutor-drawer")).toBeVisible();
  await expect(inlineDiff).toBeVisible();
  await page.getByRole("tab", { name: "Instructions" }).click();

  // Focus Mode + Escape exits inline Diff back to editor WITHOUT collapsing Focus Mode
  await page.getByTestId("workshop-focus-toggle").click();
  await expect(page.getByTestId("course-workbench")).toHaveAttribute("data-focus", "true");
  await page.keyboard.press("Escape");
  await expect(inlineDiff).toHaveCount(0);
  await expect(page.getByTestId("course-workbench")).toHaveAttribute("data-focus", "true");
  await expect(page.getByRole("textbox", { name: "Edit main.go" })).toBeFocused();
  await page.getByTestId("workshop-focus-toggle").click();

  // Re-open Reference diff and merge into current file
  await page.getByTestId("editor-compare-reference").click();
  const mergeBtn = page.getByTestId("inline-diff-merge");
  await expect(mergeBtn).toBeEnabled();
  await mergeBtn.click();
  await expect(inlineDiff).toHaveCount(0);
  await expect(
    page.locator(".workspace-text-editor .monaco-editor").getByText("// reference implementation", { exact: true })
  ).toBeVisible();
  expect(await page.evaluate(() => window.workspaceSmoke.readMainFile())).toBe(
    "package main\n// reference implementation\n"
  );

  expect(pageErrors).toEqual([]);
});

test("Monaco shows completion, hover documentation, diagnostic markers, and polished bottom status bar from CoreClient", async ({ page }) => {
  await page.goto("/src/__tests__/browser/workspace.html?language-server");
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await page.getByRole("button", { name: "Choose Workspace" }).click();
  await page.getByRole("button", { name: "Files", exact: true }).click();
  await page.getByRole("navigation", { name: "Files" }).getByRole("button", { name: "main.go", exact: true }).click();

  const statusBar = page.getByTestId("editor-status-bar");
  await expect(statusBar.getByTestId("editor-language-indicator")).toHaveText("Go");
  await expect(statusBar.getByText("main.go", { exact: true })).toBeVisible();
  await expect(statusBar.getByRole("button", { name: "Go LSP ready" })).toBeVisible();

  const editor = page.locator(".workspace-text-editor .monaco-editor");
  const line = editor.locator(".view-line").first();
  await expect(line).toHaveText("package main");
  await expect(editor.locator(".squiggly-warning")).toBeVisible();
  await line.hover({ position: { x: 8, y: 7 } });
  await expect(editor.locator(".monaco-hover").getByText("Fixture documentation")).toBeVisible();
  await expect(editor.locator(".monaco-hover").getByText("Fixture diagnostic")).toBeVisible();
  await line.click();
  await page.keyboard.press("End");
  await page.keyboard.press("Control+Space");
  await expect(editor.locator(".suggest-widget").getByText("mainFixture")).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(line).toHaveText("package mainFixture");
});
