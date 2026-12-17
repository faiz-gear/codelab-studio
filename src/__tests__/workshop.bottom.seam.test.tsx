import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { App } from "../App";
import { DEFAULT_SETTINGS, type LearningProgress } from "../core/contracts";
import { createBuiltinGoCourseFixture, FakeCoreClient } from "./fakeCoreClient";

beforeEach(() => {
  localStorage.clear();
});

function createTwoExerciseCourse() {
  const course = createBuiltinGoCourseFixture("en-US");
  const ex0 = course.chapters.find((c) => c.chapterId === "ex-0")!;
  ex0.commands = [
    {
      ...course.chapters[0].commands[0],
      id: "ex-0:cmd-1",
      command: "echo hello",
      mode: "oneshot",
    },
  ];
  ex0.threeStep!.step1CommandIds = ["ex-0:cmd-1"];
  ex0.threeStep!.step3Checks = [
    {
      id: "auto-0",
      title: "Rule check passes",
      kind: "commandTest",
      required: true,
      cwd: null,
      command: "go test ./...",
      method: null,
      url: null,
    },
  ];
  return course;
}

describe("Workshop bottom dual-tab pane (#76)", () => {
  it("defaults to Checks tab, disables Run checks when unbound/untrusted, runs checks via Cmd/Ctrl+Enter from editor, and shows Next exercise / Back to Home on pass", async () => {
    const course = createTwoExerciseCourse();
    const client = new FakeCoreClient({
      settings: { ...DEFAULT_SETTINGS, locale: "en-US" },
      builtinCourses: [course],
      pickedPaths: { workspaceDir: "/work/bottom-flow" },
    });
    client.writeDiskFile("/work/bottom-flow", "main.go", "package main\n");

    const user = userEvent.setup();
    render(<App client={client} />);

    // Enter Workshop before binding a workspace -> Checks tab is active by default, Run checks is disabled
    await user.click(await screen.findByRole("button", { name: "Start" }));
    const bottomPane = await screen.findByTestId("workshop-bottom-pane");
    const checksTab = within(bottomPane).getByRole("tab", { name: /Check results/ });
    const terminalTab = within(bottomPane).getByRole("tab", { name: /Terminal/ });
    expect(checksTab).toHaveAttribute("aria-selected", "true");
    expect(terminalTab).toHaveAttribute("aria-selected", "false");

    const runBtn = within(bottomPane).getByRole("button", { name: "Run checks" });
    expect(runBtn).toBeDisabled();
    expect(runBtn).toHaveAttribute("aria-keyshortcuts", "Meta+Enter Control+Enter");

    // Global Cmd+Enter while unbound must NOT dispatch runChecks
    fireEvent.keyDown(window, { key: "Enter", metaKey: true });
    expect(client.commandLog.some((cmd) => cmd.type === "runChecks")).toBe(false);

    // Bind workspace -> Run checks becomes enabled
    await user.click(screen.getByRole("button", { name: "Choose Workspace" }));
    await waitFor(() => expect(within(bottomPane).getByRole("button", { name: "Run checks" })).toBeEnabled());

    // Open main.go in editor and press Ctrl+Enter while focused in editor -> triggers runChecks
    await user.click(screen.getByRole("button", { name: "Files" }));
    await user.click(await screen.findByRole("button", { name: "main.go" }));
    const editor = await screen.findByRole("textbox", { name: "Edit main.go" });
    editor.focus();
    fireEvent.keyDown(editor, { key: "Enter", ctrlKey: true });

    await waitFor(() =>
      expect(client.commandLog.some((cmd) => cmd.type === "runChecks" && cmd.payload.chapterId === "ex-0")).toBe(
        true
      )
    );

    // While running, primary button is disabled and displays Checking…
    expect(within(bottomPane).getByRole("button", { name: "Checking…" })).toBeDisabled();

    // Emit passing progress for ex-0 -> shows Completed + Next exercise shortcut button
    const passedEx0: LearningProgress = {
      workspaceId: client.progress!.workspaceId,
      completedExercises: 1,
      totalExercises: course.totalExercises,
      runningChapterId: null,
      chapters: {
        "ex-0": {
          completionState: "completed",
          selfChecks: {},
          lastCheckResults: [
            {
              checkId: "auto-0",
              status: "passed",
              durationMs: 18,
              diffs: [],
              rawOutput: "ok",
              testCases: [],
              error: null,
            },
          ],
        },
      },
    };
    act(() => client.emitEvent({ type: "progressUpdated", payload: passedEx0 }));

    const resultsPanel = screen.getByRole("tabpanel", { name: /Check results/ });
    expect(within(resultsPanel).getByText("18 ms")).toBeInTheDocument();
    expect(within(bottomPane).getByText("Completed", { selector: ".verification-completed" })).toBeInTheDocument();

    // Click Next exercise -> navigates to ex-1 (last chapter of the Go fixture)
    const nextExerciseBtn = within(bottomPane).getByTestId("bottom-next-exercise");
    await user.click(nextExerciseBtn);
    expect(
      await screen.findByRole("heading", { name: /Exercise 1: Complete a Single Request Round-Trip/ })
    ).toBeInTheDocument();

    // Pass last chapter (ex-1) -> shows Back to Home shortcut instead of Next exercise
    const passedEx1: LearningProgress = {
      ...passedEx0,
      completedExercises: 2,
      chapters: {
        ...passedEx0.chapters,
        "ex-1": {
          completionState: "completed",
          selfChecks: {},
          lastCheckResults: [
            {
              checkId: "v1",
              status: "passed",
              durationMs: 25,
              diffs: [],
              rawOutput: "200 OK",
              testCases: [],
              error: null,
            },
          ],
        },
      },
    };
    act(() => client.emitEvent({ type: "progressUpdated", payload: passedEx1 }));

    expect(within(bottomPane).queryByTestId("bottom-next-exercise")).not.toBeInTheDocument();
    const backHomeBtn = within(bottomPane).getByTestId("bottom-back-home");
    await user.click(backHomeBtn);
    expect(await screen.findByTestId("camp-home")).toBeInTheDocument();
  });

  it("switches primary button to Mark complete on pure self-check exercises, syncs SelfChecks bidirectionally with Instructions, and enforces required SelfCheck gating", async () => {
    const course = createBuiltinGoCourseFixture("en-US");
    const ex0 = course.chapters.find((c) => c.chapterId === "ex-0")!;
    ex0.threeStep!.step3Checks = [
      {
        id: "s1",
        title: "Confirm POST /tasks contract is documented",
        kind: "selfCheck",
        required: true,
        cwd: null,
        command: null,
        method: null,
        url: null,
      },
    ];
    const client = new FakeCoreClient({
      settings: { ...DEFAULT_SETTINGS, locale: "en-US" },
      builtinCourses: [course],
      pickedPaths: { workspaceDir: "/work/selfcheck" },
    });
    client.writeDiskFile("/work/selfcheck", "main.go", "package main\n");

    const user = userEvent.setup();
    render(<App client={client} />);

    await user.click(await screen.findByRole("button", { name: "Start" }));
    await user.click(await screen.findByRole("button", { name: "Choose Workspace" }));

    const bottomPane = screen.getByTestId("workshop-bottom-pane");
    const resultsPanel = screen.getByRole("tabpanel", { name: /Check results/ });
    const manualPane = screen.getByTestId("manual-pane");

    // Primary button switches to Mark complete for pure self-check exercise
    const markCompleteBtn = within(bottomPane).getByRole("button", { name: "Mark complete" });
    expect(markCompleteBtn).toBeEnabled();
    expect(within(bottomPane).queryByRole("button", { name: "Run checks" })).not.toBeInTheDocument();

    // Clicking Mark complete while required SelfCheck is unchecked is blocked by Core
    await user.click(markCompleteBtn);
    expect(
      await screen.findByText("Pass the automated Checks and select the required Self-Checks first.")
    ).toBeVisible();
    expect(within(bottomPane).queryByTestId("bottom-next-exercise")).not.toBeInTheDocument();

    // Check in bottom Checks panel -> right Instructions checkbox updates in real time
    const bottomCheckbox = within(resultsPanel).getByRole("checkbox", {
      name: /Confirm POST \/tasks contract is documented/,
    });
    const rightCheckbox = within(manualPane).getByRole("checkbox", {
      name: /Confirm POST \/tasks contract is documented/,
    });
    expect(bottomCheckbox).not.toBeChecked();
    expect(rightCheckbox).not.toBeChecked();

    await user.click(bottomCheckbox);
    await waitFor(() => {
      expect(bottomCheckbox).toBeChecked();
      expect(rightCheckbox).toBeChecked();
    });

    // Uncheck in right Instructions panel -> bottom Checks checkbox updates in real time
    await user.click(rightCheckbox);
    await waitFor(() => {
      expect(bottomCheckbox).not.toBeChecked();
      expect(rightCheckbox).not.toBeChecked();
    });

    // Re-check in bottom panel and click Mark complete -> succeeds and shows Completed + Next exercise
    await user.click(bottomCheckbox);
    await waitFor(() => expect(bottomCheckbox).toBeChecked());
    await user.click(within(bottomPane).getByRole("button", { name: "Mark complete" }));

    expect(
      await within(bottomPane).findByText("Completed", { selector: ".verification-completed" })
    ).toBeInTheDocument();
    expect(within(bottomPane).getByTestId("bottom-next-exercise")).toBeVisible();
  });

  it("disables primary verification CTA and ignores Cmd+Enter on untrusted external courses", async () => {
    const source = "/tmp/ext-untrusted.md";
    const externalCourse = createTwoExerciseCourse();
    externalCourse.courseId = "ext-untrusted";
    externalCourse.title = "External Untrusted Lab";
    externalCourse.isBuiltin = false;
    externalCourse.trusted = false;
    externalCourse.source = { kind: "localMarkdown", path: source };

    const client = new FakeCoreClient({
      settings: { ...DEFAULT_SETTINGS, locale: "en-US" },
      localCourses: { [source]: externalCourse },
    });

    const user = userEvent.setup();
    render(<App client={client} />);

    await user.click(await screen.findByRole("button", { name: "Import Course" }));
    await user.type(screen.getByLabelText("Local Markdown file path"), source);
    await user.click(screen.getByRole("button", { name: "Open Markdown Manual" }));

    const bottomPane = await screen.findByTestId("workshop-bottom-pane");
    const runBtn = within(bottomPane).getByRole("button", { name: "Run checks" });
    expect(runBtn).toBeDisabled();
    fireEvent.keyDown(window, { key: "Enter", metaKey: true });
    expect(client.commandLog.some((cmd) => cmd.type === "runChecks")).toBe(false);
  });

  it("auto-switches to Terminal on command/daemon start and shows live running & stale-source indicators on Terminal tab when switched back to Checks (ADR-0008)", async () => {
    const client = new FakeCoreClient({
      settings: { ...DEFAULT_SETTINGS, locale: "en-US" },
      pickedPaths: { workspaceDir: "/work/daemon-flow" },
    });
    client.writeDiskFile("/work/daemon-flow", "task-api/main.go", "package main\n");

    const user = userEvent.setup();
    render(<App client={client} />);

    await user.click(await screen.findByRole("button", { name: "Start" }));
    await user.click(await screen.findByRole("button", { name: "Choose Workspace" }));
    // Navigate to ex-1 which has a Managed Daemon command block ("ex-1:cmd-1")
    await user.click(screen.getByRole("button", { name: "Next Chapter" }));

    const bottomPane = screen.getByTestId("workshop-bottom-pane");
    const checksTab = within(bottomPane).getByRole("tab", { name: /Check results/ });
    const terminalTab = within(bottomPane).getByRole("tab", { name: /Terminal/ });
    expect(checksTab).toHaveAttribute("aria-selected", "true");
    expect(terminalTab).toHaveAttribute("data-daemon-status", "idle");

    // Click Run command on Managed Daemon block -> auto-switches bottom tab to Terminal
    await user.click(
      within(screen.getByTestId("command-block-ex-1:cmd-1")).getByRole("button", {
        name: "Run command",
      })
    );
    await waitFor(() => {
      expect(terminalTab).toHaveAttribute("aria-selected", "true");
      expect(checksTab).toHaveAttribute("aria-selected", "false");
    });
    expect(screen.getByRole("tab", { name: /Managed Daemon 1/ })).toBeInTheDocument();

    // Switch back to Checks tab -> Terminal tab retains live running green dot
    await user.click(checksTab);
    expect(checksTab).toHaveAttribute("aria-selected", "true");
    expect(terminalTab).toHaveAttribute("data-daemon-status", "running");
    expect(within(terminalTab).getByTestId("terminal-tab-daemon-running")).toBeInTheDocument();

    // Edit and save task-api/main.go -> daemon becomes stale, Terminal tab displays stale indicator
    await user.click(screen.getByRole("button", { name: /Open task-api\/main\.go/ }));
    const editor = await screen.findByRole("textbox", { name: "Edit task-api/main.go" });
    fireEvent.change(editor, { target: { value: "package main\n// updated handler\n" } });
    fireEvent.keyDown(editor, { key: "s", metaKey: true });
    await screen.findByText("All changes saved");

    await waitFor(() => {
      expect(terminalTab).toHaveAttribute("data-daemon-status", "stale");
    });
    expect(within(terminalTab).getByTestId("terminal-tab-daemon-stale")).toBeInTheDocument();

    // Switch to Terminal tab -> shows stale notice, click Restart -> clears stale back to live running
    await user.click(terminalTab);
    expect(screen.getByTestId("terminal-daemon-stale-notice")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Restart" }));

    await waitFor(() => {
      expect(terminalTab).toHaveAttribute("data-daemon-status", "running");
    });
    expect(screen.queryByTestId("terminal-daemon-stale-notice")).not.toBeInTheDocument();

    // Stop daemon -> returns to idle (no running dot or stale indicator)
    await user.click(screen.getByRole("button", { name: /Stop/ }));
    await waitFor(() => {
      expect(terminalTab).toHaveAttribute("data-daemon-status", "idle");
    });
  });

  it("supports Export learning record, Reset progress confirmation, and per-item / batch Ask AI from Checks tab", async () => {
    const course = createTwoExerciseCourse();
    const client = new FakeCoreClient({
      settings: { ...DEFAULT_SETTINGS, locale: "en-US" },
      builtinCourses: [course],
      pickedPaths: { workspaceDir: "/work/records" },
    });
    client.writeDiskFile("/work/records", "main.go", "package main\n");

    const user = userEvent.setup();
    render(<App client={client} />);

    await user.click(await screen.findByRole("button", { name: "Start" }));
    await user.click(await screen.findByRole("button", { name: "Choose Workspace" }));

    const bottomPane = screen.getByTestId("workshop-bottom-pane");

    // Emit a failing check result
    act(() => {
      client.emitEvent({
        type: "progressUpdated",
        payload: {
          workspaceId: 1,
          completedExercises: 0,
          totalExercises: course.totalExercises,
          runningChapterId: null,
          chapters: {
            "ex-0": {
              completionState: "in_progress",
              selfChecks: {},
              lastCheckResults: [
                {
                  checkId: "auto-0",
                  status: "failed",
                  durationMs: 33,
                  diffs: [{ label: "exitCode", expected: "0", actual: "1" }],
                  rawOutput: "FAIL main_test.go",
                  testCases: [],
                  error: null,
                },
              ],
            },
          },
        },
      });
    });

    // Per-item Ask AI opens AI Tutor with checkFailure quote
    await user.click(screen.getByTestId("check-result-ask-ai-auto-0"));
    const tutorDrawer = await screen.findByTestId("tutor-drawer");
    expect(within(tutorDrawer).getByTestId("tutor-quote-card")).toHaveAttribute(
      "data-source",
      "checkFailure"
    );

    // Export learning record dispatches exportLearningRecord
    const origCreateObjectURL = URL.createObjectURL;
    const origRevokeObjectURL = URL.revokeObjectURL;
    URL.createObjectURL = () => "blob:mock-record";
    URL.revokeObjectURL = () => {};
    try {
      await user.click(within(bottomPane).getByRole("button", { name: "Export learning record" }));
      await waitFor(() =>
        expect(client.commandLog.some((cmd) => cmd.type === "exportLearningRecord")).toBe(true)
      );
    } finally {
      URL.createObjectURL = origCreateObjectURL;
      URL.revokeObjectURL = origRevokeObjectURL;
    }

    // Reset progress requires confirmation dialog
    await user.click(within(bottomPane).getByRole("button", { name: "Reset progress" }));
    const resetDialog = await screen.findByRole("dialog", { name: "Reset learning progress" });
    await user.click(within(resetDialog).getByRole("button", { name: "Reset progress" }));
    await waitFor(() =>
      expect(client.commandLog.some((cmd) => cmd.type === "resetProgress")).toBe(true)
    );
  });
});
