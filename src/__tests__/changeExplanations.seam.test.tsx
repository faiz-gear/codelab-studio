import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { App } from "../App";
import {
  DEFAULT_SETTINGS,
  type ChangeExplanation,
  type WorkspaceComparison,
} from "../core/contracts";
import {
  groupChangeExplanationsByFile,
  isCoveredByGuidedTarget,
  resolveActiveChangeExplanations,
} from "../workspace/changeExplanations";
import { mapReferenceRangeToWorkspace } from "../workspace/referenceRange";
import {
  BUILTIN_TS_EX1_SOLUTION,
  BUILTIN_TS_EX1_STARTER,
  BUILTIN_TS_EX8_DEDUP_SOLUTION,
  BUILTIN_TS_EX8_DEDUP_STARTER,
  BUILTIN_TS_EX8_NORMALIZE_SOLUTION,
  BUILTIN_TS_EX8_NORMALIZE_STARTER,
  BUILTIN_TS_EX8_PIPELINE_SOLUTION,
  BUILTIN_TS_EX8_PIPELINE_STARTER,
  createBuiltinTsCourseFixture,
  FakeCoreClient,
} from "./fakeCoreClient";

beforeEach(() => localStorage.clear());

describe("Change Explanation resolver & range mapping", () => {
  it("never marks empty Workspace files as overlapping when Reference Solution is absent or range is out of bounds", () => {
    expect(
      mapReferenceRangeToWorkspace("", null, {
        file: "src/a.ts",
        startLine: 1,
        endLine: 1,
      })
    ).toEqual({
      startLine: 1,
      endLine: 1,
      anchorLine: 1,
      overlapsDiff: false,
    });

    expect(
      mapReferenceRangeToWorkspace("", "const a = 1;\n", {
        file: "src/a.ts",
        startLine: 5,
        endLine: 6,
      })
    ).toEqual({
      startLine: 1,
      endLine: 1,
      anchorLine: 1,
      overlapsDiff: false,
    });

    expect(
      mapReferenceRangeToWorkspace("", "const a = 1;\n", {
        file: "src/a.ts",
        startLine: 1,
        endLine: 1,
      })
    ).toEqual({
      startLine: 1,
      endLine: 1,
      anchorLine: 1,
      overlapsDiff: true,
    });
  });

  it("filters out non-overlapping, out-of-bounds, and missing-solution notes and groups active notes by file", () => {
    const explanations: ChangeExplanation[] = [
      {
        id: "second-in-a",
        title: "Second change in a.ts",
        target: { file: "src/a.ts", startLine: 5, endLine: 5 },
        what: "Return 201.",
        why: "Created status.",
        resultingBehavior: "Returns HTTP 201.",
      },
      {
        id: "first-in-a",
        title: "First change in a.ts",
        target: { file: "src/a.ts", startLine: 2, endLine: 2 },
        what: "Validate input.",
        why: "Reject blanks.",
        resultingBehavior: "Blank input fails with 400.",
      },
      {
        id: "unchanged-in-a",
        title: "Unchanged helper",
        target: { file: "src/a.ts", startLine: 7, endLine: 7 },
        what: "Keep helper.",
        why: "Already matches.",
        resultingBehavior: "Unchanged helper stays exported.",
      },
      {
        id: "out-of-bounds",
        title: "Beyond EOF",
        target: { file: "src/a.ts", startLine: 99, endLine: 100 },
        what: "Out of bounds.",
        why: "Ignored.",
        resultingBehavior: "Never shown.",
      },
      {
        id: "missing-solution-file",
        title: "No reference file",
        target: { file: "src/missing-ref.ts", startLine: 1, endLine: 1 },
        what: "Absent reference file.",
        why: "Ignored.",
        resultingBehavior: "Never shown.",
      },
      {
        id: "in-b",
        title: "Update b.ts",
        target: { file: "src/b.ts", startLine: 1, endLine: 1 },
        what: "Enable flag.",
        why: "Turns on behavior.",
        resultingBehavior: "Flag is true.",
      },
    ];

    const comparisons: WorkspaceComparison[] = [
      {
        current: {
          kind: "text",
          path: "src/a.ts",
          sizeBytes: 120,
          revision: "1",
          text: [
            "export function handle() {",
            "  // old validation",
            "  save();",
            "  // old status",
            "  return 200;",
            "}",
            "export const helper = 1;",
          ].join("\n"),
        },
        proposed: [
          "export function handle() {",
          "  validate();",
          "  save();",
          "  // old status",
          "  return 201;",
          "}",
          "export const helper = 1;",
        ].join("\n"),
      },
      {
        current: {
          kind: "text",
          path: "src/b.ts",
          sizeBytes: 30,
          revision: "2",
          text: "export const flag = false;\n",
        },
        proposed: "export const flag = true;\n",
      },
    ];

    const active = resolveActiveChangeExplanations({
      explanations,
      comparisons,
      tabs: [],
    });
    const groups = groupChangeExplanationsByFile(active);

    expect(groups.map((group) => group.path)).toEqual(["src/a.ts", "src/b.ts"]);
    expect(groups[0].entries.map((entry) => entry.explanation.id)).toEqual([
      "first-in-a",
      "second-in-a",
    ]);
    expect(groups[1].entries.map((entry) => entry.explanation.id)).toEqual([
      "in-b",
    ]);

    // Live draft matching Reference Solution immediately removes the overlapping note
    const liveActive = resolveActiveChangeExplanations({
      explanations,
      comparisons,
      tabs: [
        {
          file: comparisons[1].current,
          draft: "export const flag = true;\n",
          conflict: null,
          unavailable: null,
        },
      ],
    });
    expect(
      groupChangeExplanationsByFile(liveActive).map((group) => group.path)
    ).toEqual(["src/a.ts"]);

    // Guided target overlap detection avoids duplicate inline markers
    expect(
      isCoveredByGuidedTarget(explanations[1], {
        objective: "Validate",
        instruction: "Do it",
        target: { file: "src/a.ts", startLine: 2, endLine: 2 },
        what: "W",
        why: "Y",
      })
    ).toBe(true);
    expect(
      isCoveredByGuidedTarget(explanations[0], {
        objective: "Validate",
        instruction: "Do it",
        target: { file: "src/a.ts", startLine: 2, endLine: 2 },
        what: "W",
        why: "Y",
      })
    ).toBe(false);
  });
});

async function openTsWorkspace({
  withSolutions = true,
  customCourse,
}: {
  withSolutions?: boolean;
  customCourse?: ReturnType<typeof createBuiltinTsCourseFixture>;
} = {}) {
  const client = new FakeCoreClient({
    settings: { ...DEFAULT_SETTINGS, locale: "en-US" },
    ...(customCourse ? { builtinCourses: [customCourse] } : {}),
    pickedPaths: { workspaceDir: "/work/ts-explanations" },
    chapterSolutions: withSolutions
      ? {
          "ex-1": { "src/filter.ts": BUILTIN_TS_EX1_SOLUTION },
          "ex-8": {
            "src/pipeline.ts": BUILTIN_TS_EX8_PIPELINE_SOLUTION,
            "src/normalize.ts": BUILTIN_TS_EX8_NORMALIZE_SOLUTION,
            "src/dedup.ts": BUILTIN_TS_EX8_DEDUP_SOLUTION,
          },
        }
      : {},
  });
  client.writeDiskFile("/work/ts-explanations", "src/filter.ts", BUILTIN_TS_EX1_STARTER);
  client.writeDiskFile("/work/ts-explanations", "src/pipeline.ts", BUILTIN_TS_EX8_PIPELINE_STARTER);
  client.writeDiskFile("/work/ts-explanations", "src/normalize.ts", BUILTIN_TS_EX8_NORMALIZE_STARTER);
  client.writeDiskFile("/work/ts-explanations", "src/dedup.ts", BUILTIN_TS_EX8_DEDUP_STARTER);

  const user = userEvent.setup();
  render(<App client={client} />);

  const courseGrid = await screen.findByTestId("course-grid");
  await user.click(
    await within(courseGrid).findByRole("button", { name: /TypeScript Data Pipeline Lab/ })
  );
  await user.click(await screen.findByRole("button", { name: "Choose Workspace" }));
  await screen.findByTestId("guided-exercise-header");
  return { client, user };
}

describe("Workspace Change Explanations seam", () => {
  it("exposes an on-demand file-grouped Explain changes index across multiple files, separates inline What / Why from index Resulting behavior, navigates back to the editor, and hides non-overlapping notes", async () => {
    const { user } = await openTsWorkspace({ withSolutions: true });

    // Switch via Chapter Outline from ex-1 to multi-file ex-8
    await user.click(
      within(screen.getByTestId("guided-exercise-header")).getByRole("button", {
        name: "Chapter outline",
      })
    );
    await user.click(
      within(screen.getByTestId("chapter-outline-drawer")).getByRole("button", {
        name: /Exercise 8: Assemble the End-to-End Async Data Pipeline/,
      })
    );

    // Index is closed on initial load (on-demand), trigger displays 5 active changes
    expect(screen.queryByTestId("explain-changes-index")).not.toBeInTheDocument();
    const toggle = await screen.findByTestId("explain-changes-toggle");
    await waitFor(() =>
      expect(screen.getByTestId("explain-changes-count")).toHaveTextContent("5")
    );

    // Open on-demand index: grouped across 3 files
    await user.click(toggle);
    const index = await screen.findByTestId("explain-changes-index");
    expect(
      within(index).getByTestId("explain-changes-group-src/pipeline.ts")
    ).toBeInTheDocument();
    expect(
      within(index).getByTestId("explain-changes-group-src/normalize.ts")
    ).toBeInTheDocument();
    expect(
      within(index).getByTestId("explain-changes-group-src/dedup.ts")
    ).toBeInTheDocument();

    // Selecting an entry in src/dedup.ts opens src/dedup.ts and shows full resulting behavior
    await user.click(within(index).getByTestId("explain-change-item-dedup-latest-stable-sort"));
    const dedupEditor = await screen.findByRole("textbox", { name: "Edit src/dedup.ts" });
    expect(dedupEditor).toHaveValue(BUILTIN_TS_EX8_DEDUP_STARTER);
    expect(screen.getByTestId("explain-changes-resulting-behavior")).toHaveTextContent(
      "Retains only the event with the highest timestamp per id"
    );

    // Inline marker for src/dedup.ts appears with concise What / Why popover (hover, click-pin, focus, Escape focus return)
    const dedupMarker = await screen.findByTestId("change-note-marker-dedup-latest-stable-sort");
    await user.hover(dedupMarker);
    const dedupPopover = screen.getByTestId("change-note-popover-dedup-latest-stable-sort");
    expect(dedupPopover).toHaveTextContent("What");
    expect(dedupPopover).toHaveTextContent("Why");
    expect(dedupPopover).toHaveTextContent("timestamp >=");
    // Resulting behavior prose stays in the index rather than cluttering the concise popover
    expect(dedupPopover).not.toHaveTextContent("Retains only the event with the highest timestamp per id");

    await user.unhover(dedupMarker);
    expect(
      screen.queryByTestId("change-note-popover-dedup-latest-stable-sort")
    ).not.toBeInTheDocument();

    await user.click(dedupMarker);
    expect(dedupMarker).toHaveAttribute("aria-pressed", "true");
    expect(
      screen.getByTestId("change-note-popover-dedup-latest-stable-sort")
    ).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(
      screen.queryByTestId("change-note-popover-dedup-latest-stable-sort")
    ).not.toBeInTheDocument();
    expect(dedupEditor).toHaveFocus();

    // Index navigation actions move focus back to editor or inline note
    await user.click(screen.getByTestId("explain-changes-go-to-code"));
    expect(dedupEditor).toHaveFocus();

    await user.click(screen.getByTestId("explain-changes-focus-inline"));
    expect(dedupMarker).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(dedupEditor).toHaveFocus();

    // Editing src/dedup.ts to match Reference Solution immediately drops it from current changes & hides its inline marker
    fireEvent.change(dedupEditor, { target: { value: BUILTIN_TS_EX8_DEDUP_SOLUTION } });
    await waitFor(() =>
      expect(
        screen.queryByTestId("explain-changes-group-src/dedup.ts")
      ).not.toBeInTheDocument()
    );
    expect(
      screen.queryByTestId("change-note-marker-dedup-latest-stable-sort")
    ).not.toBeInTheDocument();
    expect(screen.getByTestId("explain-changes-count")).toHaveTextContent("4");

    // Selecting src/pipeline.ts opens it with multiple inline markers on the same file
    await user.click(within(index).getByTestId("explain-change-item-pipeline-imports"));
    expect(
      await screen.findByRole("textbox", { name: "Edit src/pipeline.ts" })
    ).toHaveValue(BUILTIN_TS_EX8_PIPELINE_STARTER);
    expect(screen.getByTestId("change-note-marker-pipeline-imports")).toBeInTheDocument();
    expect(screen.getByTestId("change-note-marker-pipeline-stage-order")).toBeInTheDocument();
    expect(
      screen.getByTestId("change-note-marker-pipeline-top-category-tiebreak")
    ).toBeInTheDocument();

    // Escape inside the index closes it and returns focus to Explain changes toggle
    const pipelineItem = within(index).getByTestId("explain-change-item-pipeline-imports");
    act(() => pipelineItem.focus());
    await user.keyboard("{Escape}");
    expect(screen.queryByTestId("explain-changes-index")).not.toBeInTheDocument();
    await waitFor(() => expect(toggle).toHaveFocus());
  });

  it("integrates cleanly with guided Exercise 1 without duplicating inline markers and leaves ordinary Exercise 2 unimpaired", async () => {
    const { user } = await openTsWorkspace({ withSolutions: true });

    // Guided Exercise 1 keeps one inline marker (guided-note-marker) while exposing on-demand Explain changes
    await waitFor(() =>
      expect(screen.getByTestId("explain-changes-count")).toHaveTextContent("1")
    );
    expect(screen.getByTestId("guided-note-marker")).toBeInTheDocument();
    expect(
      screen.queryByTestId("change-note-marker-filter-adults-immutable")
    ).not.toBeInTheDocument();

    await user.click(screen.getByTestId("explain-changes-toggle"));
    const index = await screen.findByTestId("explain-changes-index");
    expect(
      within(index).getByTestId("explain-changes-resulting-behavior")
    ).toHaveTextContent("age 18 counts as adult");

    // Focus inline note on guided target focuses guided-note-marker
    await user.click(screen.getByTestId("explain-changes-focus-inline"));
    expect(screen.getByTestId("guided-note-marker")).toHaveFocus();
    await user.keyboard("{Escape}");

    // Matching the Reference Solution removes the note from current changes
    const filterEditor = screen.getByRole("textbox", { name: "Edit src/filter.ts" });
    fireEvent.change(filterEditor, { target: { value: BUILTIN_TS_EX1_SOLUTION } });
    await waitFor(() =>
      expect(screen.getByTestId("explain-changes-empty")).toBeInTheDocument()
    );
    expect(screen.queryByTestId("explain-changes-count")).not.toBeInTheDocument();

    // Ordinary Exercise 2 without explanation data shows no Explain changes trigger and remains fully usable
    await user.click(
      within(screen.getByTestId("guided-exercise-header")).getByRole("button", {
        name: "Next Chapter",
      })
    );
    expect(screen.queryByTestId("explain-changes-toggle")).not.toBeInTheDocument();
    expect(screen.queryByTestId("explain-changes-index")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Run checks" })).toBeInTheDocument();
  });

  it("tolerates missing Reference Solution snapshots without presenting stale notes or impairing Exercise use", async () => {
    const { user } = await openTsWorkspace({ withSolutions: false });

    // Switch to ex-8 which has authored changeExplanations but NO Reference Solution files
    await user.click(
      within(screen.getByTestId("guided-exercise-header")).getByRole("button", {
        name: "Chapter outline",
      })
    );
    await user.click(
      within(screen.getByTestId("chapter-outline-drawer")).getByRole("button", {
        name: /Exercise 8: Assemble the End-to-End Async Data Pipeline/,
      })
    );

    const toggle = await screen.findByTestId("explain-changes-toggle");
    expect(screen.queryByTestId("explain-changes-count")).not.toBeInTheDocument();
    await user.click(toggle);
    expect(await screen.findByTestId("explain-changes-empty")).toHaveTextContent(
      "No authored explanations overlap the current Workspace changes."
    );
    expect(screen.queryByTestId("change-note-fallback-bar")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Run checks" })).toBeEnabled();
  });

  it("replaces a pinned fallback marker on Focus inline note or focus transfer, and refocuses an already-open Explain changes panel on Resulting behavior", async () => {
    const { user } = await openTsWorkspace({ withSolutions: true });

    await user.click(
      within(screen.getByTestId("guided-exercise-header")).getByRole("button", {
        name: "Chapter outline",
      })
    );
    await user.click(
      within(screen.getByTestId("chapter-outline-drawer")).getByRole("button", {
        name: /Exercise 8: Assemble the End-to-End Async Data Pipeline/,
      })
    );

    const toggle = await screen.findByTestId("explain-changes-toggle");
    await waitFor(() =>
      expect(screen.getByTestId("explain-changes-count")).toHaveTextContent("5")
    );
    await user.click(toggle);
    const index = await screen.findByTestId("explain-changes-index");

    await user.click(within(index).getByTestId("explain-change-item-pipeline-imports"));
    await screen.findByRole("textbox", { name: "Edit src/pipeline.ts" });

    const importsMarker = screen.getByTestId("change-note-marker-pipeline-imports");
    const stageMarker = screen.getByTestId("change-note-marker-pipeline-stage-order");

    // Pin pipeline-imports, then Focus inline note on pipeline-stage-order -> clears stale pin and opens stage popover
    await user.click(importsMarker);
    expect(importsMarker).toHaveAttribute("aria-pressed", "true");
    expect(importsMarker).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByTestId("change-note-popover-pipeline-imports")).toBeInTheDocument();

    await user.click(within(index).getByTestId("explain-change-item-pipeline-stage-order"));
    await user.click(within(index).getByTestId("explain-changes-focus-inline"));

    expect(stageMarker).toHaveFocus();
    expect(stageMarker).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByTestId("change-note-popover-pipeline-stage-order")).toBeInTheDocument();
    expect(importsMarker).toHaveAttribute("aria-pressed", "false");
    expect(importsMarker).toHaveAttribute("aria-expanded", "false");
    expect(
      screen.queryByTestId("change-note-popover-pipeline-imports")
    ).not.toBeInTheDocument();

    // Direct focus transfer onto another marker in the fallback bar also clears the stale pin
    await user.click(importsMarker);
    expect(importsMarker).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("change-note-popover-pipeline-imports")).toBeInTheDocument();

    act(() => stageMarker.focus());
    expect(stageMarker).toHaveFocus();
    expect(stageMarker).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByTestId("change-note-popover-pipeline-stage-order")).toBeInTheDocument();
    expect(importsMarker).toHaveAttribute("aria-pressed", "false");
    expect(
      screen.queryByTestId("change-note-popover-pipeline-imports")
    ).not.toBeInTheDocument();

    // With Explain changes already open, clicking Resulting behavior moves focus inside the index so Escape closes it
    await user.click(importsMarker);
    expect(screen.getByTestId("change-note-popover-pipeline-imports")).toBeInTheDocument();
    await user.click(screen.getByTestId("change-note-open-index-pipeline-imports"));

    expect(
      screen.queryByTestId("change-note-popover-pipeline-imports")
    ).not.toBeInTheDocument();
    expect(index).toBeInTheDocument();
    const importsItem = within(index).getByTestId("explain-change-item-pipeline-imports");
    expect(importsItem).toHaveAttribute("aria-current", "true");
    expect(importsItem).toHaveFocus();
    expect(index.contains(document.activeElement)).toBe(true);

    await user.keyboard("{Escape}");
    expect(screen.queryByTestId("explain-changes-index")).not.toBeInTheDocument();
    await waitFor(() => expect(toggle).toHaveFocus());
  });
});
