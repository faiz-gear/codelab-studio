import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { App } from "../App";
import { DEFAULT_SETTINGS, type CheckResult, type LearningProgress } from "../core/contracts";
import {
  mapReferenceRangeToWorkspace,
  selectGuidedDiffs,
} from "../workspace/referenceRange";
import {
  BUILTIN_TS_EX1_SOLUTION,
  BUILTIN_TS_EX1_STARTER,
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
  await screen.findByTestId("guided-exercise-header");
  return { client, user };
}

describe("Guided Exercise 1 Workspace seam", () => {
  it("opens target file with Find -> Edit -> Verify strip, supports What / Why hover/click/keyboard + Escape focus return, verifies fail -> return -> pass -> persisted progress, and exposes Workspace tools on demand", async () => {
    const { client, user } = await openGuidedTsWorkspace(true);

    // Focused guided layout: compact objective strip visible, manual & secondary toolbar hidden
    const workbench = screen.getByTestId("course-workbench");
    expect(workbench).toHaveAttribute("data-guided", "true");
    expect(screen.getByTestId("manual-pane")).toHaveAttribute("hidden");
    expect(screen.queryByRole("button", { name: "Files" })).not.toBeInTheDocument();

    const strip = screen.getByTestId("guided-objective-strip");
    expect(within(strip).getByRole("button", { name: /Find/ })).toBeInTheDocument();
    expect(within(strip).getByRole("button", { name: /Edit/ })).toBeInTheDocument();
    expect(within(strip).getByRole("button", { name: /Verify/ })).toBeInTheDocument();

    // Target file auto-opened and mapped to L5-L6
    const editor = await screen.findByRole("textbox", { name: "Edit src/filter.ts" });
    expect(editor).toHaveValue(BUILTIN_TS_EX1_STARTER);
    await waitFor(() =>
      expect(screen.getByTestId("guided-exercise-header")).toHaveTextContent("L5–L6")
    );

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

    // Wrong edit (age > 18 misses boundary 18) -> Verify runs through existing runChecks seam
    const wrongEdit = BUILTIN_TS_EX1_STARTER.replace(
      "return users.map((user) => user.name);",
      "return users.filter((user) => user.age > 18).map((user) => user.name);"
    );
    fireEvent.change(editor, { target: { value: wrongEdit } });
    await user.click(screen.getByTestId("guided-verify-button"));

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

    const failureDetails = await screen.findByTestId("guided-failure-details");
    expect(within(failureDetails).getByText("Expected")).toBeInTheDocument();
    expect(within(failureDetails).getByText("[\"阿明\"]")).toBeInTheDocument();
    expect(within(failureDetails).getByText("[]")).toBeInTheDocument();
    // Redundant missingOrFailed summary is suppressed when detailed assertion diff is present
    expect(within(failureDetails).queryByText("missingOrFailed")).not.toBeInTheDocument();

    // Direct return path back to the target edit
    await user.click(screen.getByRole("button", { name: "Return to target edit" }));
    expect(editor).toHaveFocus();

    // Passing retry edit -> Verify again -> Exercise 1 completes and updates progress
    const passingEdit = BUILTIN_TS_EX1_STARTER.replace(
      "return users.map((user) => user.name);",
      "return users.filter((user) => user.age >= 18).map((user) => user.name);"
    );
    fireEvent.change(editor, { target: { value: passingEdit } });
    await user.click(screen.getByTestId("guided-verify-button"));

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

    expect(await screen.findByRole("heading", { name: "Exercise complete" })).toBeInTheDocument();
    expect(screen.getByTestId("guided-completed-badge")).toHaveTextContent("Completed");
    expect(screen.getByTestId("guided-progress-counter")).toHaveTextContent("1 / 8");

    // Secondary Workspace tools remain accessible on demand
    await user.click(screen.getByTestId("guided-tools-toggle"));
    expect(screen.getByRole("button", { name: "Files" })).toBeVisible();
    expect(screen.getByRole("button", { name: "View reference hints and diff" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Export learning record" })).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Full manual" }));
    expect(screen.getByTestId("manual-pane")).not.toHaveAttribute("hidden");

    // Switching to unguided Exercise 2 preserves normal 3-step manual & Run checks flow
    await user.click(screen.getByTestId("guided-exercise-header").querySelector('[aria-label="Next Chapter"]')!);
    expect(screen.queryByTestId("guided-exercise-header")).not.toBeInTheDocument();
    expect(screen.getByTestId("manual-pane")).not.toHaveAttribute("hidden");
    expect(screen.getByRole("button", { name: "Run checks" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Files" })).toBeInTheDocument();
  });

  it("works cleanly even when no Reference Solution snapshot is available for the guided target", async () => {
    await openGuidedTsWorkspace(false);
    expect(await screen.findByRole("textbox", { name: "Edit src/filter.ts" })).toHaveValue(
      BUILTIN_TS_EX1_STARTER
    );
    expect(screen.getByTestId("guided-exercise-header")).toHaveTextContent("L4");
    expect(screen.getByTestId("guided-note-marker")).toBeInTheDocument();
  });
});
