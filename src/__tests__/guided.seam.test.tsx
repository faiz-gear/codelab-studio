import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { App } from "../App";
import { getFocusableElements, trapFocusOnTab } from "../components/focusTrap";
import { DEFAULT_SETTINGS, type CheckResult, type LearningProgress } from "../core/contracts";
import {
  mapReferenceRangeToWorkspace,
  selectGuidedDiffs,
} from "../workspace/referenceRange";
import {
  BUILTIN_TS_EX1_SOLUTION,
  BUILTIN_TS_EX1_STARTER,
  createBuiltinTsCourseFixture,
  FakeCoreClient,
} from "./fakeCoreClient";

beforeEach(() => localStorage.clear());

describe("referenceRange helpers", () => {
  it("maps Reference Solution line 4 to Starter lines 5-6 with editable anchor line 6, and tracks matched edits", () => {
    const starterMap = mapReferenceRangeToWorkspace(
      BUILTIN_TS_EX1_STARTER,
      BUILTIN_TS_EX1_SOLUTION,
      { file: "src/filter.ts", startLine: 4, endLine: 4 }
    );
    expect(starterMap).toEqual({
      startLine: 5,
      endLine: 6,
      anchorLine: 6,
      overlapsDiff: true,
    });

    const matchedWithComments = BUILTIN_TS_EX1_STARTER.replace(
      "return users.map((user) => user.name);",
      "return users.filter((user) => user.age >= 18).map((user) => user.name);"
    );
    expect(
      mapReferenceRangeToWorkspace(matchedWithComments, BUILTIN_TS_EX1_SOLUTION, {
        file: "src/filter.ts",
        startLine: 4,
        endLine: 4,
      })
    ).toEqual({
      startLine: 6,
      endLine: 6,
      anchorLine: 6,
      overlapsDiff: false,
    });

    expect(
      mapReferenceRangeToWorkspace(BUILTIN_TS_EX1_SOLUTION, BUILTIN_TS_EX1_SOLUTION, {
        file: "src/filter.ts",
        startLine: 4,
        endLine: 4,
      })
    ).toEqual({
      startLine: 4,
      endLine: 4,
      anchorLine: 4,
      overlapsDiff: false,
    });

    // Absent Reference Solution falls back gracefully to clamped target lines
    expect(
      mapReferenceRangeToWorkspace(BUILTIN_TS_EX1_STARTER, null, {
        file: "src/filter.ts",
        startLine: 4,
        endLine: 4,
      })
    ).toEqual({
      startLine: 4,
      endLine: 4,
      anchorLine: 4,
      overlapsDiff: false,
    });
  });

  it("prioritizes detailed assertion diffs over redundant missingOrFailed summaries while preserving genuinely missing required tests", () => {
    const result: CheckResult = {
      checkId: "v1",
      status: "failed",
      durationMs: 22,
      diffs: [
        { label: "treats age 18 as an adult", expected: "pass", actual: "missingOrFailed" },
        { label: "deleted required test", expected: "pass", actual: "missingOrFailed" },
        {
          label: "filter > treats age 18 as an adult",
          expected: "[\n  '阿明'\n]",
          actual: "[]",
        },
      ],
      rawOutput: "",
      testCases: [],
      error: null,
    };
    expect(selectGuidedDiffs(result)).toEqual([
      {
        label: "filter > treats age 18 as an adult",
        expected: "[\n  '阿明'\n]",
        actual: "[]",
      },
      { label: "deleted required test", expected: "pass", actual: "missingOrFailed" },
    ]);
  });

  it("unions overlapping diff hunks with unchanged target lines for multi-line ReferenceCodeRange", () => {
    const reference = [
      "export function run() {",
      "  const a = 1;",
      "  const b = 2;",
      "  return a + b;",
      "}",
      "",
    ].join("\n");
    const target = { file: "src/pipeline.ts", startLine: 2, endLine: 4 };

    // Case A: inserted comment inside multi-line target (2..=4) -> workspace 2..=5
    const insertedComment = [
      "export function run() {",
      "  const a = 1;",
      "  // learner comment inside target",
      "  const b = 2;",
      "  return a + b;",
      "}",
      "",
    ].join("\n");
    expect(mapReferenceRangeToWorkspace(insertedComment, reference, target)).toEqual({
      startLine: 2,
      endLine: 5,
      anchorLine: 2,
      overlapsDiff: true,
    });

    // Case B: partial edit of only line 3 while lines 2 and 4 still match -> workspace 2..=4
    const partialEdit = [
      "export function run() {",
      "  const a = 1;",
      "  const b = 99;",
      "  return a + b;",
      "}",
      "",
    ].join("\n");
    expect(mapReferenceRangeToWorkspace(partialEdit, reference, target)).toEqual({
      startLine: 2,
      endLine: 4,
      anchorLine: 2,
      overlapsDiff: true,
    });

    // Pure deletion of line 4 preserves remaining matched target lines (2..=3) without spilling to line 4 (`}`)
    const deletedLastTargetLine = [
      "export function run() {",
      "  const a = 1;",
      "  const b = 2;",
      "}",
      "",
    ].join("\n");
    expect(mapReferenceRangeToWorkspace(deletedLastTargetLine, reference, target)).toEqual({
      startLine: 2,
      endLine: 3,
      anchorLine: 2,
      overlapsDiff: true,
    });
  });

  it("focusTrap ignores hidden containers and does not trap Tab", () => {
    const wrapper = document.createElement("div");
    wrapper.style.display = "none";
    const button = document.createElement("button");
    button.textContent = "Hidden";
    wrapper.appendChild(button);
    document.body.appendChild(wrapper);
    try {
      expect(getFocusableElements(wrapper)).toEqual([]);
      const tabEvent = new KeyboardEvent("keydown", { key: "Tab", cancelable: true });
      trapFocusOnTab(wrapper, tabEvent);
      expect(tabEvent.defaultPrevented).toBe(false);
    } finally {
      wrapper.remove();
    }
  });
});

async function openGuidedTsWorkspace(withSolution = true) {
  const client = new FakeCoreClient({
    settings: { ...DEFAULT_SETTINGS, locale: "en-US" },
    pickedPaths: { workspaceDir: "/work/ts-guided" },
    chapterSolutions: withSolution
      ? { "ex-1": { "src/filter.ts": BUILTIN_TS_EX1_SOLUTION } }
      : {},
  });
  client.writeDiskFile("/work/ts-guided", "src/filter.ts", BUILTIN_TS_EX1_STARTER);
  client.writeDiskFile("/work/ts-guided", "src/normalize.ts", "export function normalizeEvents() { return []; }\n");
  const user = userEvent.setup();
  render(<App client={client} />);

  const courseGrid = await screen.findByTestId("course-grid");
  await user.click(within(courseGrid).getByRole("button", { name: /TypeScript Data Pipeline Lab/ }));
  await user.click(await screen.findByRole("button", { name: "Choose Workspace" }));
  await screen.findByRole("textbox", { name: "Edit src/filter.ts" });
  return { client, user };
}

describe("Guided Exercise 1 Workspace seam (Unified 3-Column Workshop)", () => {
  it("keeps the full B 3-column layout visible with inline What / Why note, one-click target focus, unified bottom verification fail -> return -> pass -> persisted progress, and smooth switch to unguided Exercise 2", async () => {
    const { client, user } = await openGuidedTsWorkspace(true);

    // Unified B 3-column layout: Left Rail, right Instructions pane, and bottom Checks/Terminal pane ALL remain visible
    const workbench = screen.getByTestId("course-workbench");
    expect(workbench).toHaveAttribute("data-guided", "true");
    expect(screen.queryByTestId("guided-exercise-header")).not.toBeInTheDocument();
    expect(screen.queryByTestId("guided-check-panel")).not.toBeInTheDocument();
    expect(screen.getByTestId("workshop-left-rail")).not.toHaveAttribute("hidden");
    expect(screen.getByTestId("manual-pane")).not.toHaveAttribute("hidden");
    expect(screen.getByTestId("workshop-bottom-pane")).toBeVisible();
    expect(screen.getByRole("button", { name: "New file" })).toBeVisible();

    // Target file auto-opened and mapped to L5-L6 with one-click target jump pill
    const editor = await screen.findByRole("textbox", { name: "Edit src/filter.ts" });
    expect(editor).toHaveValue(BUILTIN_TS_EX1_STARTER);
    const targetPill = await screen.findByTestId("guided-target-pill");
    await waitFor(() => expect(targetPill).toHaveTextContent("L5–L6"));

    // Inline What / Why author note: hover, click (pin), keyboard focus, Escape dismissal + focus return
    const marker = screen.getByTestId("guided-note-marker");
    expect(screen.queryByTestId("guided-note-popover")).not.toBeInTheDocument();

    await user.hover(marker);
    expect(screen.getByTestId("guided-note-popover")).toHaveTextContent("user.age >= 18");
    await user.unhover(marker);
    expect(screen.queryByTestId("guided-note-popover")).not.toBeInTheDocument();

    await user.click(marker);
    expect(marker).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("guided-note-popover")).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.queryByTestId("guided-note-popover")).not.toBeInTheDocument();
    expect(editor).toHaveFocus();

    // Keyboard focus opens note without hard focus trap
    act(() => marker.focus());
    expect(screen.getByTestId("guided-note-popover")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByTestId("guided-note-popover")).not.toBeInTheDocument();
    expect(editor).toHaveFocus();

    // Even when a real editor selection opens SelectionAskPill, Escape still dismisses focused What / Why
    fireEvent.select(editor, { target: { selectionStart: 0, selectionEnd: 12 } });
    await screen.findByTestId("selection-ask-pill");
    act(() => marker.focus());
    expect(screen.getByTestId("guided-note-popover")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByTestId("guided-note-popover")).not.toBeInTheDocument();
    expect(screen.queryByTestId("selection-ask-pill")).not.toBeInTheDocument();
    expect(editor).toHaveFocus();
    // Regression: keyup(Escape) on the refocused fallback textarea must not re-open SelectionAskPill after the 35ms debounce
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 60));
    });
    expect(screen.queryByTestId("selection-ask-pill")).not.toBeInTheDocument();

    // Wrong edit (age > 18 misses boundary 18) -> Run checks via unified WorkshopBottomPane
    const wrongEdit = BUILTIN_TS_EX1_STARTER.replace(
      "return users.map((user) => user.name);",
      "return users.filter((user) => user.age > 18).map((user) => user.name);"
    );
    fireEvent.change(editor, { target: { value: wrongEdit } });
    await user.click(screen.getByTestId("bottom-primary-action"));

    const firstRun = client.commandLog.find((c) => c.type === "runChecks");
    expect(firstRun).toBeDefined();
    expect(firstRun?.type === "runChecks" && firstRun.payload).toMatchObject({
      chapterId: "ex-1",
      drafts: [{ path: "src/filter.ts", text: wrongEdit }],
    });

    const failedProgress: LearningProgress = {
      workspaceId: client.progress!.workspaceId,
      completedExercises: 0,
      totalExercises: 8,
      runningChapterId: null,
      chapters: {
        "ex-1": {
          completionState: "in_progress",
          selfChecks: {},
          lastCheckResults: [
            {
              checkId: "v1",
              status: "failed",
              durationMs: 28,
              diffs: [
                {
                  label: "treats age 18 as an adult",
                  expected: "pass",
                  actual: "missingOrFailed",
                },
                {
                  label: "filter > treats age 18 as an adult",
                  expected: "[\"阿明\"]",
                  actual: "[]",
                },
              ],
              rawOutput: "AssertionError: treats age 18 as an adult",
              testCases: [
                {
                  name: "filter > filters underage users and returns names only",
                  status: "passed",
                  durationMs: 3,
                  output: "",
                },
                {
                  name: "filter > treats age 18 as an adult",
                  status: "failed",
                  durationMs: 4,
                  output: "Expected: [\"阿明\"]\nReceived: []",
                },
              ],
              error: null,
            },
          ],
        },
      },
    };
    act(() => client.emitEvent({ type: "progressUpdated", payload: failedProgress }));

    const bottomPane = screen.getByTestId("workshop-bottom-pane");
    expect(within(bottomPane).getByText("Expected")).toBeInTheDocument();
    expect(within(bottomPane).getByText("[\"阿明\"]")).toBeInTheDocument();
    expect(within(bottomPane).getByText("[]")).toBeInTheDocument();
    // Redundant missingOrFailed summary is suppressed when detailed assertion diff is present
    expect(within(bottomPane).queryByText("missingOrFailed")).not.toBeInTheDocument();

    // Direct one-click return path back to the target edit
    await user.click(targetPill);
    expect(editor).toHaveFocus();

    // Passing retry edit -> Run checks again -> Exercise 1 completes and updates progress
    const passingEdit = BUILTIN_TS_EX1_STARTER.replace(
      "return users.map((user) => user.name);",
      "return users.filter((user) => user.age >= 18).map((user) => user.name);"
    );
    fireEvent.change(editor, { target: { value: passingEdit } });
    await user.click(screen.getByTestId("bottom-primary-action"));

    const passedProgress: LearningProgress = {
      workspaceId: client.progress!.workspaceId,
      completedExercises: 1,
      totalExercises: 8,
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
              rawOutput: "3 pass",
              testCases: [
                {
                  name: "filter > filters underage users and returns names only",
                  status: "passed",
                  durationMs: 3,
                  output: "",
                },
                {
                  name: "filter > treats age 18 as an adult",
                  status: "passed",
                  durationMs: 2,
                  output: "",
                },
                {
                  name: "filter > returns empty array without mutating input",
                  status: "passed",
                  durationMs: 2,
                  output: "",
                },
              ],
              error: null,
            },
          ],
        },
      },
    };
    act(() => client.emitEvent({ type: "progressUpdated", payload: passedProgress }));

    expect(await within(bottomPane).findByText("Completed")).toBeInTheDocument();
    expect(screen.getByTestId("workshop-progress-track")).toHaveTextContent("1 / 8");
    expect(screen.getByRole("button", { name: "Files" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Export learning record" })).toBeVisible();

    // Switching to unguided Exercise 2 via persistent Left Rail keeps the exact same 3-column skeleton
    await user.click(
      within(screen.getByTestId("workshop-chapter-list")).getByRole("button", {
        name: /Exercise 2: Raw Event Cleaning & Field Normalization/,
      })
    );
    expect(screen.queryByTestId("guided-target-pill")).not.toBeInTheDocument();
    expect(screen.getByTestId("manual-pane")).not.toHaveAttribute("hidden");
    expect(screen.getByTestId("workshop-bottom-pane")).toBeVisible();
    expect(screen.getByRole("button", { name: /Run checks/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Files" })).toBeInTheDocument();
  });

  it("works cleanly even when no Reference Solution snapshot is available for the guided target", async () => {
    await openGuidedTsWorkspace(false);
    expect(await screen.findByRole("textbox", { name: "Edit src/filter.ts" })).toHaveValue(
      BUILTIN_TS_EX1_STARTER
    );
    expect(screen.getByTestId("guided-target-pill")).toHaveTextContent("L4");
    expect(screen.getByTestId("guided-note-marker")).toBeInTheDocument();
    expect(screen.getByTestId("manual-pane")).not.toHaveAttribute("hidden");
  });

  it("does not report Completed when checks pass partially while required Self-Checks remain unchecked in unified WorkshopBottomPane", async () => {
    const courseWithSelfCheck = createBuiltinTsCourseFixture("en-US");
    courseWithSelfCheck.chapters[0].threeStep!.step3Checks.push({
      id: "self-1",
      title: "Confirm input array is not mutated",
      kind: "selfCheck",
      required: true,
      cwd: null,
      command: null,
      method: null,
      url: null,
      timeoutSec: null,
    });

    const client = new FakeCoreClient({
      settings: { ...DEFAULT_SETTINGS, locale: "en-US" },
      builtinCourses: [courseWithSelfCheck],
      pickedPaths: { workspaceDir: "/work/ts-partial" },
      chapterSolutions: { "ex-1": { "src/filter.ts": BUILTIN_TS_EX1_SOLUTION } },
    });
    client.writeDiskFile("/work/ts-partial", "src/filter.ts", BUILTIN_TS_EX1_STARTER);
    const user = userEvent.setup();
    render(<App client={client} />);

    const courseGrid = await screen.findByTestId("course-grid");
    await user.click(await within(courseGrid).findByRole("button", { name: /TypeScript Data Pipeline Lab/ }));
    await user.click(await screen.findByRole("button", { name: "Choose Workspace" }));
    await screen.findByRole("textbox", { name: "Edit src/filter.ts" });
    const bottomPane = screen.getByTestId("workshop-bottom-pane");

    // Case 1: Automated check passed, but required self_check is unchecked -> completionState stays "in_progress" (0 / 8)
    const partialSelfCheckProgress: LearningProgress = {
      workspaceId: client.progress!.workspaceId,
      completedExercises: 0,
      totalExercises: 8,
      runningChapterId: null,
      chapters: {
        "ex-1": {
          completionState: "in_progress",
          selfChecks: {},
          lastCheckResults: [
            {
              checkId: "v1",
              status: "passed",
              durationMs: 18,
              diffs: [],
              rawOutput: "3 pass",
              testCases: [
                { name: "filter > passes", status: "passed", durationMs: 4, output: "" },
              ],
              error: null,
            },
          ],
        },
      },
    };
    act(() => client.emitEvent({ type: "progressUpdated", payload: partialSelfCheckProgress }));

    expect(within(bottomPane).queryByText("Completed")).not.toBeInTheDocument();
    expect(screen.getByTestId("bottom-self-check-gate-note")).toBeVisible();
    expect(bottomPane).toHaveAttribute("data-check", "idle");

    // Completing the required Self-Check dispatches setSelfCheck; once core marks completed, Completed badge shows
    const selfCheckBox = within(screen.getByTestId("bottom-self-checks")).getByRole("checkbox", {
      name: "Confirm input array is not mutated",
    });
    await user.click(selfCheckBox);
    expect(
      client.commandLog.some(
        (cmd) =>
          cmd.type === "setSelfCheck" &&
          cmd.payload.chapterId === "ex-1" &&
          cmd.payload.checkId === "self-1" &&
          cmd.payload.checked === true
      )
    ).toBe(true);

    act(() =>
      client.emitEvent({
        type: "progressUpdated",
        payload: {
          ...partialSelfCheckProgress,
          completedExercises: 1,
          chapters: {
            "ex-1": {
              ...partialSelfCheckProgress.chapters["ex-1"],
              completionState: "completed",
              selfChecks: { "self-1": true },
            },
          },
        },
      })
    );

    expect(await within(bottomPane).findByText("Completed")).toBeInTheDocument();
    expect(bottomPane).toHaveAttribute("data-check", "passed");
    expect(screen.getByTestId("workshop-progress-track")).toHaveTextContent("1 / 8");
  });
});
