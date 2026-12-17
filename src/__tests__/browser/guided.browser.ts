import { expect, test, type Page } from "@playwright/test";

async function openGuidedTsExercise1(page: Page, query = "") {
  await page.goto(`/src/__tests__/browser/workspace.html${query}`);
  const grid = page.getByTestId("course-grid");
  await grid.getByRole("button", { name: /TypeScript Data Pipeline Lab/ }).click();
  await page.getByRole("button", { name: "Choose Workspace" }).click();
  await expect(page.getByTestId("guided-target-pill")).toBeVisible();
  await expect(page.locator(".workspace-text-editor .monaco-editor .view-line").first()).toBeVisible();
}

test("keeps unified B 3-column layout for TypeScript Exercise 1 with Monaco inline What / Why, failed-check recovery, passing retry, persisted progress, and smooth switch to Exercise 2", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.setViewportSize({ width: 1440, height: 900 });
  await openGuidedTsExercise1(page);

  // Unified B 3-column layout: Left Rail, right Instructions, and bottom Checks/Terminal stay visible!
  const workbench = page.getByTestId("course-workbench");
  await expect(workbench).toHaveAttribute("data-guided", "true");
  await expect(page.getByTestId("guided-exercise-header")).toHaveCount(0);
  await expect(page.getByTestId("guided-check-panel")).toHaveCount(0);
  await expect(page.getByTestId("workshop-left-rail")).toBeVisible();
  await expect(page.getByTestId("manual-pane")).toBeVisible();
  await expect(page.getByTestId("workshop-bottom-pane")).toBeVisible();
  await expect(page.getByRole("button", { name: "New file", exact: true })).toBeVisible();

  // Target file opened and Reference Solution target range highlighted in Monaco
  const editor = page.locator(".workspace-text-editor .monaco-editor");
  const editorInput = page.getByRole("textbox", { name: "Edit src/filter.ts" });
  const targetPill = page.getByTestId("guided-target-pill");
  await expect(editor).toContainText("getAdultNames");
  await expect(editor.locator(".guided-target-line").first()).toBeVisible();
  await expect(targetPill).toContainText("L5–L6");

  // Inline What / Why author note: hover, click (pin), Escape dismissal + focus return, and no focus trap
  const marker = page.getByTestId("guided-note-marker");
  await expect(marker).toBeVisible();
  await expect(page.getByTestId("guided-note-popover")).toHaveCount(0);

  await marker.hover();
  const popover = page.getByTestId("guided-note-popover");
  await expect(popover).toBeVisible();
  await expect(popover).toContainText("What");
  await expect(popover).toContainText("Why");
  await expect(popover).toContainText("user.age >= 18");

  // Move pointer away to close hover popover
  await page.mouse.move(10, 10);
  await expect(popover).toHaveCount(0);

  // Click pins the popover open
  await marker.click();
  await expect(marker).toHaveAttribute("aria-pressed", "true");
  await expect(popover).toBeVisible();
  await expect(popover).toContainText("Pinned");

  // Escape dismisses and returns focus to Monaco
  await page.keyboard.press("Escape");
  await expect(popover).toHaveCount(0);
  await expect(editorInput).toBeFocused();

  // Keyboard shortcut Alt+Shift+N focuses inline marker from Monaco, and Tab moves cleanly without focus trap
  await page.keyboard.press("Alt+Shift+KeyN");
  await expect(marker).toBeFocused();
  await expect(popover).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(marker).not.toBeFocused();
  await expect(popover).toHaveCount(0);

  // Focus target edit line via one-click target pill and make a wrong edit (age > 18 boundary bug)
  await targetPill.click();
  await expect(editorInput).toBeFocused();
  const wrongLine = "return users.filter((user) => user.age > 18).map((user) => user.name);";
  await page.keyboard.type(wrongLine);

  await page.getByTestId("bottom-primary-action").click();

  // Verify saved draft to disk and surfaced deduplicated Expected vs Actual failure in unified bottom pane
  await expect
    .poll(() => page.evaluate(() => window.workspaceSmoke.readTsFilterFile()))
    .toContain("user.age > 18");
  const bottomPane = page.getByTestId("workshop-bottom-pane");
  await expect(bottomPane).toContainText("Expected");
  await expect(bottomPane).toContainText("阿明");
  await expect(bottomPane).toContainText("[]");

  // Direct one-click return path to target edit focuses Monaco on the editable target line
  await targetPill.click();
  await expect(editorInput).toBeFocused();

  // Fix boundary to >= 18 and retry via unified bottom primary button
  const passingLine = "return users.filter((user) => user.age >= 18).map((user) => user.name);";
  await page.keyboard.type(passingLine);
  await page.getByTestId("bottom-primary-action").click();

  await expect
    .poll(() => page.evaluate(() => window.workspaceSmoke.readTsFilterFile()))
    .toContain("user.age >= 18");
  await expect(bottomPane).toContainText("Completed");
  await expect(page.getByTestId("workshop-progress-track")).toHaveText("1 / 8");

  // Navigating to unguided Exercise 2 via persistent Left Rail preserves exact same 3-column layout
  await page
    .getByTestId("workshop-chapter-list")
    .getByRole("button", { name: /Exercise 2: Raw Event Cleaning & Field Normalization/ })
    .click();
  await expect(page.getByTestId("guided-target-pill")).toHaveCount(0);
  await expect(page.getByTestId("manual-pane")).toBeVisible();
  await expect(page.getByTestId("workshop-bottom-pane")).toBeVisible();
  await expect(page.getByRole("button", { name: /Run checks/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Files", exact: true })).toBeVisible();

  expect(pageErrors).toEqual([]);
});

test("keeps inline What / Why author note distinct from language-server hover documentation", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.setViewportSize({ width: 1440, height: 900 });
  await openGuidedTsExercise1(page, "?language-server");

  await expect(page.getByRole("button", { name: "JS/TS LSP ready" })).toBeVisible();
  const editor = page.locator(".workspace-text-editor .monaco-editor");

  // Hovering a code line shows language-server hover without triggering the author note popover
  const firstLine = editor.locator(".view-line").first();
  await firstLine.hover({ position: { x: 18, y: 8 } });
  await expect(editor.locator(".monaco-hover").getByText("Fixture documentation")).toBeVisible();
  await expect(page.getByTestId("guided-note-popover")).toHaveCount(0);

  // Focusing or hovering the author note marker shows the authored What / Why popover independently
  const marker = page.getByTestId("guided-note-marker");
  await marker.hover();
  const popover = page.getByTestId("guided-note-popover");
  await expect(popover).toBeVisible();
  await expect(popover).toContainText("user.age >= 18");
  expect(pageErrors).toEqual([]);
});

test("honors prefers-reduced-motion and stays unclipped in unified 3-column Workshop at 1024x720", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1024, height: 720 });
  await openGuidedTsExercise1(page);

  const durations = await page.evaluate(() => {
    const cs = getComputedStyle(document.documentElement);
    return [
      cs.getPropertyValue("--duration-instant").trim(),
      cs.getPropertyValue("--duration-fast").trim(),
      cs.getPropertyValue("--duration-standard").trim(),
    ];
  });
  expect(durations).toEqual(["0ms", "0ms", "0ms"]);

  // Open inline What / Why popover and verify zero horizontal overflow and clamped popover geometry
  const marker = page.getByTestId("guided-note-marker");
  await marker.click();
  const popover = page.getByTestId("guided-note-popover");
  await expect(popover).toBeVisible();

  const metrics = await page.evaluate(() => {
    const doc = document.documentElement;
    const pop = document.querySelector('[data-testid="guided-note-popover"]')?.getBoundingClientRect();
    const editorRect = document.querySelector(".workspace-text-editor")?.getBoundingClientRect();
    const rightRect = document.querySelector('[data-testid="manual-pane"]')?.getBoundingClientRect();
    return {
      scrollWidth: doc.scrollWidth,
      innerWidth: window.innerWidth,
      popoverLeft: pop?.left ?? -1,
      popoverRight: pop?.right ?? 9999,
      editorHeight: editorRect?.height ?? 0,
      rightWidth: rightRect?.width ?? 0,
    };
  });
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
  expect(metrics.popoverLeft).toBeGreaterThanOrEqual(0);
  expect(metrics.popoverRight).toBeLessThanOrEqual(1024);
  expect(metrics.editorHeight).toBeGreaterThanOrEqual(220);
  expect(metrics.rightWidth).toBeGreaterThanOrEqual(260);

  await page.keyboard.press("Escape");
  await expect(popover).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});

test("navigates guided and unguided chapters cleanly via Left Rail at 1440x900 and 1024x720 and supports Focus Mode", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 1024, height: 720 },
  ]) {
    await page.setViewportSize(viewport);
    await openGuidedTsExercise1(page);

    const rail = page.getByTestId("workshop-chapter-list");
    await expect(rail).toBeVisible();
    const ex1Item = rail.getByRole("button", {
      name: /Exercise 1: Adult User Filtering & Immutable Mapping/,
    });
    const ex2Item = rail.getByRole("button", {
      name: /Exercise 2: Raw Event Cleaning & Field Normalization/,
    });
    await expect(ex1Item).toHaveAttribute("aria-current", "step");
    await expect(ex2Item).toBeVisible();

    // Focus mode collapses both left rail and right pane, then restores
    await page.getByTestId("workshop-focus-toggle").click();
    await expect(page.getByTestId("course-workbench")).toHaveClass(/\bis-focus\b/);
    await expect(page.getByTestId("workshop-left-rail")).toBeHidden();
    await expect(page.getByTestId("manual-pane")).toBeHidden();
    await page.getByTestId("workshop-focus-toggle").click();
    await expect(page.getByTestId("workshop-left-rail")).toBeVisible();
    await expect(page.getByTestId("manual-pane")).toBeVisible();

    await ex2Item.click();
    await expect(page.getByTestId("guided-target-pill")).toHaveCount(0);
    await expect(page.getByTestId("manual-pane")).toContainText("Exercise 2");
  }

  expect(pageErrors).toEqual([]);
});

test("keeps unpinned What / Why popover fully visible and unclipped at 1024x720 when check failure details are open", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.setViewportSize({ width: 1024, height: 720 });
  await openGuidedTsExercise1(page);

  const targetPill = page.getByTestId("guided-target-pill");
  const editorInput = page.getByRole("textbox", { name: "Edit src/filter.ts" });
  await targetPill.click();
  await expect(editorInput).toBeFocused();
  await page.keyboard.type(
    "return users.filter((user) => user.age > 18).map((user) => user.name);"
  );
  await page.getByTestId("bottom-primary-action").click();
  await expect(page.getByTestId("workshop-bottom-pane")).toContainText("Expected");

  const assertPopoverFullyVisibleAndUnclipped = async () => {
    const popover = page.getByTestId("guided-note-popover");
    await expect(popover).toBeVisible();
    await expect(popover).toContainText("What");
    await expect(popover).toContainText("Why");

    const geometry = await page.evaluate(() => {
      const pop = document.querySelector<HTMLElement>('[data-testid="guided-note-popover"]');
      const dts = Array.from(pop?.querySelectorAll<HTMLElement>("dt") ?? []);
      const dds = Array.from(pop?.querySelectorAll<HTMLElement>("dd") ?? []);
      if (!pop || dts.length < 2 || dds.length < 2) {
        return { ok: false, reason: "missing popover or What/Why nodes" };
      }

      const clipRects: { top: number; bottom: number; left: number; right: number }[] = [
        { top: 0, bottom: window.innerHeight, left: 0, right: window.innerWidth },
      ];
      let parent = pop.parentElement;
      while (parent && parent !== document.body && parent !== document.documentElement) {
        const style = getComputedStyle(parent);
        if (
          style.overflowY === "hidden" ||
          style.overflowY === "clip" ||
          style.overflowY === "auto" ||
          style.overflowY === "scroll" ||
          style.overflowX === "hidden" ||
          style.overflowX === "clip"
        ) {
          const r = parent.getBoundingClientRect();
          clipRects.push({ top: r.top, bottom: r.bottom, left: r.left, right: r.right });
        }
        parent = parent.parentElement;
      }

      const withinAllClips = (el: HTMLElement) => {
        const r = el.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) return false;
        return clipRects.every(
          (clip) =>
            r.top >= clip.top - 1 &&
            r.bottom <= clip.bottom + 1 &&
            r.left >= clip.left - 1 &&
            r.right <= clip.right + 1
        );
      };

      const hitInsidePopover = (el: HTMLElement) => {
        const r = el.getBoundingClientRect();
        const x = r.left + r.width / 2;
        const samples = [r.top + 4, r.top + r.height / 2, r.bottom - 4];
        for (let y = r.top + 8; y < r.bottom - 4; y += 8) {
          samples.push(y);
        }
        return samples.every((y) => {
          const hit = document.elementFromPoint(x, y);
          return hit !== null && pop.contains(hit);
        });
      };

      return {
        ok: true,
        popoverUnclipped: withinAllClips(pop),
        whatUnclipped: withinAllClips(dts[0]) && withinAllClips(dds[0]),
        whyUnclipped: withinAllClips(dts[1]) && withinAllClips(dds[1]),
        whatHitVisible: hitInsidePopover(dds[0]),
        whyHitVisible: hitInsidePopover(dds[1]),
      };
    });

    expect(geometry.ok).toBe(true);
    expect(geometry.popoverUnclipped).toBe(true);
    expect(geometry.whatUnclipped).toBe(true);
    expect(geometry.whyUnclipped).toBe(true);
    expect(geometry.whatHitVisible).toBe(true);
    expect(geometry.whyHitVisible).toBe(true);
  };

  // Hover What / Why while failure details are open
  const marker = page.getByTestId("guided-note-marker");
  await marker.hover();
  await assertPopoverFullyVisibleAndUnclipped();

  // Dismiss hover, return focus to Monaco, and open via Alt+Shift+N
  await page.mouse.move(10, 10);
  await expect(page.getByTestId("guided-note-popover")).toHaveCount(0);
  await targetPill.click();
  await expect(editorInput).toBeFocused();
  // Programmatic target selection must not spuriously open SelectionAskPill
  await page.waitForTimeout(80);
  await expect(page.getByTestId("selection-ask-pill")).toHaveCount(0);

  await page.keyboard.press("Alt+Shift+KeyN");
  await expect(marker).toBeFocused();
  await assertPopoverFullyVisibleAndUnclipped();

  await page.keyboard.press("Escape");
  await expect(page.getByTestId("guided-note-popover")).toHaveCount(0);
  await expect(editorInput).toBeFocused();

  // Even when a real user selection opens SelectionAskPill, Escape still dismisses focused What / Why on the first press
  await page.keyboard.press("Home");
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press("Shift+ArrowRight");
  }
  await expect(page.getByTestId("selection-ask-pill")).toBeVisible();
  await page.keyboard.press("Alt+Shift+KeyN");
  await expect(marker).toBeFocused();
  await expect(page.getByTestId("guided-note-popover")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("guided-note-popover")).toHaveCount(0);
  await expect(page.getByTestId("selection-ask-pill")).toHaveCount(0);
  await expect(editorInput).toBeFocused();
  expect(pageErrors).toEqual([]);
});
