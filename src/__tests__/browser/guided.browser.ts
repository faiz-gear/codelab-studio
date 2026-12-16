import { expect, test, type Page } from "@playwright/test";

async function openGuidedTsExercise1(page: Page, query = "") {
  await page.goto(`/src/__tests__/browser/workspace.html${query}`);
  const grid = page.getByTestId("course-grid");
  await grid.getByRole("button", { name: /TypeScript Data Pipeline Lab/ }).click();
  await page.getByRole("button", { name: "Choose Workspace" }).click();
  await expect(page.getByTestId("guided-exercise-header")).toBeVisible();
  await expect(page.locator(".workspace-text-editor .monaco-editor .view-line").first()).toBeVisible();
}

test("guides TypeScript Exercise 1 in Monaco through inline What / Why, failed-check recovery, passing retry, persisted progress, on-demand tools, and unguided Exercise 2", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.setViewportSize({ width: 1440, height: 900 });
  await openGuidedTsExercise1(page);

  // Focused layout (Variant B) + compact Find -> Edit -> Verify strip (Variant C)
  const workbench = page.getByTestId("course-workbench");
  await expect(workbench).toHaveAttribute("data-guided", "true");
  await expect(page.getByTestId("manual-pane")).toBeHidden();
  await expect(page.getByRole("button", { name: "New file", exact: true })).toBeHidden();

  const strip = page.getByTestId("guided-objective-strip");
  await expect(strip.getByRole("button", { name: /Find/ })).toBeVisible();
  await expect(strip.getByRole("button", { name: /Edit/ })).toBeVisible();
  await expect(strip.getByRole("button", { name: /Verify/ })).toBeVisible();

  // Target file opened and Reference Solution target range highlighted in Monaco
  const editor = page.locator(".workspace-text-editor .monaco-editor");
  const editorInput = page.getByRole("textbox", { name: "Edit src/filter.ts" });
  await expect(editor).toContainText("getAdultNames");
  await expect(editor.locator(".guided-target-line").first()).toBeVisible();
  await expect(page.getByTestId("guided-exercise-header")).toContainText("L5–L6");
  await expect(strip.locator("li").first()).toHaveAttribute("data-done", "true");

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

  // Focus target edit line via Find step and make a wrong edit (age > 18 boundary bug)
  await strip.getByRole("button", { name: /Find/ }).click();
  await expect(editorInput).toBeFocused();
  const wrongLine = "return users.filter((user) => user.age > 18).map((user) => user.name);";
  await page.keyboard.type(wrongLine);

  await expect(strip.locator("li").nth(2)).toHaveAttribute("data-done", "true");
  await page.getByTestId("guided-verify-button").click();

  // Verify saved draft to disk and surfaced Expected vs Actual failure + Return to target edit
  await expect
    .poll(() => page.evaluate(() => window.workspaceSmoke.readTsFilterFile()))
    .toContain("user.age > 18");
  const failure = page.getByTestId("guided-failure-details");
  await expect(failure).toBeVisible();
  await expect(failure).toContainText("Expected");
  await expect(failure).toContainText("阿明");
  await expect(failure).toContainText("[]");

  // Direct return path to target edit focuses Monaco on the editable target line
  await page.getByRole("button", { name: "Return to target edit" }).click();
  await expect(editorInput).toBeFocused();

  // Fix boundary to >= 18 and retry Verify
  const passingLine = "return users.filter((user) => user.age >= 18).map((user) => user.name);";
  await page.keyboard.type(passingLine);
  await page.getByTestId("guided-verify-button").click();

  await expect
    .poll(() => page.evaluate(() => window.workspaceSmoke.readTsFilterFile()))
    .toContain("user.age >= 18");
  await expect(page.getByRole("heading", { name: "Exercise complete" })).toBeVisible();
  await expect(page.getByTestId("guided-completed-badge")).toHaveText("Completed");
  await expect(page.getByTestId("workshop-progress-track")).toHaveText("1 / 8");
  await expect(strip.locator("li").last()).toHaveAttribute("data-done", "true");

  // Secondary Workspace tools remain accessible on demand
  await page.getByTestId("guided-tools-toggle").click();
  await expect(page.getByRole("button", { name: "Files", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "View reference hints and diff" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Export learning record" })).toBeVisible();
  await page.getByRole("button", { name: "Full manual" }).click();
  await expect(page.getByTestId("manual-pane")).toBeVisible();

  // Navigating to unguided Exercise 2 restores standard 3-step manual & editor & verification behavior
  await page.getByTestId("guided-exercise-header").getByRole("button", { name: "Next Chapter" }).click();
  await expect(page.getByTestId("guided-exercise-header")).toHaveCount(0);
  await expect(page.getByTestId("manual-pane")).toBeVisible();
  await expect(page.getByRole("button", { name: "Run checks" })).toBeVisible();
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

test("honors prefers-reduced-motion and stays unclipped at narrow desktop viewport 1024x720", async ({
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
    return {
      scrollWidth: doc.scrollWidth,
      innerWidth: window.innerWidth,
      popoverLeft: pop?.left ?? -1,
      popoverRight: pop?.right ?? 9999,
      editorHeight: editorRect?.height ?? 0,
    };
  });
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
  expect(metrics.popoverLeft).toBeGreaterThanOrEqual(0);
  expect(metrics.popoverRight).toBeLessThanOrEqual(1024);
  expect(metrics.editorHeight).toBeGreaterThanOrEqual(240);

  await page.keyboard.press("Escape");
  await expect(popover).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});

test("renders Chapter Outline Drawer uncrushed and navigable in guided mode at 1440x900 and 1024x720", async ({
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

    const outlineToggle = page
      .getByTestId("guided-exercise-header")
      .getByRole("button", { name: "Chapter outline" });
    await outlineToggle.click();

    const drawer = page.getByTestId("chapter-outline-drawer");
    await expect(drawer).toBeVisible();
    const ex1Item = drawer.getByRole("button", {
      name: /Exercise 1: Adult User Filtering & Immutable Mapping/,
    });
    const ex2Item = drawer.getByRole("button", {
      name: /Exercise 2: Raw Event Cleaning & Field Normalization/,
    });
    await expect(ex1Item).toBeVisible();
    await expect(ex2Item).toBeVisible();

    const metrics = await page.evaluate(() => {
      const drawerEl = document.querySelector<HTMLElement>('[data-testid="chapter-outline-drawer"]');
      const listEl = drawerEl?.querySelector<HTMLElement>(".outline-list");
      const items = Array.from(drawerEl?.querySelectorAll<HTMLElement>(".ch-item") ?? []);
      const drawerRect = drawerEl?.getBoundingClientRect();
      const listRect = listEl?.getBoundingClientRect();
      return {
        drawerHeight: drawerRect?.height ?? 0,
        drawerTop: drawerRect?.top ?? -1,
        drawerBottom: drawerRect?.bottom ?? 9999,
        listClientHeight: listEl?.clientHeight ?? 0,
        itemCount: items.length,
        itemsUnclipped: items.every((item) => {
          const r = item.getBoundingClientRect();
          return (
            !!drawerRect &&
            !!listRect &&
            r.height >= 24 &&
            r.top >= listRect.top - 1 &&
            r.bottom <= listRect.bottom + 1 &&
            r.bottom <= drawerRect.bottom + 1 &&
            r.bottom <= window.innerHeight
          );
        }),
      };
    });

    expect(metrics.drawerHeight).toBeGreaterThanOrEqual(400);
    expect(metrics.drawerTop).toBeGreaterThanOrEqual(0);
    expect(metrics.drawerBottom).toBeLessThanOrEqual(viewport.height);
    expect(metrics.listClientHeight).toBeGreaterThanOrEqual(200);
    expect(metrics.itemCount).toBeGreaterThanOrEqual(2);
    expect(metrics.itemsUnclipped).toBe(true);

    if (viewport.width === 1024) {
      await ex2Item.click();
      await expect(drawer).toHaveCount(0);
      await expect(page.getByTestId("guided-exercise-header")).toHaveCount(0);
      await expect(page.getByTestId("manual-pane")).toBeVisible();
      await expect(page.getByTestId("manual-pane")).toContainText("Exercise 2");
    } else {
      await page.keyboard.press("Escape");
      await expect(drawer).toHaveCount(0);
    }
  }

  expect(pageErrors).toEqual([]);
});

test("keeps guided Chapter Outline Drawer visible and Tab-navigable when Focus Mode is active", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.setViewportSize({ width: 1440, height: 900 });
  await openGuidedTsExercise1(page);

  await page.getByRole("button", { name: "Focus mode" }).click();
  await expect(page.getByTestId("course-workbench")).toHaveClass(/\bis-focus\b/);

  const outlineToggle = page
    .getByTestId("guided-exercise-header")
    .getByRole("button", { name: "Chapter outline" });
  await outlineToggle.click();

  const drawer = page.getByTestId("chapter-outline-drawer");
  await expect(drawer).toBeVisible();
  const drawerBox = await drawer.boundingBox();
  expect(drawerBox?.height ?? 0).toBeGreaterThanOrEqual(400);
  expect(drawerBox?.width ?? 0).toBeGreaterThanOrEqual(200);

  const ex1Item = drawer.getByRole("button", { name: /Exercise 1/ });
  const ex2Item = drawer.getByRole("button", { name: /Exercise 2/ });
  const ex8Item = drawer.getByRole("button", { name: /Exercise 8/ });
  const closeBtn = drawer.getByRole("button", { name: "Close chapter outline" });

  await expect(ex1Item).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(ex2Item).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(ex8Item).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(closeBtn).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(ex1Item).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(closeBtn).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);
  await expect(outlineToggle).toBeFocused();
  expect(pageErrors).toEqual([]);
});

test("keeps unpinned What / Why popover fully visible and unclipped at 1024x720 when failure details are open", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.setViewportSize({ width: 1024, height: 720 });
  await openGuidedTsExercise1(page);

  const strip = page.getByTestId("guided-objective-strip");
  const editorInput = page.getByRole("textbox", { name: "Edit src/filter.ts" });
  await strip.getByRole("button", { name: /Find/ }).click();
  await expect(editorInput).toBeFocused();
  await page.keyboard.type(
    "return users.filter((user) => user.age > 18).map((user) => user.name);"
  );
  await page.getByTestId("guided-verify-button").click();

  const failureDetails = page.getByTestId("guided-failure-details");
  await expect(failureDetails).toBeVisible();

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
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return hit !== null && pop.contains(hit);
      };

      const overflowGuardHeight =
        document.querySelector<HTMLElement>(".workspace-text-editor .monaco-editor .overflow-guard")
          ?.getBoundingClientRect().height ?? 0;

      return {
        ok: true,
        overflowGuardHeight,
        popoverUnclipped: withinAllClips(pop),
        whatUnclipped: withinAllClips(dts[0]) && withinAllClips(dds[0]),
        whyUnclipped: withinAllClips(dts[1]) && withinAllClips(dds[1]),
        whatHitVisible: hitInsidePopover(dds[0]),
        whyHitVisible: hitInsidePopover(dds[1]),
      };
    });

    expect(geometry.ok).toBe(true);
    expect(geometry.overflowGuardHeight).toBeLessThan(260);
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
  await page.getByRole("button", { name: "Return to target edit" }).click();
  await expect(editorInput).toBeFocused();
  // Programmatic target selection from "Return to target edit" must not spuriously open SelectionAskPill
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
