import { expect, test } from "@playwright/test";

function formatLocalDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

test("Camp Home renders procedural Canvas landscape, independent homeTheme toggle, real heatmap lifecycle, custom filters, and zero overflow at 1440x900 and 1024x720", async ({
  page,
}) => {
  const errors: string[] = [];
  const externalRequests: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    const isLocal =
      url.hostname === "127.0.0.1" ||
      url.hostname === "localhost" ||
      url.protocol === "data:" ||
      url.protocol === "blob:";
    if (!isLocal) {
      externalRequests.push(route.request().url());
      await route.abort();
      return;
    }
    await route.continue();
  });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/src/__tests__/browser/workspace.html");

  // 1. Default Camp Home surface in light mode, zero Home TopBar, zero native <select>
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Overview");
  await expect(page.locator("header.topbar")).toHaveCount(0);
  await expect(page.locator("select")).toHaveCount(0);
  await expect(page.locator("html")).toHaveAttribute("data-surface", "camp");
  await expect(page.locator("html")).toHaveAttribute("data-surface-theme", "light");
  await expect(page.locator("html")).toHaveAttribute("data-home-theme", "light");
  await expect(page.locator("html")).toHaveAttribute("data-workbench-theme", "dark");

  // 2. Procedural Canvas 2D Landscape actually paints pixels (zero external images)
  const dayCanvasMetrics = await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>("canvas.lab-valley");
    if (!canvas) return null;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    const sample = ctx.getImageData(0, 0, Math.min(40, canvas.width), Math.min(40, canvas.height)).data;
    const nonZeroAlpha = sample.some((value, idx) => idx % 4 === 3 && value > 0);
    return {
      width: canvas.width,
      height: canvas.height,
      nonZeroAlpha,
      r: sample[0],
      g: sample[1],
      b: sample[2],
    };
  });
  expect(dayCanvasMetrics).not.toBeNull();
  expect(dayCanvasMetrics!.width).toBeGreaterThan(100);
  expect(dayCanvasMetrics!.height).toBeGreaterThan(100);
  expect(dayCanvasMetrics!.nonZeroAlpha).toBe(true);

  // 3. One-click homeTheme toggle switches ONLY homeTheme to dark and repaints night canvas
  await page.getByRole("button", { name: "Switch home to dark theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-home-theme", "dark");
  await expect(page.locator("html")).toHaveAttribute("data-surface-theme", "dark");
  await expect(page.locator("html")).toHaveAttribute("data-workbench-theme", "dark");
  await expect(page.locator("canvas.lab-valley")).toHaveAttribute("data-theme-mode", "dark");

  const nightCanvasMetrics = await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>("canvas.lab-valley");
    if (!canvas) return null;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    const sample = ctx.getImageData(0, 0, 4, 4).data;
    return { r: sample[0], g: sample[1], b: sample[2] };
  });
  expect(nightCanvasMetrics).not.toBeNull();
  // Night sky is significantly darker than warm day sky
  expect(nightCanvasMetrics!.r).toBeLessThan(dayCanvasMetrics!.r);

  // Switch back to light homeTheme
  await page.getByRole("button", { name: "Switch home to light theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-home-theme", "light");

  // 4. Real empty activity state -> live heatmap update -> privacy clear reset
  const activityCard = page.getByTestId("camp-activity-card");
  await expect(activityCard.getByTestId("activity-streak-count")).toHaveText("0");
  await expect(activityCard.getByTestId("activity-total-count")).toHaveText("0");
  await expect(activityCard.getByTestId("activity-empty-state")).toBeVisible();

  const todayKey = formatLocalDate(new Date());
  await page.evaluate(
    (date) =>
      window.workspaceSmoke.setActivity({
        days: [{ date, completedCount: 4 }],
        currentStreakDays: 3,
        totalCompleted: 4,
      }),
    todayKey
  );

  await expect(activityCard.getByTestId("activity-streak-count")).toHaveText("3");
  await expect(activityCard.getByTestId("activity-total-count")).toHaveText("4");
  const todayCell = activityCard.locator(`[data-date="${todayKey}"]`);
  await expect(todayCell).toHaveAttribute("data-heat", "4");
  await todayCell.hover();
  await expect(activityCard.getByTestId("activity-detail")).toContainText("4 completed");

  // Clear learning activity in Privacy Settings -> immediately resets to real empty state
  await page.getByRole("button", { name: "Settings" }).click();
  const settingsDialog = page.getByRole("dialog", { name: "Settings" });
  await settingsDialog.getByRole("tab", { name: "Privacy & Local Data" }).click();
  await settingsDialog.getByRole("button", { name: "Clear learning activity" }).click();
  await page.keyboard.press("Escape");
  await expect(activityCard.getByTestId("activity-empty-state")).toBeVisible();
  await expect(activityCard.getByTestId("activity-total-count")).toHaveText("0");

  // 5. Catalog custom Select filters (zero native <select>) + responsive checks at 1440x900 & 1024x720 in en-US & zh-CN
  await page.getByRole("button", { name: "Catalog" }).click();
  await expect(page.locator("select")).toHaveCount(0);
  await page.getByRole("combobox", { name: "Filter by language" }).click();
  await page.getByRole("option", { name: "Python" }).click();
  await expect(page.getByTestId("course-grid").getByRole("button")).toHaveCount(1);

  await page.getByRole("button", { name: "Overview", exact: true }).click();
  for (const locale of ["en-US", "zh-CN"] as const) {
    await page.evaluate((loc) => window.workspaceSmoke.setLocale(loc), locale);
    for (const vp of [
      { name: "1440x900", width: 1440, height: 900 },
      { name: "1024x720", width: 1024, height: 720 },
    ]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        nativeSelects: document.querySelectorAll("select").length,
      }));
      expect(overflow.scrollWidth, `${locale} ${vp.name} overflow`).toBeLessThanOrEqual(
        overflow.innerWidth
      );
      expect(overflow.nativeSelects, `${locale} ${vp.name} selects`).toBe(0);
    }
  }

  expect(externalRequests).toEqual([]);
  expect(errors).toEqual([]);
});

test("Global ⌘/Ctrl + K Quick Find works across Camp Home and Workbench with keyboard navigation and focus restoration", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/src/__tests__/browser/workspace.html");

  // 1. Open Quick Find on Camp Home via button, close via Escape restoring focus
  const searchBtn = page.getByRole("button", { name: /Quick Find/ });
  await searchBtn.click();
  const homePalette = page.getByRole("dialog", { name: "Quick Find" });
  await expect(homePalette).toBeVisible();
  await expect(homePalette.getByRole("textbox")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(homePalette).toHaveCount(0);
  await expect(searchBtn).toBeFocused();

  // 2. Open Quick Find via Ctrl/Meta+K, search for Go course, press Enter to open
  await page.keyboard.press("ControlOrMeta+k");
  const palette2 = page.getByRole("dialog", { name: "Quick Find" });
  await palette2.getByRole("textbox").fill("GoFrame");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Choose Workspace" })).toBeVisible();
  await page.getByRole("button", { name: "Choose Workspace" }).click();

  // 3. In Workbench: Ctrl/Meta+K searches current course chapters & workspace files
  await page.keyboard.press("ControlOrMeta+k");
  const wbPalette = page.getByRole("dialog", { name: "Quick Find" });
  await wbPalette.getByRole("textbox").fill("Round-Trip");
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { level: 2, name: /Complete a Single Request Round-Trip/ })
  ).toBeVisible();

  await page.keyboard.press("ControlOrMeta+k");
  const filePalette = page.getByRole("dialog", { name: "Quick Find" });
  await filePalette.getByRole("textbox").fill("other.go");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("tab", { name: /other\.go/ })).toBeVisible();

  expect(errors).toEqual([]);
});
