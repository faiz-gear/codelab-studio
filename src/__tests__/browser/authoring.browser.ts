import { expect, test } from "@playwright/test";

test("DraftWorkbench aligns with Workshop shell, Monaco theme sync, Focus Mode, fallback view, and Trial roundtrip", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/src/__tests__/browser/workspace.html");

  await page.getByRole("button", { name: "New Course" }).click();
  await page.getByLabel("Course name").fill("Browser Draft Course");
  await page.getByRole("button", { name: "Browse folder" }).click();
  await page.getByRole("button", { name: "Create draft" }).click();

  await expect(page.getByTestId("draft-workbench")).toBeVisible();
  await expect(page.getByTestId("workshop-topbar")).toBeVisible();
  await expect(page.locator("select")).toHaveCount(0);

  // Workshop dark theme applies to document surface and real Monaco editor
  await expect(page.locator("html")).toHaveAttribute("data-surface", "workshop");
  await expect(page.locator("html")).toHaveAttribute("data-surface-theme", "dark");
  const monaco = page.locator(".draft-text-editor .monaco-editor").first();
  await expect(monaco).toBeVisible();
  await expect(monaco).toHaveClass(/vs-dark/);

  // Zero horizontal overflow at 1440x900
  const overflow1440 = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect(overflow1440).toBeLessThanOrEqual(0);

  // Toggle Workshop theme to light -> Monaco switches to light theme
  await page.getByTestId("workshop-theme-toggle").click();
  await expect(page.locator("html")).toHaveAttribute("data-surface-theme", "light");
  await expect(monaco).not.toHaveClass(/vs-dark/);

  // Compact desktop viewport 1024x720 has zero horizontal overflow
  await page.setViewportSize({ width: 1024, height: 720 });
  const overflow1024 = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect(overflow1024).toBeLessThanOrEqual(0);

  // Focus Mode collapses left rail and right pane
  await page.getByTestId("workshop-focus-toggle").click();
  await expect(page.getByTestId("course-workbench")).toHaveAttribute("data-focus", "true");
  await expect(page.getByTestId("workshop-left-rail")).toBeHidden();
  await expect(page.getByTestId("manual-pane")).toBeHidden();
  const centerWidthFocused = await page
    .locator(".pane-center.desk-writing")
    .evaluate((el) => el.getBoundingClientRect().width);
  expect(centerWidthFocused).toBeGreaterThan(960);

  await page.getByTestId("workshop-focus-toggle").click();
  await expect(page.getByTestId("workshop-left-rail")).toBeVisible();
  await expect(page.getByTestId("manual-pane")).toBeVisible();

  // Switch file via custom Select to codelab.json and break it -> Workshop fallback mode
  await page.getByRole("combobox", { name: "Source file" }).click();
  await page.getByRole("option", { name: "codelab.json" }).click();
  const firstLine = page.locator(".draft-text-editor .monaco-editor .view-line").first();
  await expect(firstLine).toContainText("schemaVersion");
  await firstLine.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("broken");

  const fallbackShell = page.getByTestId("draft-workbench-fallback");
  await expect(fallbackShell).toBeVisible();
  await expect(page.getByTestId("draft-preview-unavailable")).toBeVisible();
  await expect(page.getByTestId("draft-diagnostics")).toBeVisible();
  await expect(page.getByRole("button", { name: "Start trial" })).toBeDisabled();

  // Zero overflow in preview-unavailable fallback at 1024x720
  const fallbackOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect(fallbackOverflow).toBeLessThanOrEqual(0);

  // Focus Mode works in fallback mode too
  await page.getByTestId("workshop-focus-toggle").click();
  await expect(fallbackShell).toHaveAttribute("data-focus", "true");
  await expect(page.getByTestId("draft-preview-unavailable")).toBeHidden();
  await page.getByTestId("workshop-focus-toggle").click();
  await expect(page.getByTestId("draft-preview-unavailable")).toBeVisible();

  // Fix codelab.json -> live preview recovers -> Start trial -> Return to draft
  const fallbackLine = page.locator(".draft-text-editor .monaco-editor .view-line").first();
  await fallbackLine.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("{\"schemaVersion\":1,\"language\":\"Go\"}");

  await expect(page.getByTestId("course-workbench")).toBeVisible();
  const startTrialBtn = page.getByRole("button", { name: "Start trial" });
  await expect(startTrialBtn).toBeEnabled();
  await startTrialBtn.click();

  const returnBtn = page.getByRole("button", { name: "Return to draft" });
  await expect(returnBtn).toBeVisible();
  await returnBtn.click();
  await expect(page.getByTestId("draft-workbench")).toBeVisible();
  await expect(page.locator("select")).toHaveCount(0);

  expect(pageErrors).toEqual([]);
});
