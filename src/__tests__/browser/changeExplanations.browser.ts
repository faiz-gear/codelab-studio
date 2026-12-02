import { expect, test, type Page } from "@playwright/test";

async function openTsCourseAndChapter(page: Page, chapterPattern: RegExp, query = "") {
  await page.goto(`/src/__tests__/browser/workspace.html${query}`);
  const grid = page.getByTestId("course-grid");
  await grid.getByRole("button", { name: /TypeScript Data Pipeline Lab/ }).click();
  await page.getByRole("button", { name: "Choose Workspace" }).click();
  await expect(page.getByTestId("guided-exercise-header")).toBeVisible();

  if (!chapterPattern.test("练习 1：成年用户筛选与不可变映射")) {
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
  await openTsCourseAndChapter(page, /练习 8：组装端到端异步数据流水线/);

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
    "相同 id 仅保留时间戳最大"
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
  await expect(dedupPopover).not.toContainText("相同 id 仅保留时间戳最大");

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
  await openTsCourseAndChapter(page, /练习 1：成年用户筛选与不可变映射/);

  // Guided Exercise 1 keeps a single inline marker while exposing on-demand Explain changes
  await expect(page.getByTestId("guided-note-marker")).toBeVisible();
  await expect(page.getByTestId("change-note-marker-filter-adults-immutable")).toHaveCount(0);
  await expect(page.getByTestId("explain-changes-count")).toHaveText("1");

  await page.getByTestId("explain-changes-toggle").click();
  const index = page.getByTestId("explain-changes-index");
  await expect(index).toBeVisible();
  await expect(index.getByTestId("explain-changes-resulting-behavior")).toContainText(
    "18 岁计为成年"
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
  await openTsCourseAndChapter(page, /练习 8：组装端到端异步数据流水线/, "?language-server");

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
    .getByRole("button", { name: /练习 2：原始事件清洗与字段归一化/ })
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
  await openTsCourseAndChapter(page, /练习 8：组装端到端异步数据流水线/);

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
