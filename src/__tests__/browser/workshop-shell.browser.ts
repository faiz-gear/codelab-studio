import { expect, test } from "@playwright/test";

test("applies independent dark Workshop theme (including Monaco), toggles ONLY workbenchTheme, guards unsaved drafts on Back to Home, and keeps Camp Home theme isolated", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/src/__tests__/browser/workspace.html");

  // Camp Home defaults to light
  await expect(page.locator("html")).toHaveAttribute("data-surface", "camp");
  await expect(page.locator("html")).toHaveAttribute("data-surface-theme", "light");

  // Enter Workshop -> automatically switches to independent dark Workshop theme (#191919 / #121214)
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.getByTestId("workshop-topbar")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-surface", "workshop");
  await expect(page.locator("html")).toHaveAttribute("data-surface-theme", "dark");
  await expect(page.locator("html")).toHaveAttribute("data-workbench-theme", "dark");
  await expect(page.locator("html")).toHaveAttribute("data-home-theme", "light");

  const darkShellBg = await page
    .getByTestId("course-workbench")
    .evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(darkShellBg).toBe("rgb(25, 25, 25)");

  // Unbound central gate card renders while Right Pane manual remains readable
  await expect(page.getByTestId("workshop-gate-card")).toBeVisible();
  await expect(page.getByTestId("manual-pane")).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: /Exercise 0/ })).toBeVisible();

  // Bind workspace and open main.go via Left Rail in-place Files toggle
  await page.getByRole("button", { name: "Choose Workspace" }).click();
  const leftRail = page.getByTestId("workshop-left-rail");
  await expect(leftRail.locator(".desk-ridge canvas.lab-valley")).toBeVisible();
  await leftRail.getByRole("button", { name: "Files", exact: true }).click();
  await expect(page.getByTestId("file-tree-splitter")).toHaveCount(0);
  await leftRail.getByRole("button", { name: "main.go", exact: true }).click();

  const firstLine = page.locator(".workspace-text-editor .monaco-editor .view-line").first();
  await expect(firstLine).toHaveText("package main");

  // Toggle ONLY Workshop theme to light -> updates background and workbenchTheme without touching homeTheme
  await page.getByTestId("workshop-theme-toggle").click();
  await expect(page.locator("html")).toHaveAttribute("data-workbench-theme", "light");
  await expect(page.locator("html")).toHaveAttribute("data-surface-theme", "light");
  await expect(page.locator("html")).toHaveAttribute("data-home-theme", "light");
  const lightShellBg = await page
    .getByTestId("course-workbench")
    .evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(lightShellBg).toBe("rgb(255, 255, 255)");

  // Toggle back to dark and create an unsaved draft in Monaco
  await page.getByTestId("workshop-theme-toggle").click();
  await expect(page.locator("html")).toHaveAttribute("data-workbench-theme", "dark");
  await firstLine.click();
  await page.keyboard.press("End");
  await page.keyboard.type(" // unsaved");
  await expect(page.getByRole("img", { name: "Unsaved changes" })).toBeVisible();

  // Back to Home triggers unsaved draft confirmation guard
  await page.getByTestId("workshop-back-home").click();
  const guardDialog = page.getByRole("dialog");
  await expect(guardDialog).toBeVisible();
  await guardDialog.getByRole("button", { name: "Discard changes" }).click();

  // Returned to Camp Home -> homeTheme remains light while workbenchTheme remains dark
  await expect(page.locator("html")).toHaveAttribute("data-surface", "camp");
  await expect(page.locator("html")).toHaveAttribute("data-surface-theme", "light");
  await expect(page.locator("html")).toHaveAttribute("data-home-theme", "light");
  await expect(page.locator("html")).toHaveAttribute("data-workbench-theme", "dark");

  expect(pageErrors).toEqual([]);
});

test("enforces 3-column layout bounds, Focus Mode (Cmd/Ctrl+B & Escape), zero overflow, and zero native <select> at 1440x900 and 1024x720 in en-US and zh-CN", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/src/__tests__/browser/workspace.html");
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await page.getByRole("button", { name: "Choose Workspace" }).click();

  // Zero native <select> elements anywhere in Workshop
  await expect(page.locator("select")).toHaveCount(0);

  for (const locale of ["en-US", "zh-CN"] as const) {
    await page.evaluate((loc) => window.workspaceSmoke.setLocale(loc), locale);

    for (const vp of [
      { name: "1440x900", width: 1440, height: 900, minCenterFloor: 560 },
      { name: "1024x720", width: 1024, height: 720, minCenterFloor: 420 },
    ]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      const metrics = await page.evaluate(() => {
        const topbar = document.querySelector<HTMLElement>('[data-testid="workshop-topbar"]')!;
        const topRect = topbar.getBoundingClientRect();
        const leftRect = document
          .querySelector<HTMLElement>('[data-testid="workshop-left-rail"]')!
          .getBoundingClientRect();
        const centerRect = document
          .querySelector<HTMLElement>(".pane-center")!
          .getBoundingClientRect();
        const rightRect = document
          .querySelector<HTMLElement>('[data-testid="manual-pane"]')!
          .getBoundingClientRect();

        const wrappedButtons = Array.from(topbar.querySelectorAll<HTMLElement>("button"))
          .map((btn) => {
            const r = btn.getBoundingClientRect();
            return {
              label: btn.getAttribute("aria-label") || btn.textContent?.trim() || "",
              right: r.right,
              bottom: r.bottom,
            };
          })
          .filter((b) => b.right > window.innerWidth + 1 || b.bottom > topRect.bottom + 1);

        return {
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
          topHeight: topRect.height,
          leftWidth: leftRect.width,
          centerWidth: centerRect.width,
          rightWidth: rightRect.width,
          wrappedButtons,
        };
      });

      expect(metrics.scrollWidth, `${locale} ${vp.name} overflow`).toBeLessThanOrEqual(
        metrics.innerWidth
      );
      expect(metrics.topHeight, `${locale} ${vp.name} topbar height`).toBeLessThanOrEqual(56);
      expect(metrics.wrappedButtons, `${locale} ${vp.name} wrapped topbar buttons`).toEqual([]);
      expect(metrics.leftWidth, `${locale} ${vp.name} left rail width`).toBeGreaterThanOrEqual(200);
      expect(metrics.rightWidth, `${locale} ${vp.name} right pane width`).toBeGreaterThanOrEqual(260);
      expect(metrics.centerWidth, `${locale} ${vp.name} center editor floor`).toBeGreaterThanOrEqual(
        vp.minCenterFloor
      );
    }
  }

  // Focus Mode collapses BOTH left and right columns simultaneously; Escape restores them
  await page.setViewportSize({ width: 1440, height: 900 });
  const wb = page.getByTestId("course-workbench");
  const leftRail = page.getByTestId("workshop-left-rail");
  const rightPane = page.getByTestId("manual-pane");

  await page.keyboard.press("ControlOrMeta+b");
  await expect(wb).toHaveClass(/is-focus/);
  await expect(leftRail).toBeHidden();
  await expect(rightPane).toBeHidden();
  const focusCenterWidth = await page
    .locator(".pane-center")
    .evaluate((el) => Math.round(el.getBoundingClientRect().width));
  expect(focusCenterWidth).toBeGreaterThanOrEqual(1430);

  await page.keyboard.press("Escape");
  await expect(wb).not.toHaveClass(/is-focus/);
  await expect(leftRail).toBeVisible();
  await expect(rightPane).toBeVisible();

  expect(pageErrors).toEqual([]);
});
