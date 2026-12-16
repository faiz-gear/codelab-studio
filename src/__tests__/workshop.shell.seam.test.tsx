import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { DEFAULT_SETTINGS, type LoadedCourse } from "../core/contracts";
import { createBuiltinGoCourseFixture, FakeCoreClient } from "./fakeCoreClient";

beforeEach(() => {
  window.localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("data-accent");
  document.documentElement.dataset.homeTheme = "light";
  document.documentElement.dataset.workbenchTheme = "dark";
  document.documentElement.dataset.surface = "camp";
  document.documentElement.dataset.surfaceTheme = "light";
  document.documentElement.lang = "zh-CN";
});

describe("Phase 2a B Three-Column Workshop Shell seam (CoreClient)", () => {
  it("applies independent dark Workshop theme on entry, toggles ONLY workbenchTheme, and guards unsaved drafts when returning Home", async () => {
    const client = new FakeCoreClient({
      settings: { ...DEFAULT_SETTINGS, locale: "zh-CN", homeTheme: "light", workbenchTheme: "dark" },
      pickedPaths: { workspaceDir: "/work/go-lab" },
    });
    client.writeDiskFile("/work/go-lab", "main.go", "package main\n");

    const user = userEvent.setup();
    const { container } = render(<App client={client} />);

    // Camp Home starts light
    await screen.findByRole("heading", { level: 1, name: "学习概览" });
    expect(document.documentElement.dataset.surface).toBe("camp");
    expect(document.documentElement.dataset.surfaceTheme).toBe("light");

    // Enter Workshop
    await user.click(
      within(screen.getByTestId("course-grid")).getByRole("button", {
        name: /Go 与 GoFrame 开发实践/,
      })
    );
    await screen.findByTestId("workshop-topbar");
    expect(container.querySelector("header.topbar")).not.toBeInTheDocument();
    expect(document.documentElement.dataset.surface).toBe("workshop");
    expect(document.documentElement.dataset.surfaceTheme).toBe("dark");
    expect(document.documentElement.dataset.workbenchTheme).toBe("dark");
    expect(document.documentElement.dataset.homeTheme).toBe("light");

    // Top bar theme toggle switches ONLY workbenchTheme (dark -> light)
    const themeToggle = screen.getByTestId("workshop-theme-toggle");
    await user.click(themeToggle);
    expect(client.commandLog).toContainEqual({
      type: "updateSettings",
      payload: { workbenchTheme: "light" },
    });
    expect(document.documentElement.dataset.workbenchTheme).toBe("light");
    expect(document.documentElement.dataset.surfaceTheme).toBe("light");
    expect(document.documentElement.dataset.homeTheme).toBe("light");

    // Toggle back to dark, then bind workspace and create an unsaved draft
    await user.click(themeToggle);
    expect(document.documentElement.dataset.workbenchTheme).toBe("dark");

    await user.click(screen.getByRole("button", { name: "选择工作区" }));
    await user.click(screen.getByRole("button", { name: "文件" }));
    await user.click(await screen.findByRole("button", { name: "main.go" }));
    const editor = await screen.findByRole("textbox", { name: "编辑 main.go" });
    fireEvent.change(editor, { target: { value: "package main\n// unsaved draft\n" } });

    // Back to Home button triggers unsaved draft confirmation guard
    await user.click(screen.getByRole("button", { name: "返回首页" }));
    const guardDialog = await screen.findByRole("dialog");
    expect(within(guardDialog).getByRole("button", { name: "保存并切换" })).toBeInTheDocument();
    expect(within(guardDialog).getByRole("button", { name: "放弃修改" })).toBeInTheDocument();

    // Cancel keeps us in Workshop with draft intact
    await user.click(within(guardDialog).getByRole("button", { name: "取消" }));
    expect(editor).toHaveValue("package main\n// unsaved draft\n");

    // Discard returns to Camp Home with homeTheme still light
    await user.click(screen.getByRole("button", { name: "返回首页" }));
    const guardDialog2 = await screen.findByRole("dialog");
    await user.click(within(guardDialog2).getByRole("button", { name: "放弃修改" }));

    await screen.findByRole("heading", { level: 1, name: "学习概览" });
    expect(document.documentElement.dataset.surface).toBe("camp");
    expect(document.documentElement.dataset.surfaceTheme).toBe("light");
    expect(document.documentElement.dataset.homeTheme).toBe("light");
    expect(document.documentElement.dataset.workbenchTheme).toBe("dark");
  });

  it("renders Left Rail micro-landscape, Course Switcher, clickable ProgressTrack, and in-place Chapters/Files views without a 4th column", async () => {
    const root = "/work/go-rail";
    const client = new FakeCoreClient({
      settings: { ...DEFAULT_SETTINGS, locale: "en-US" },
      pickedPaths: { workspaceDir: root },
      workspaceProgress: {
        [root]: {
          completedExercises: 1,
          totalExercises: 2,
          runningChapterId: null,
          chapters: {
            "ex-0": { completionState: "completed", lastCheckResults: [], selfChecks: {} },
            "ex-1": {
              completionState: "in_progress",
              lastCheckResults: [
                {
                  checkId: "ex-1:check-1",
                  status: "failed",
                  durationMs: 12,
                  diffs: [],
                  rawOutput: "HTTP 500",
                  testCases: [],
                  error: null,
                },
              ],
              selfChecks: {},
            },
          },
        },
      },
    });
    client.writeDiskFile(root, "main.go", "package main\n");
    client.writeDiskFile(root, "task-api/server.go", "package main\n");

    const user = userEvent.setup();
    render(<App client={client} />);

    await user.click(await screen.findByRole("button", { name: "Start" }));
    await user.click(await screen.findByRole("button", { name: "Choose Workspace" }));

    const leftRail = await screen.findByTestId("workshop-left-rail");
    expect(leftRail.querySelector(".desk-ridge canvas.lab-valley")).toBeInTheDocument();

    // Chapters view is active by default and lists both guide and exercise chapters with states
    expect(within(leftRail).getByText("Guide")).toBeInTheDocument();
    expect(within(leftRail).getAllByText("Exercise").length).toBeGreaterThanOrEqual(2);
    expect(within(leftRail).getByText("task-api/main.go")).toBeInTheDocument();

    const ex0Row = leftRail.querySelector('[data-chapter-id="ex-0"]');
    const ex1Row = leftRail.querySelector('[data-chapter-id="ex-1"]');
    expect(ex0Row?.querySelector(".step-dot")).toHaveAttribute("data-state", "passed");
    expect(ex1Row?.querySelector(".step-dot")).toHaveAttribute("data-state", "failure");

    // Clickable ProgressTrack jumps to chapter
    const progressTrack = within(leftRail).getByRole("group", { name: /progress/i });
    const segments = within(progressTrack).getAllByRole("button");
    expect(segments.length).toBeGreaterThanOrEqual(2);
    await user.click(segments[0]);
    expect(await screen.findByRole("heading", { level: 2, name: /Exercise 0/ })).toBeInTheDocument();

    // Course switcher opens CommandPalette in courses mode
    await user.click(screen.getByTestId("workshop-course-switcher"));
    const palette = await screen.findByTestId("command-palette");
    expect(
      within(palette).getByRole("option", { name: /TypeScript Data Pipeline Lab/ })
    ).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByTestId("command-palette")).not.toBeInTheDocument();

    // Switch Left Rail in-place to Files view (no separate 4th column in center editor)
    await user.click(within(leftRail).getByRole("button", { name: "Files" }));
    const fileNav = within(leftRail).getByRole("navigation", { name: "Files" });
    expect(fileNav).toBeInTheDocument();
    expect(screen.queryByTestId("file-tree-splitter")).not.toBeInTheDocument();

    // Open file from Left Rail tree
    await user.click(within(fileNav).getByRole("button", { name: "main.go" }));
    expect(await screen.findByRole("textbox", { name: "Edit main.go" })).toHaveValue("package main\n");

    // Create a nested file right from Left Rail Files toolbar and locate active file
    await user.click(within(leftRail).getByRole("button", { name: "New file" }));
    const pathInput = within(leftRail).getByRole("textbox", { name: "Path within Workspace" });
    await user.type(pathInput, "pkg/helper.go{Enter}");
    expect(await screen.findByRole("textbox", { name: "Edit pkg/helper.go" })).toBeInTheDocument();

    await user.click(within(leftRail).getByRole("button", { name: "Locate active file" }));
    expect(await within(leftRail).findByRole("button", { name: "helper.go" })).toHaveAttribute(
      "aria-current",
      "true"
    );
  });

  it("collapses both left and right columns in Focus mode (Cmd/Ctrl+B and Escape guard) and supports splitter drag, keyboard resize, and double-click reset", async () => {
    const root = "/work/go-split";
    const client = new FakeCoreClient({
      settings: { ...DEFAULT_SETTINGS, locale: "en-US" },
      pickedPaths: { workspaceDir: root },
    });
    client.writeDiskFile(root, "main.go", "package main\n");

    const user = userEvent.setup();
    render(<App client={client} />);
    await user.click(await screen.findByRole("button", { name: "Start" }));
    await user.click(await screen.findByRole("button", { name: "Choose Workspace" }));

    const wb = await screen.findByTestId("course-workbench");
    const leftRail = screen.getByTestId("workshop-left-rail");
    const rightPane = screen.getByTestId("manual-pane");
    const leftSplitter = screen.getByTestId("left-splitter");
    const rightSplitter = screen.getByTestId("right-splitter");

    vi.spyOn(wb, "getBoundingClientRect").mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 1440,
      bottom: 840,
      width: 1440,
      height: 840,
      toJSON: () => ({}),
    });

    // Left splitter drag + keyboard + double-click reset
    fireEvent.mouseDown(leftSplitter, { clientX: 260 });
    fireEvent.mouseMove(window, { clientX: 300 });
    fireEvent.mouseUp(window);
    expect(leftRail.style.width).toBe("300px");

    fireEvent.keyDown(leftSplitter, { key: "ArrowRight" });
    expect(leftRail.style.width).toBe("324px");

    fireEvent.doubleClick(leftSplitter);
    expect(leftRail.style.width).toBe("");

    // Right splitter drag + keyboard + double-click reset
    fireEvent.mouseDown(rightSplitter, { clientX: 1080 });
    fireEvent.mouseMove(window, { clientX: 1000 });
    fireEvent.mouseUp(window);
    expect(rightPane.style.width).toBe("440px");

    fireEvent.keyDown(rightSplitter, { key: "ArrowRight" });
    expect(rightPane.style.width).toBe("416px");

    fireEvent.doubleClick(rightSplitter);
    expect(rightPane.style.width).toBe("");

    // Ctrl+B collapses BOTH left and right columns
    fireEvent.keyDown(window, { key: "b", ctrlKey: true });
    expect(wb).toHaveClass("is-focus");
    expect(leftRail).toHaveAttribute("hidden");
    expect(rightPane).toHaveAttribute("hidden");

    // Escape restores 3-column layout when no modal/popover/input is active
    fireEvent.keyDown(window, { key: "Escape" });
    expect(wb).not.toHaveClass("is-focus");
    expect(leftRail).not.toHaveAttribute("hidden");
    expect(rightPane).not.toHaveAttribute("hidden");

    // Enter focus mode via topbar button; Escape inside an open Settings dialog must NOT exit focus mode
    await user.click(screen.getByTestId("workshop-focus-toggle"));
    expect(wb).toHaveClass("is-focus");
    await user.click(screen.getByTestId("workshop-settings-button"));
    expect(await screen.findByRole("dialog", { name: "Settings" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "Settings" })).not.toBeInTheDocument();
    expect(wb).toHaveClass("is-focus");
  });

  it("shows WorkshopGateCard for untrusted external course and unbound workspace while keeping Right Pane readable and blocking writes/execution", async () => {
    const source = "/courses/external.md";
    const untrustedCourse: LoadedCourse = {
      ...createBuiltinGoCourseFixture("en-US"),
      courseId: "external-go-guide",
      title: "External Go Guide",
      source: { kind: "localMarkdown", path: source },
      isBuiltin: false,
      trusted: false,
    };
    const client = new FakeCoreClient({
      settings: { ...DEFAULT_SETTINGS, locale: "en-US" },
      pickedPaths: { workspaceDir: "/work/ext" },
      localCourses: { [source]: untrustedCourse },
    });

    const user = userEvent.setup();
    render(<App client={client} />);

    await user.click(await screen.findByRole("button", { name: "Import Course" }));
    await user.type(screen.getByLabelText("Local Markdown file path"), source);
    await user.click(screen.getByRole("button", { name: "Open Markdown Manual" }));

    // Center shows WorkshopGateCard for untrusted course; Right Pane still displays read-only manual
    const gate = await screen.findByTestId("workshop-gate-card");
    expect(within(gate).getByText("Read-only preview")).toBeInTheDocument();
    expect(within(gate).getByText(source)).toBeInTheDocument();
    expect(within(gate).getByRole("button", { name: "Trust this Course" })).toBeInTheDocument();
    expect(screen.getByTestId("manual-pane")).toBeVisible();
    expect(screen.getByRole("heading", { level: 2, name: /Exercise 0/ })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Run command" })).not.toBeInTheDocument();

    // Grant trust -> central gate transitions to Choose Workspace (still blocking writes until bound)
    await user.click(within(gate).getByRole("button", { name: "Trust this Course" }));
    const trustDialog = await screen.findByRole("dialog", { name: "Trust this local Course?" });
    await user.click(within(trustDialog).getByRole("button", { name: "Trust this Course" }));

    await waitFor(() => {
      expect(within(screen.getByTestId("workshop-gate-card")).getByRole("button", { name: "Choose Workspace" })).toBeInTheDocument();
    });
    expect(screen.getByTestId("manual-pane")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();
  });

  it("reflects running chapter state in Left Rail, supports bottom splitter resize, and guards Escape focus restore when typing or viewing PreflightPopover", async () => {
    const root = "/work/go-running";
    const client = new FakeCoreClient({
      settings: { ...DEFAULT_SETTINGS, locale: "en-US" },
      pickedPaths: { workspaceDir: root },
    });
    client.writeDiskFile(root, "main.go", "package main\n");

    const user = userEvent.setup();
    render(<App client={client} />);
    await user.click(await screen.findByRole("button", { name: "Start" }));
    await user.click(await screen.findByRole("button", { name: "Choose Workspace" }));

    // Emit runningChapterId progress -> Left Rail chapter dot reflects "running"
    act(() => {
      client.emitEvent({
        type: "progressUpdated",
        payload: {
          workspaceId: 1,
          completedExercises: 0,
          totalExercises: 2,
          runningChapterId: "ex-0",
          chapters: {},
        },
      });
    });
    const leftRail = screen.getByTestId("workshop-left-rail");
    const ex0Dot = leftRail.querySelector('[data-chapter-id="ex-0"] .step-dot');
    expect(ex0Dot).toHaveAttribute("data-state", "running");

    // Open Check results tab to mount bottom splitter and verify keyboard resize + double-click reset
    await user.click(screen.getByRole("tab", { name: /Check results/ }));
    const bottomSplitter = await screen.findByTestId("terminal-splitter");
    const resultsPanel = screen.getByRole("tabpanel", { name: /Check results/ });
    fireEvent.keyDown(bottomSplitter, { key: "ArrowUp" });
    expect(resultsPanel.style.height).not.toBe("");
    fireEvent.doubleClick(bottomSplitter);
    expect(resultsPanel.style.height).toBe("");

    // Open main.go in editor and enter Focus Mode
    await user.click(within(leftRail).getByRole("button", { name: "Files" }));
    await user.click(await within(leftRail).findByRole("button", { name: "main.go" }));
    const editor = await screen.findByRole("textbox", { name: "Edit main.go" });

    const wb = screen.getByTestId("course-workbench");
    await user.click(screen.getByTestId("workshop-focus-toggle"));
    expect(wb).toHaveClass("is-focus");

    // Pressing Escape while focused inside fallback code editor restores 3-column layout
    editor.focus();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(wb).not.toHaveClass("is-focus");

    // Re-enter Focus Mode; pressing Escape inside a simulated Monaco editor inputarea restores 3-column layout
    await user.click(screen.getByTestId("workshop-focus-toggle"));
    expect(wb).toHaveClass("is-focus");
    const monacoHost = document.createElement("div");
    monacoHost.className = "monaco-editor";
    const monacoInput = document.createElement("textarea");
    monacoInput.className = "inputarea";
    const suggestWidget = document.createElement("div");
    suggestWidget.className = "suggest-widget visible";
    monacoHost.append(monacoInput, suggestWidget);
    document.body.appendChild(monacoHost);
    try {
      // Visible Monaco widget blocks Focus Mode exit
      monacoInput.focus();
      fireEvent.keyDown(window, { key: "Escape" });
      expect(wb).toHaveClass("is-focus");

      // Once widget closes, Escape from Monaco inputarea exits Focus Mode
      suggestWidget.classList.remove("visible");
      fireEvent.keyDown(window, { key: "Escape" });
      expect(wb).not.toHaveClass("is-focus");
    } finally {
      monacoHost.remove();
    }

    // Re-enter Focus Mode; Escape inside an ordinary non-editor input must NOT exit Focus Mode
    await user.click(screen.getByTestId("workshop-focus-toggle"));
    expect(wb).toHaveClass("is-focus");
    const plainInput = document.createElement("input");
    document.body.appendChild(plainInput);
    try {
      plainInput.focus();
      fireEvent.keyDown(window, { key: "Escape" });
      expect(wb).toHaveClass("is-focus");
    } finally {
      plainInput.remove();
    }

    // Opening PreflightPopover in WorkshopTopBar and pressing Escape closes popover without exiting Focus Mode
    const envBtn = within(screen.getByTestId("workshop-topbar")).getByRole("button", {
      name: /Runtimes/,
    });
    await user.click(envBtn);
    expect(screen.getByRole("dialog", { name: "Runtimes" })).toBeVisible();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "Runtimes" })).not.toBeInTheDocument();
    expect(wb).toHaveClass("is-focus");

    // Now pressing Escape with no popover/input active restores 3-column layout
    await user.keyboard("{Escape}");
    expect(wb).not.toHaveClass("is-focus");
  });

  it("blocks Cmd/Ctrl+Enter, Cmd/Ctrl+S, and inline-diff Escape when CommandPalette or ShortcutsModal is open", async () => {
    const root = "/work/go-overlay-guard";
    const client = new FakeCoreClient({
      settings: { ...DEFAULT_SETTINGS, locale: "en-US" },
      pickedPaths: { workspaceDir: root },
      chapterSolutions: {
        "ex-1": { "task-api/main.go": "package main\n// solution\n" },
      },
    });
    client.writeDiskFile(root, "task-api/main.go", "package main\n");

    const user = userEvent.setup();
    render(<App client={client} />);
    await user.click(await screen.findByRole("button", { name: "Start" }));
    await user.click(await screen.findByRole("button", { name: "Choose Workspace" }));

    // Select ex-1 (which has automated checks + entryFile task-api/main.go)
    const leftRail = screen.getByTestId("workshop-left-rail");
    await user.click(leftRail.querySelector('[data-chapter-id="ex-1"]') as HTMLElement);

    // Open task-api/main.go and edit it so Cmd/Ctrl+S would save if leaked
    await user.click(within(leftRail).getByRole("button", { name: "Files" }));
    await user.click(await within(leftRail).findByRole("button", { name: /task-api/ }));
    await user.click(await within(leftRail).findByRole("button", { name: "main.go" }));
    const editor = await screen.findByRole("textbox", { name: "Edit task-api/main.go" });
    fireEvent.change(editor, { target: { value: "package main\n// edited\n" } });

    // Open CommandPalette via Ctrl+K
    await user.keyboard("{Control>}k{/Control}");
    expect(await screen.findByTestId("command-palette")).toBeInTheDocument();

    const logCountBefore = client.commandLog.length;
    fireEvent.keyDown(window, { key: "Enter", ctrlKey: true });
    fireEvent.keyDown(window, { key: "s", ctrlKey: true });
    await act(async () => {
      await Promise.resolve();
    });
    const leaked = client.commandLog
      .slice(logCountBefore)
      .filter((cmd) => cmd.type === "runChecks" || cmd.type === "writeWorkspaceFile");
    expect(leaked).toEqual([]);

    // Close CommandPalette with Escape
    await user.keyboard("{Escape}");
    expect(screen.queryByTestId("command-palette")).not.toBeInTheDocument();

    // Open inline reference solution diff, then open CommandPalette on top
    await user.click(screen.getAllByRole("button", { name: "Compare reference" })[0]);
    expect(await screen.findByTestId("inline-diff-view")).toBeInTheDocument();

    await user.keyboard("{Control>}k{/Control}");
    expect(await screen.findByTestId("command-palette")).toBeInTheDocument();

    // Escape must close CommandPalette ONLY and leave inline diff open
    await user.keyboard("{Escape}");
    expect(screen.queryByTestId("command-palette")).not.toBeInTheDocument();
    expect(screen.getByTestId("inline-diff-view")).toBeInTheDocument();

    // Second Escape closes inline diff
    await user.keyboard("{Escape}");
    expect(screen.queryByTestId("inline-diff-view")).not.toBeInTheDocument();
  });
});
