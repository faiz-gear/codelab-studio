import { expect, test } from "@playwright/test";

test("Workshop bottom dual-tab pane: defaults to Checks, runs checks via Cmd/Ctrl+Enter inside real Monaco without inserting newline, shows Next exercise / Back to Home, and syncs SelfChecks", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/src/__tests__/browser/workspace.html");

  await page.getByRole("button", { name: "Start", exact: true }).click();

  const bottomPane = page.getByTestId("workshop-bottom-pane");
  const checksTab = bottomPane.getByRole("tab", { name: /Check results/ });
  const terminalTab = bottomPane.getByRole("tab", { name: /Terminal/ });
  await expect(checksTab).toHaveAttribute("aria-selected", "true");
  await expect(terminalTab).toHaveAttribute("aria-selected", "false");

  // Pure self-check ex-0 shows disabled Mark complete while unbound
  await expect(bottomPane.getByRole("button", { name: "Mark complete" })).toBeDisabled();

  // Bind workspace -> ex-0 SelfCheck syncs bidirectionally between bottom Checks and right Instructions
  await page.getByRole("button", { name: "Choose Workspace" }).click();
  const resultsPanel = page.getByRole("tabpanel", { name: /Check results/ });
  const manualPane = page.getByTestId("manual-pane");
  const bottomSelfCheck = resultsPanel.getByRole("checkbox").first();
  const rightSelfCheck = manualPane.getByRole("checkbox").first();

  await expect(bottomSelfCheck).not.toBeChecked();
  await expect(rightSelfCheck).not.toBeChecked();
  await bottomSelfCheck.click();
  await expect(bottomSelfCheck).toBeChecked();
  await expect(rightSelfCheck).toBeChecked();

  // Mark ex-0 complete -> displays Completed + Next exercise -> click navigates to ex-1
  await bottomPane.getByRole("button", { name: "Mark complete" }).click();
  await expect(bottomPane.locator(".verification-completed")).toHaveText("Completed");
  await bottomPane.getByTestId("bottom-next-exercise").click();
  await expect(
    page.getByRole("heading", { level: 2, name: /Exercise 1/ })
  ).toBeVisible();

  // Open main.go in real Monaco and press ControlOrMeta+Enter while focused in Monaco -> runs checks without adding newline
  await page.getByRole("button", { name: "Files", exact: true }).click();
  await page.getByRole("navigation", { name: "Files" }).getByRole("button", { name: "main.go", exact: true }).click();
  const firstLine = page.locator(".workspace-text-editor .monaco-editor .view-line").first();
  await expect(firstLine).toHaveText("package main");
  await firstLine.click();
  await page.keyboard.press("End");
  await page.keyboard.press("ControlOrMeta+Enter");

  // Primary CTA enters running state ("Checking…") and Monaco line count remains unchanged (no extra newline inserted)
  await expect(bottomPane.getByRole("button", { name: "Checking…" })).toBeDisabled();
  const savedContent = await page.evaluate(() => window.workspaceSmoke.readMainFile());
  expect(savedContent).toBe("package main\n");

  // Emit passing progress on last chapter (ex-1) -> shows Back to Home shortcut and returns to Camp Home
  await page.evaluate(() =>
    window.workspaceSmoke.setCheckProgress({
      workspaceId: 1,
      completedExercises: 2,
      totalExercises: 10,
      runningChapterId: null,
      chapters: {
        "ex-1": {
          completionState: "completed",
          selfChecks: {},
          lastCheckResults: [
            {
              checkId: "v1",
              status: "passed",
              durationMs: 19,
              diffs: [],
              rawOutput: "200 OK",
              testCases: [],
              error: null,
            },
          ],
        },
      },
    })
  );

  await expect(resultsPanel.getByText("19 ms")).toBeVisible();
  await expect(bottomPane.getByTestId("bottom-next-exercise")).toHaveCount(0);
  await bottomPane.getByTestId("bottom-back-home").click();
  await expect(page.getByTestId("camp-home")).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test("auto-switches to Terminal on Managed Daemon start, keeps live & stale indicators on Checks tab, and preserves zero overflow at 1440x900 and 1024x720 in en-US and zh-CN", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/src/__tests__/browser/workspace.html");
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await page.getByRole("button", { name: "Choose Workspace" }).click();
  await page.getByRole("button", { name: "Next Chapter" }).click();

  const bottomPane = page.getByTestId("workshop-bottom-pane");
  const checksTab = bottomPane.getByRole("tab", { name: /Check results/ });
  const terminalTab = bottomPane.getByRole("tab", { name: /Terminal/ });
  await expect(checksTab).toHaveAttribute("aria-selected", "true");

  // Start Managed Daemon -> auto-switches to Terminal tab with xterm visible
  await page.getByTestId("command-block-ex-1:cmd-1").getByRole("button", { name: "Run command" }).click();
  await expect(terminalTab).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tab", { name: /Managed Daemon 1/ })).toBeVisible();

  // Switch back to Checks -> Terminal tab shows live green running dot
  await checksTab.click();
  await expect(terminalTab).toHaveAttribute("data-daemon-status", "running");
  await expect(terminalTab.getByTestId("terminal-tab-daemon-running")).toBeVisible();

  // Edit & save main.go in Monaco -> Terminal tab shows stale-source reminder
  await page.getByRole("button", { name: "Files", exact: true }).click();
  await page.getByRole("navigation", { name: "Files" }).getByRole("button", { name: "main.go", exact: true }).click();
  const firstLine = page.locator(".workspace-text-editor .monaco-editor .view-line").first();
  await firstLine.click();
  await page.keyboard.press("End");
  await page.keyboard.type(" // stale-trigger");
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.getByText("All changes saved")).toBeVisible();

  await expect(terminalTab).toHaveAttribute("data-daemon-status", "stale");
  await expect(terminalTab.getByTestId("terminal-tab-daemon-stale")).toBeVisible();

  // Switch to Terminal -> stale notice visible; click Restart -> returns to live running
  await terminalTab.click();
  await expect(page.getByTestId("terminal-daemon-stale-notice")).toBeVisible();
  await page.getByRole("button", { name: "Restart" }).click();
  await expect(terminalTab).toHaveAttribute("data-daemon-status", "running");
  await expect(page.getByTestId("terminal-daemon-stale-notice")).toHaveCount(0);

  // Verify zero horizontal overflow & zero native <select> across 1440x900 and 1024x720 in en-US and zh-CN
  await expect(page.locator("select")).toHaveCount(0);
  for (const locale of ["en-US", "zh-CN"] as const) {
    await page.evaluate((loc) => window.workspaceSmoke.setLocale(loc), locale);
    for (const vp of [
      { width: 1440, height: 900 },
      { width: 1024, height: 720 },
    ]) {
      await page.setViewportSize(vp);
      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);
    }
  }

  expect(pageErrors).toEqual([]);
});
