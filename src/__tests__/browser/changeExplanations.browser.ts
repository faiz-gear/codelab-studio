import { expect, test, type Page } from "@playwright/test";

async function openTsCourseAndChapter(page: Page, chapterPattern: RegExp, query = "") {
  await page.goto(`/src/__tests__/browser/workspace.html${query}`);
  const grid = page.getByTestId("course-grid");
  await grid.getByRole("button", { name: /TypeScript Data Pipeline Lab/ }).click();
  await page.getByRole("button", { name: "Choose Workspace" }).click();
  await expect(page.getByTestId("guided-exercise-header")).toBeVisible();

  if (!chapterPattern.test("Exercise 1: Adult User Filtering & Immutable Mapping")) {
    await page
      .getByTestId("guided-exercise-header")
      .getByRole("button", { name: "Chapter outline" })
      .click();
    const drawer = page.getByTestId("chapter-outline-drawer");
    await expect(drawer).toBeVisible();
    await drawer.getByRole("button", { name: chapterPattern }).click();
    await expect(drawer).toHaveCount(0);
  }
}

test("opens on-demand file-grouped Explain changes index, navigates across files, separates What / Why popover from Resulting behavior, restores focus, and drops resolved changes", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.setViewportSize({ width: 1440, height: 900 });
  await openTsCourseAndChapter(page, /Exercise 8: Assemble the End-to-End Async Data Pipeline/);

  // Index is strictly on-demand (closed initially) and reports 5 overlapping changes across 3 files
  await expect(page.getByTestId("explain-changes-index")).toHaveCount(0);
  const toggle = page.getByTestId("explain-changes-toggle");
  await expect(toggle).toBeVisible();
  await expect(page.getByTestId("explain-changes-count")).toHaveText("5");

  await toggle.click();
  const index = page.getByTestId("explain-changes-index");
  await expect(index).toBeVisible();
  await expect(index.getByTestId("explain-changes-group-src/pipeline.ts")).toBeVisible();
  await expect(index.getByTestId("explain-changes-group-src/normalize.ts")).toBeVisible();
  await expect(index.getByTestId("explain-changes-group-src/dedup.ts")).toBeVisible();

  // Select note in src/dedup.ts -> opens src/dedup.ts in Monaco and shows full resulting behavior in index
  await index.getByTestId("explain-change-item-dedup-latest-stable-sort").click();
  const dedupEditorInput = page.getByRole("textbox", { name: "Edit src/dedup.ts" });
  await expect(dedupEditorInput).toBeAttached();
  await expect(page.locator(".workspace-text-editor .monaco-editor")).toContainText(
    "dedupKeepLatest"
  );
  await expect(index.getByTestId("explain-changes-resulting-behavior")).toContainText(
    "Retains only the event with the highest timestamp per id"
  );

  // Inline marker appears at the overlapping hunk with concise What / Why popover (hover, pin, Escape focus return)
  const dedupMarker = page.getByTestId("change-note-marker-dedup-latest-stable-sort");
  await expect(dedupMarker).toBeVisible();
  await dedupMarker.hover();
  const dedupPopover = page.getByTestId("change-note-popover-dedup-latest-stable-sort");
  await expect(dedupPopover).toBeVisible();
  await expect(dedupPopover).toContainText("What");
  await expect(dedupPopover).toContainText("Why");
  await expect(dedupPopover).toContainText("timestamp >=");
  await expect(dedupPopover).not.toContainText(
    "Retains only the event with the highest timestamp per id"
  );

  await page.mouse.move(10, 10);
  await expect(dedupPopover).toHaveCount(0);

  await dedupMarker.click();
  await expect(dedupMarker).toHaveAttribute("aria-pressed", "true");
  await expect(dedupPopover).toContainText("Pinned");
  await page.keyboard.press("Escape");
  await expect(dedupPopover).toHaveCount(0);
  await expect(dedupEditorInput).toBeFocused();

  // Select note in src/pipeline.ts -> opens src/pipeline.ts with multiple inline markers on distinct & shared lines
  await index.getByTestId("explain-change-item-pipeline-imports").click();
  const pipelineEditorInput = page.getByRole("textbox", { name: "Edit src/pipeline.ts" });
  await expect(pipelineEditorInput).toBeAttached();
  await expect(page.locator(".workspace-text-editor .monaco-editor")).toContainText(
    "runDataPipeline"
  );
  const importsMarker = page.getByTestId("change-note-marker-pipeline-imports");
  const stageMarker = page.getByTestId("change-note-marker-pipeline-stage-order");
  const tiebreakMarker = page.getByTestId("change-note-marker-pipeline-top-category-tiebreak");
  await expect(importsMarker).toBeVisible();
  await expect(stageMarker).toBeVisible();
  await expect(tiebreakMarker).toBeVisible();

  // Markers sharing line 10 sit side-by-side without overlapping boxes
  const [stageBox, tiebreakBox] = await Promise.all([
    stageMarker.boundingBox(),
    tiebreakMarker.boundingBox(),
  ]);
  expect(stageBox).not.toBeNull();
  expect(tiebreakBox).not.toBeNull();
  expect(stageBox!.x + stageBox!.width).toBeLessThanOrEqual(tiebreakBox!.x + 1);

  // Navigating from index back to Workspace editor via Go to code and Focus inline note
  await index.getByTestId("explain-changes-go-to-code").click();
  await expect(pipelineEditorInput).toBeFocused();

  // Alt+Shift+N from Monaco focuses an inline change explanation marker
  await page.keyboard.press("Alt+Shift+KeyN");
  await expect(importsMarker).toBeFocused();
  await expect(page.getByTestId("change-note-popover-pipeline-imports")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("change-note-popover-pipeline-imports")).toHaveCount(0);
  await expect(pipelineEditorInput).toBeFocused();

  // Focus inline note from index focuses the selected marker directly
  await index.getByTestId("explain-change-item-pipeline-stage-order").click();
  await index.getByTestId("explain-changes-focus-inline").click();
  await expect(stageMarker).toBeFocused();
  await expect(page.getByTestId("change-note-popover-pipeline-stage-order")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(pipelineEditorInput).toBeFocused();

  // Escape inside index closes index and returns focus to Explain changes toggle
  const normalizeItem = index.getByTestId("explain-change-item-normalize-clean-fields");
  await normalizeItem.focus();
  await page.keyboard.press("Escape");
  await expect(index).toHaveCount(0);
  await expect(toggle).toBeFocused();

  // Pinned inline popover's "Resulting behavior" action re-opens the Explain changes index on that note
  await importsMarker.click();
  await page.getByTestId("change-note-open-index-pipeline-imports").click();
  await expect(index).toBeVisible();
  await expect(index.getByTestId("explain-change-item-pipeline-imports")).toHaveAttribute(
    "aria-current",
    "true"
  );

  // Resolve src/dedup.ts by applying Reference Solution -> dedup note leaves current changes and count drops to 4
  await index.getByTestId("explain-change-item-dedup-latest-stable-sort").click();
  await expect(dedupMarker).toBeVisible();
  await page.getByRole("button", { name: "View reference hints and diff" }).click();
  const dialog = page.locator("dialog[open]");
  await expect(dialog).toBeVisible();
  const applyButton = dialog.getByRole("button", { name: "Apply Reference Solution" });
  // Wait for initial diff worker to settle before switching files in the dialog
  await expect(applyButton).toBeEnabled();
  await dialog.getByLabel("File to compare").click();
  await page.getByRole("option", { name: "src/dedup.ts" }).click();
  await expect(applyButton).toBeEnabled();
  await applyButton.click();
  // Wait for the remaining file diff to finish computing before closing the multi-file dialog
  await expect(applyButton).toBeEnabled();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toHaveCount(0);

  await expect(page.getByTestId("explain-changes-count")).toHaveText("4");
  await expect(index.getByTestId("explain-changes-group-src/dedup.ts")).toHaveCount(0);
  await expect(page.getByTestId("change-note-marker-dedup-latest-stable-sort")).toHaveCount(0);

  expect(pageErrors).toEqual([]);
});

test("integrates on-demand Explain changes with guided Exercise 1 without duplicating markers and drops note once solved", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.setViewportSize({ width: 1440, height: 900 });
  await openTsCourseAndChapter(page, /Exercise 1: Adult User Filtering & Immutable Mapping/);

  // Guided Exercise 1 keeps a single inline marker while exposing on-demand Explain changes
  await expect(page.getByTestId("guided-note-marker")).toBeVisible();
  await expect(page.getByTestId("change-note-marker-filter-adults-immutable")).toHaveCount(0);
  await expect(page.getByTestId("explain-changes-count")).toHaveText("1");

  await page.getByTestId("explain-changes-toggle").click();
  const index = page.getByTestId("explain-changes-index");
  await expect(index).toBeVisible();
  await expect(index.getByTestId("explain-changes-resulting-behavior")).toContainText(
    "age 18 counts as adult"
  );

  await index.getByTestId("explain-changes-focus-inline").click();
  await expect(page.getByTestId("guided-note-marker")).toBeFocused();
  await page.keyboard.press("Escape");

  // Edit line 6 in Monaco to match Reference Solution -> note leaves current changes immediately
  await page
    .getByTestId("guided-objective-strip")
    .getByRole("button", { name: /Find/ })
    .click();
  await page.keyboard.type(
    "return users.filter((user) => user.age >= 18).map((user) => user.name);"
  );
  await expect(index.getByTestId("explain-changes-empty")).toBeVisible();
  await expect(page.getByTestId("explain-changes-count")).toHaveCount(0);

  expect(pageErrors).toEqual([]);
});

test("keeps Change Explanation markers distinct from language-server .monaco-hover and leaves unguided Exercise 2 clean", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.setViewportSize({ width: 1440, height: 900 });
  await openTsCourseAndChapter(
    page,
    /Exercise 8: Assemble the End-to-End Async Data Pipeline/,
    "?language-server"
  );

  // Open src/pipeline.ts via Explain changes index
  await page.getByTestId("explain-changes-toggle").click();
  await page.getByTestId("explain-change-item-pipeline-imports").click();
  await expect(page.getByRole("button", { name: "JS/TS LSP ready" })).toBeVisible();

  const editor = page.locator(".workspace-text-editor .monaco-editor");
  const firstLine = editor.locator(".view-line").first();
  await firstLine.hover({ position: { x: 18, y: 8 } });
  await expect(editor.locator(".monaco-hover").getByText("Fixture documentation")).toBeVisible();
  await expect(page.locator('[data-change-note-popover="true"]')).toHaveCount(0);

  // Hovering an author change-explanation marker opens its concise What / Why popover independently
  const marker = page.getByTestId("change-note-marker-pipeline-imports");
  await marker.hover();
  await expect(page.getByTestId("change-note-popover-pipeline-imports")).toBeVisible();

  // Switch to Exercise 2 (missing explanation data): no Explain changes toggle or markers, ordinary Exercise intact
  await page.getByRole("button", { name: "Chapter outline" }).click();
  await page
    .getByTestId("chapter-outline-drawer")
    .getByRole("button", { name: /Exercise 2: Raw Event Cleaning & Field Normalization/ })
    .click();
  await expect(page.getByTestId("explain-changes-toggle")).toHaveCount(0);
  await expect(page.getByTestId("explain-changes-index")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Run checks" })).toBeVisible();

  expect(pageErrors).toEqual([]);
});

test("honors prefers-reduced-motion and adapts cleanly on narrow desktop viewport 1024x720", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1024, height: 720 });
  await openTsCourseAndChapter(page, /Exercise 8: Assemble the End-to-End Async Data Pipeline/);

  const durations = await page.evaluate(() => {
    const cs = getComputedStyle(document.documentElement);
    return [
      cs.getPropertyValue("--duration-instant").trim(),
      cs.getPropertyValue("--duration-fast").trim(),
      cs.getPropertyValue("--duration-standard").trim(),
    ];
  });
  expect(durations).toEqual(["0ms", "0ms", "0ms"]);

  // Open Explain changes in narrow unguided workbench -> adapts to right-anchored overlay without cramping editor or overflowing viewport
  await page.getByTestId("explain-changes-toggle").click();
  const index = page.getByTestId("explain-changes-index");
  await expect(index).toBeVisible();

  await index.getByTestId("explain-change-item-pipeline-imports").click();
  await expect(page.getByRole("textbox", { name: "Edit src/pipeline.ts" })).toBeAttached();

  const narrowMetrics = await page.evaluate(() => {
    const doc = document.documentElement;
    const panel = document.querySelector<HTMLElement>('[data-testid="explain-changes-index"]');
    const panelRect = panel?.getBoundingClientRect();
    const editorRect = document
      .querySelector<HTMLElement>(".workspace-text-editor")
      ?.getBoundingClientRect();
    return {
      scrollWidth: doc.scrollWidth,
      innerWidth: window.innerWidth,
      panelPosition: panel ? getComputedStyle(panel).position : "",
      panelLeft: panelRect?.left ?? -1,
      panelRight: panelRect?.right ?? 9999,
      panelBottom: panelRect?.bottom ?? 9999,
      editorWidth: editorRect?.width ?? 0,
    };
  });

  expect(narrowMetrics.scrollWidth).toBeLessThanOrEqual(narrowMetrics.innerWidth);
  expect(narrowMetrics.panelPosition).toBe("absolute");
  expect(narrowMetrics.panelLeft).toBeGreaterThanOrEqual(0);
  expect(narrowMetrics.panelRight).toBeLessThanOrEqual(1024);
  expect(narrowMetrics.panelBottom).toBeLessThanOrEqual(720);
  expect(narrowMetrics.editorWidth).toBeGreaterThanOrEqual(520);

  // Clicking Go to code auto-closes the narrow overlay and focuses Monaco
  await index.getByTestId("explain-changes-go-to-code").click();
  await expect(index).toHaveCount(0);
  await expect(page.getByRole("textbox", { name: "Edit src/pipeline.ts" })).toBeFocused();

  // Inline What / Why popovers (both line-1 and second marker on shared line 10) stay unclipped inside 1024x720
  for (const id of ["pipeline-imports", "pipeline-top-category-tiebreak"]) {
    const marker = page.getByTestId(`change-note-marker-${id}`);
    await marker.click();
    const popover = page.getByTestId(`change-note-popover-${id}`);
    await expect(popover).toBeVisible();
    const popRect = await popover.boundingBox();
    expect(popRect).not.toBeNull();
    expect(popRect!.x).toBeGreaterThanOrEqual(0);
    expect(popRect!.x + popRect!.width).toBeLessThanOrEqual(1024);
    expect(popRect!.y).toBeGreaterThanOrEqual(0);
    expect(popRect!.y + popRect!.height).toBeLessThanOrEqual(720);

    await page.keyboard.press("Escape");
    await expect(popover).toHaveCount(0);
  }
  expect(pageErrors).toEqual([]);
});

async function measurePinnedLine10Geometry(page: Page, popoverTestId: string) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      )
  );
  return page.evaluate((testId) => {
    const popover = document.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
    if (!popover) return null;
    const popoverRect = popover.getBoundingClientRect();
    const lines = Array.from(
      document.querySelectorAll<HTMLElement>(
        ".workspace-text-editor .monaco-editor .view-lines .view-line"
      )
    ).map((el) => ({
      text: (el.textContent ?? "").replace(/\u00a0/g, " ").trim(),
      rect: el.getBoundingClientRect(),
    }));
    const anchorLine = lines.find((line) => line.text.includes("void raw;"));
    const nextLine = lines.find((line) => line.text.includes("void limit;"));
    const viewZones = Array.from(
      document.querySelectorAll<HTMLElement>(
        ".workspace-text-editor .monaco-editor .view-zones > div"
      )
    );
    const maxViewZoneHeight = viewZones.reduce(
      (max, zone) => Math.max(max, zone.getBoundingClientRect().height),
      0
    );
    const linesBelow = anchorLine
      ? lines.filter((line) => line.rect.top > anchorLine.rect.top + 4)
      : [];
    const firstLineBelowTop =
      linesBelow.length > 0 ? Math.min(...linesBelow.map((line) => line.rect.top)) : null;
    const overlapPx =
      firstLineBelowTop !== null ? popoverRect.bottom - firstLineBelowTop : null;
    return {
      popoverHeight: popoverRect.height,
      popoverLeft: popoverRect.left,
      popoverRight: popoverRect.right,
      popoverTop: popoverRect.top,
      popoverBottom: popoverRect.bottom,
      maxViewZoneHeight,
      nextLineTop: nextLine?.rect.top ?? null,
      firstLineBelowTop,
      overlapPx,
    };
  }, popoverTestId);
}

test("preserves Monaco ViewZone height with zero overlap when switching directly between pinned markers on shared line 10", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  const cases = [
    {
      width: 1440,
      height: 900,
      sequence: [
        "pipeline-stage-order",
        "pipeline-top-category-tiebreak",
        "pipeline-stage-order",
      ] as const,
    },
    {
      width: 1024,
      height: 720,
      sequence: [
        "pipeline-top-category-tiebreak",
        "pipeline-stage-order",
        "pipeline-top-category-tiebreak",
      ] as const,
    },
  ];

  for (const { width, height, sequence } of cases) {
    await page.setViewportSize({ width, height });
    await openTsCourseAndChapter(page, /Exercise 8: Assemble the End-to-End Async Data Pipeline/);

    // Open src/pipeline.ts via Explain changes index, then close index so shared line 10 is unobstructed
    await page.getByTestId("explain-changes-toggle").click();
    const index = page.getByTestId("explain-changes-index");
    await expect(index).toBeVisible();
    await index.getByTestId("explain-change-item-pipeline-stage-order").click();
    await expect(page.getByRole("textbox", { name: "Edit src/pipeline.ts" })).toBeAttached();
    await index.getByTestId("explain-changes-close").click();
    await expect(index).toHaveCount(0);

    for (let i = 0; i < sequence.length; i += 1) {
      const currentId = sequence[i];
      const siblingId =
        currentId === "pipeline-stage-order"
          ? "pipeline-top-category-tiebreak"
          : "pipeline-stage-order";

      const currentMarker = page.getByTestId(`change-note-marker-${currentId}`);
      const siblingMarker = page.getByTestId(`change-note-marker-${siblingId}`);
      await currentMarker.click();

      await expect(currentMarker).toHaveAttribute("aria-pressed", "true");
      await expect(currentMarker).toHaveAttribute("aria-expanded", "true");
      await expect(siblingMarker).toHaveAttribute("aria-pressed", "false");
      await expect(siblingMarker).toHaveAttribute("aria-expanded", "false");
      await expect(page.getByTestId(`change-note-popover-${currentId}`)).toBeVisible();
      await expect(page.getByTestId(`change-note-popover-${siblingId}`)).toHaveCount(0);

      const geometry = await measurePinnedLine10Geometry(
        page,
        `change-note-popover-${currentId}`
      );
      expect(geometry).not.toBeNull();
      expect(geometry!.popoverHeight).toBeGreaterThan(100);
      expect(geometry!.maxViewZoneHeight).toBeGreaterThanOrEqual(geometry!.popoverHeight);
      expect(geometry!.firstLineBelowTop).not.toBeNull();
      expect(geometry!.overlapPx!).toBeLessThanOrEqual(0);
      expect(geometry!.popoverLeft).toBeGreaterThanOrEqual(0);
      expect(geometry!.popoverRight).toBeLessThanOrEqual(width);
      expect(geometry!.popoverTop).toBeGreaterThanOrEqual(0);
      expect(geometry!.popoverBottom).toBeLessThanOrEqual(height);
    }

    await page.keyboard.press("Escape");
    await expect(page.locator('[data-change-note-popover="true"]')).toHaveCount(0);
  }

  expect(pageErrors).toEqual([]);
});

test("replaces a pinned inline note when navigating via Focus inline note or Alt+Shift+N, and moves focus into already-open Explain changes on Resulting behavior", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.setViewportSize({ width: 1440, height: 900 });
  await openTsCourseAndChapter(page, /Exercise 8: Assemble the End-to-End Async Data Pipeline/);

  const toggle = page.getByTestId("explain-changes-toggle");
  await toggle.click();
  const index = page.getByTestId("explain-changes-index");
  await expect(index).toBeVisible();

  await index.getByTestId("explain-change-item-pipeline-imports").click();
  const pipelineEditorInput = page.getByRole("textbox", { name: "Edit src/pipeline.ts" });
  await expect(pipelineEditorInput).toBeAttached();

  const importsMarker = page.getByTestId("change-note-marker-pipeline-imports");
  const stageMarker = page.getByTestId("change-note-marker-pipeline-stage-order");
  const importsPopover = page.getByTestId("change-note-popover-pipeline-imports");
  const stagePopover = page.getByTestId("change-note-popover-pipeline-stage-order");

  // 1. With pipeline-imports pinned, Focus inline note from Explain changes opens pipeline-stage-order
  await importsMarker.click();
  await expect(importsMarker).toHaveAttribute("aria-pressed", "true");
  await expect(importsMarker).toHaveAttribute("aria-expanded", "true");
  await expect(importsPopover).toBeVisible();

  await index.getByTestId("explain-change-item-pipeline-stage-order").click();
  await index.getByTestId("explain-changes-focus-inline").click();
  await expect(stageMarker).toBeFocused();
  await expect(stageMarker).toHaveAttribute("aria-expanded", "true");
  await expect(stagePopover).toBeVisible();
  await expect(importsMarker).toHaveAttribute("aria-expanded", "false");
  await expect(importsMarker).toHaveAttribute("aria-pressed", "false");
  await expect(importsPopover).toHaveCount(0);

  await page.keyboard.press("Escape");
  await expect(stagePopover).toHaveCount(0);
  await expect(pipelineEditorInput).toBeFocused();

  // 2. With pipeline-imports pinned, moving cursor to line 10 and pressing Alt+Shift+N opens pipeline-stage-order
  await importsMarker.click();
  await expect(importsMarker).toHaveAttribute("aria-pressed", "true");
  await expect(importsPopover).toBeVisible();

  const line10 = page
    .locator(".workspace-text-editor .monaco-editor .view-lines .view-line")
    .filter({ hasText: "void raw;" })
    .first();
  await line10.click({ position: { x: 16, y: 8 } });
  await expect(pipelineEditorInput).toBeFocused();
  await expect(importsPopover).toBeVisible();

  await page.keyboard.press("Alt+Shift+KeyN");
  await expect(stageMarker).toBeFocused();
  await expect(stageMarker).toHaveAttribute("aria-expanded", "true");
  await expect(stagePopover).toBeVisible();
  await expect(importsMarker).toHaveAttribute("aria-expanded", "false");
  await expect(importsMarker).toHaveAttribute("aria-pressed", "false");
  await expect(importsPopover).toHaveCount(0);

  await page.keyboard.press("Escape");
  await expect(stagePopover).toHaveCount(0);
  await expect(pipelineEditorInput).toBeFocused();

  // 3. With Explain changes already open, clicking Resulting behavior moves focus into the index and Escape closes it
  await expect(index).toBeVisible();
  await importsMarker.click();
  await expect(importsPopover).toBeVisible();
  await page.getByTestId("change-note-open-index-pipeline-imports").click();
  await expect(importsPopover).toHaveCount(0);
  await expect(index).toBeVisible();
  await expect(index.getByTestId("explain-change-item-pipeline-imports")).toHaveAttribute(
    "aria-current",
    "true"
  );
  await expect(index.getByTestId("explain-change-item-pipeline-imports")).toBeFocused();

  const focusInsideIndex = await page.evaluate(() => {
    const panel = document.querySelector<HTMLElement>(".change-explanation-index");
    return Boolean(panel && panel.contains(document.activeElement));
  });
  expect(focusInsideIndex).toBe(true);

  await page.keyboard.press("Escape");
  await expect(index).toHaveCount(0);
  await expect(toggle).toBeFocused();

  expect(pageErrors).toEqual([]);
});

test("clears a pinned inline note when Tab moves keyboard focus to a sibling marker", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.setViewportSize({ width: 1440, height: 900 });
  await openTsCourseAndChapter(page, /Exercise 8: Assemble the End-to-End Async Data Pipeline/);

  await page.getByTestId("explain-changes-toggle").click();
  const index = page.getByTestId("explain-changes-index");
  await expect(index).toBeVisible();

  await index.getByTestId("explain-change-item-pipeline-stage-order").click();
  const pipelineEditorInput = page.getByRole("textbox", { name: "Edit src/pipeline.ts" });
  await expect(pipelineEditorInput).toBeAttached();

  const stageMarker = page.getByTestId("change-note-marker-pipeline-stage-order");
  const tiebreakMarker = page.getByTestId("change-note-marker-pipeline-top-category-tiebreak");
  const stagePopover = page.getByTestId("change-note-popover-pipeline-stage-order");
  const tiebreakPopover = page.getByTestId("change-note-popover-pipeline-top-category-tiebreak");

  // Focus inline note on pipeline-stage-order and pin it with Enter
  await index.getByTestId("explain-changes-focus-inline").click();
  await expect(stageMarker).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(stageMarker).toHaveAttribute("aria-pressed", "true");
  await expect(stageMarker).toHaveAttribute("aria-expanded", "true");
  await expect(stagePopover).toBeVisible();

  // Tabbing inside the pinned popover and back to the same marker keeps it pinned
  await page.keyboard.press("Tab");
  await expect(stagePopover.getByRole("button", { name: "Dismiss note" })).toBeFocused();
  await expect(stageMarker).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Shift+Tab");
  await expect(stageMarker).toBeFocused();
  await expect(stageMarker).toHaveAttribute("aria-pressed", "true");
  await expect(stagePopover).toBeVisible();

  // Tab forward through the pinned popover actions onto sibling marker pipeline-top-category-tiebreak
  await page.keyboard.press("Tab");
  await expect(stagePopover.getByRole("button", { name: "Dismiss note" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByTestId("change-note-open-index-pipeline-stage-order")).toBeFocused();
  await page.keyboard.press("Tab");

  await expect(tiebreakMarker).toBeFocused();
  await expect(tiebreakMarker).toHaveAttribute("aria-expanded", "true");
  await expect(tiebreakPopover).toBeVisible();
  await expect(stageMarker).toHaveAttribute("aria-pressed", "false");
  await expect(stageMarker).toHaveAttribute("aria-expanded", "false");
  await expect(stagePopover).toHaveCount(0);

  await page.keyboard.press("Escape");
  await expect(tiebreakPopover).toHaveCount(0);
  await expect(pipelineEditorInput).toBeFocused();

  expect(pageErrors).toEqual([]);
});
