import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import { App } from "../App";
import { DEFAULT_SETTINGS, type PreflightReport } from "../core/contracts";
import { createBuiltinGoCourseFixture, FakeCoreClient } from "./fakeCoreClient";

beforeEach(() => localStorage.clear());

const firstRoot = "/work/first";
const secondRoot = "/work/second";

async function openWorkspace() {
  const client = new FakeCoreClient({
    settings: { ...DEFAULT_SETTINGS, locale: "en-US" },
    pickedPaths: { workspaceDir: firstRoot },
  });
  client.writeDiskFile(firstRoot, "main.go", "package main\n");
  client.writeDiskFile(firstRoot, "other.go", "package other\n");
  const user = userEvent.setup();
  render(<App client={client} />);
  await user.click(await screen.findByRole("button", { name: "Start" }));
  await user.click(await screen.findByRole("button", { name: "Choose Workspace" }));
  const files = await screen.findByRole("button", { name: "Files" });
  expect(files).toHaveAttribute("aria-pressed", "false");
  await user.click(files);
  await user.click(await screen.findByRole("button", { name: "main.go" }));
  const editor = await screen.findByRole("textbox", { name: "Edit main.go" });
  return { client, user, editor };
}

it("refreshes a clean file and requires a decision before replacing an edited draft", async () => {
  const { client, user, editor } = await openWorkspace();
  act(() => client.writeDiskFile(firstRoot, "main.go", "// external\n"));
  await waitFor(() => expect(editor).toHaveValue("// external\n"));
  expect(screen.queryByText("Changed on disk")).not.toBeInTheDocument();

  fireEvent.change(editor, { target: { value: "// my draft\n" } });
  act(() => client.writeDiskFile(firstRoot, "main.go", "// more external\n"));
  expect(await screen.findByText("Changed on disk")).toBeInTheDocument();
  expect(editor).toHaveValue("// my draft\n");
  await user.click(screen.getByRole("button", { name: "Keep draft" }));
  expect(screen.queryByText("Changed on disk")).not.toBeInTheDocument();
  expect(editor).toHaveValue("// my draft\n");
  fireEvent.keyDown(editor, { key: "s", ctrlKey: true });
  await screen.findByText("All changes saved");

  act(() => client.writeDiskFile(firstRoot, "main.go", "// later\n"));
  await waitFor(() => expect(editor).toHaveValue("// later\n"));
  fireEvent.change(editor, { target: { value: "// local again\n" } });
  act(() => client.writeDiskFile(firstRoot, "main.go", "// disk wins\n"));
  await user.click(await screen.findByRole("button", { name: "Load disk version" }));
  expect(editor).toHaveValue("// disk wins\n");
});

it("keeps drafts on cancel and saves to the original Workspace before switching", async () => {
  const { client, user, editor } = await openWorkspace();
  fireEvent.change(editor, { target: { value: "// save me\n" } });
  client.setPickedPath("workspaceDir", secondRoot);
  await user.click(screen.getByRole("button", { name: "Change Workspace" }));
  let dialog = await screen.findByRole("dialog");
  await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
  expect(editor).toHaveValue("// save me\n");

  await user.click(screen.getByRole("button", { name: "Change Workspace" }));
  dialog = await screen.findByRole("dialog");
  await user.click(within(dialog).getByRole("button", { name: "Save and switch" }));
  expect(await screen.findByText(secondRoot)).toBeInTheDocument();
  expect(client.commandLog.filter(({ type }) => type === "writeWorkspaceFile")).toEqual([
    { type: "writeWorkspaceFile", payload: { workspaceId: 1, path: "main.go", text: "// save me\n", expectedRevision: "1" } },
  ]);
});

it("keeps a local Course in preview until confirmation and locks it again on revocation", async () => {
  const source = "/courses/guide.md";
  const client = new FakeCoreClient({
    settings: { ...DEFAULT_SETTINGS, locale: "en-US" },
    pickedPaths: { workspaceDir: firstRoot },
    localCourses: {
      [source]: {
        ...createBuiltinGoCourseFixture(),
        courseId: "local-guide",
        title: "Local Guide",
        source: { kind: "localMarkdown", path: source },
        isBuiltin: false,
        trusted: false,
      },
    },
  });
  client.writeDiskFile(firstRoot, "hello.go", "package hello");
  const user = userEvent.setup();
  render(<App client={client} />);
  await user.click(await screen.findByRole("button", { name: "Import Course" }));
  await user.type(screen.getByLabelText("Local Markdown file path"), source);
  await user.click(screen.getByRole("button", { name: "Open Markdown Manual" }));

  expect(await screen.findByText("Read-only preview")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Choose Workspace" })).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Trust this Course" }));
  const confirmation = await screen.findByRole("dialog", { name: "Trust this local Course?" });
  expect(client.commandLog.some(({ type }) => type === "grantTrust")).toBe(false);
  await user.click(within(confirmation).getByRole("button", { name: "Trust this Course" }));
  await user.click(await screen.findByRole("button", { name: "Choose Workspace" }));
  expect(await screen.findByRole("button", { name: "Open in IDE" })).toBeEnabled();

  await user.click(screen.getByRole("button", { name: "Revoke trust" }));
  expect(await screen.findByText("Read-only preview")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Open in IDE" })).not.toBeInTheDocument();
});

it("discards the draft only after a Workspace switch succeeds and reopens the original from recents", async () => {
  const { client, user, editor } = await openWorkspace();
  fireEvent.change(editor, { target: { value: "discard this" } });
  client.setPickedPath("workspaceDir", secondRoot);
  client.failNext("bindWorkspace", { code: "INVALID_WORKSPACE_PATH" });
  await user.click(screen.getByRole("button", { name: "Change Workspace" }));
  await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Discard changes" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(editor).toHaveValue("discard this");

  await user.click(screen.getByRole("button", { name: "Change Workspace" }));
  await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Discard changes" }));
  expect(await screen.findByText(secondRoot)).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Back to Home" }));
  await user.click(await screen.findByRole("button", { name: "Workspaces" }));
  await user.click(await screen.findByRole("button", { name: /\/work\/first/ }));
  await user.click(await screen.findByRole("button", { name: "Files" }));
  await user.click(await screen.findByRole("button", { name: "main.go" }));
  expect(await screen.findByRole("textbox", { name: "Edit main.go" })).toHaveValue("package main\n");
});

it("shows a conflict for a background tab and keeps one tab when its path is created again", async () => {
  const { client, user, editor } = await openWorkspace();
  fireEvent.change(editor, { target: { value: "keep this draft" } });
  await user.click(screen.getByRole("button", { name: "other.go" }));
  act(() => client.deleteDiskFile(firstRoot, "main.go"));
  expect(await screen.findByText("Deleted on disk")).toBeInTheDocument();

  const leftRail = screen.getByTestId("workshop-left-rail");
  await user.click(within(leftRail).getByRole("button", { name: "New file" }));
  await user.type(within(leftRail).getByRole("textbox", { name: "Path within Workspace" }), "main.go");
  await user.click(within(leftRail).getAllByRole("button", { name: "New file" })[1]);
  expect(await screen.findByRole("textbox", { name: "Edit main.go" })).toHaveValue("keep this draft");
  expect(screen.getAllByRole("tab", { name: /main.go/ })).toHaveLength(1);
  expect(await screen.findByText("Changed on disk")).toBeInTheDocument();
});

it("shows active language status, links to runtime settings, and keeps editing after degradation", async () => {
  const { client, user } = await openWorkspace();
  const syncs = () => client.commandLog.filter((command) => command.type === "syncLanguageDocument");
  expect(syncs()).toEqual([{
    type: "syncLanguageDocument",
    payload: { workspaceId: 1, version: 1, document: { path: "main.go", text: "package main\n" } },
  }]);
  const status = (path: string, version: number, state: "missing" | "ready" | "degraded") => {
    act(() => client.emitEvent({
      type: "languageStatusChanged",
      payload: { workspaceId: 1, path, version, language: "Go", status: state },
    }));
  };
  const runtimeReport: PreflightReport = {
    revision: 1,
    checked: true,
    probing: false,
    installingCount: 0,
    installDir: "/codelab/runtimes",
    languages: [{
      language: "Go",
      status: "warn",
      system: [],
      lsp: { tool: "gopls", status: "missing", value: null, executable: null, problem: null },
      managed: null,
      selected: null,
      preferManaged: false,
      canInstall: true,
      install: null,
    }],
    tools: [],
    goProxy: null,
  };
  act(() => client.emitEvent({ type: "preflightUpdated", payload: runtimeReport }));
  status("main.go", 1, "missing");
  await user.click(await screen.findByRole("button", { name: "Go LSP missing" }));
  const settings = await screen.findByRole("dialog");
  expect(within(settings).getByRole("tab", { name: "4-Language Runtimes" })).toHaveAttribute("aria-selected", "true");
  expect(within(settings).getByRole("button", { name: "Install Managed Runtime for Go" })).toHaveFocus();
  await user.click(within(settings).getByRole("button", { name: "Close" }));

  status("main.go", 1, "ready");
  await screen.findByRole("button", { name: "Go LSP ready" });
  expect(screen.queryByRole("button", { name: "Go LSP missing" })).not.toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "other.go" }));
  expect(syncs().at(-1)?.payload.document?.path).toBe("other.go");
  status("main.go", 1, "ready");
  expect(screen.queryByRole("button", { name: "Go LSP ready" })).not.toBeInTheDocument();
  status("other.go", 2, "degraded");
  await screen.findByRole("button", { name: "Go LSP degraded" });
  const otherEditor = screen.getByRole("textbox", { name: "Edit other.go" });
  fireEvent.change(otherEditor, { target: { value: "package other\n// still editing" } });
  fireEvent.keyDown(otherEditor, { key: "s", ctrlKey: true });
  await screen.findByText("All changes saved");
  await user.click(screen.getByRole("button", { name: "Next Chapter" }));
  await user.click(screen.getAllByRole("button", { name: "Run command" })[0]);
  await waitFor(() => expect(client.commandLog.some(({ type }) => type === "runCommandBlock")).toBe(true));
  await user.click(screen.getByRole("button", { name: "Run checks" }));
  await waitFor(() => expect(client.commandLog.some(({ type }) => type === "runChecks")).toBe(true));
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("remembers each Workspace's lastChapterId independently across reopen", async () => {
  const client = new FakeCoreClient({
    settings: { ...DEFAULT_SETTINGS, locale: "en-US" },
    pickedPaths: { workspaceDir: firstRoot },
  });
  const user = userEvent.setup();
  render(<App client={client} />);

  await user.click(await screen.findByRole("button", { name: "Start" }));
  await user.click(await screen.findByRole("button", { name: "Choose Workspace" }));
  expect(await screen.findByRole("heading", { name: "Exercise 0: Write Down the System Rules" })).toBeInTheDocument();

  // Navigate first Workspace to Exercise 1.
  await user.click(screen.getByRole("button", { name: "Next Chapter" }));
  expect(await screen.findByRole("heading", { name: "Exercise 1: Complete a Single Request Round-Trip" })).toBeInTheDocument();
  await waitFor(() =>
    expect(client.commandLog).toContainEqual({
      type: "setWorkspaceChapter",
      payload: { chapterId: "ex-1" },
    })
  );

  // Switch to second Workspace and navigate to the guide chapter.
  client.setPickedPath("workspaceDir", secondRoot);
  await user.click(screen.getByRole("button", { name: "Change Workspace" }));
  expect(await screen.findByText(secondRoot)).toBeInTheDocument();
  expect(await screen.findByRole("heading", { name: "Exercise 0: Write Down the System Rules" })).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Previous Chapter" }));
  await waitFor(() =>
    expect(client.commandLog).toContainEqual({
      type: "setWorkspaceChapter",
      payload: { chapterId: "workspace-setup" },
    })
  );

  // Return home and reopen first Workspace -> resumes at Exercise 1.
  await user.click(screen.getByRole("button", { name: "Back to Home" }));
  await user.click(await screen.findByRole("button", { name: "Workspaces" }));
  await user.click(await screen.findByRole("button", { name: /\/work\/first/ }));
  expect(await screen.findByRole("heading", { name: "Exercise 1: Complete a Single Request Round-Trip" })).toBeInTheDocument();

  // Return home and reopen second Workspace -> resumes at guide chapter (workspace-setup).
  await user.click(screen.getByRole("button", { name: "Back to Home" }));
  await user.click(await screen.findByRole("button", { name: "Workspaces" }));
  await user.click(await screen.findByRole("button", { name: /\/work\/second/ }));
  expect(await screen.findByText(/Choose an empty local directory/)).toBeInTheDocument();
});

it("advances past completed lastChapterId and safely degrades deleted lastChapterId on reopen", async () => {
  const thirdRoot = "/work/third";
  const client = new FakeCoreClient({
    settings: { ...DEFAULT_SETTINGS, locale: "en-US" },
    recents: [
      {
        workspacePath: firstRoot,
        courseId: "go-goframe-practice",
        courseTitle: "Go / GoFrame Practical Lab",
        language: "Go",
        courseSource: { kind: "builtin", courseId: "go-goframe-practice" },
        completedExercises: 1,
        totalExercises: 2,
        lastOpenedAt: "2026-04-01T10:00:00Z",
        lastChapterId: "ex-0",
      },
      {
        workspacePath: secondRoot,
        courseId: "go-goframe-practice",
        courseTitle: "Go / GoFrame Practical Lab",
        language: "Go",
        courseSource: { kind: "builtin", courseId: "go-goframe-practice" },
        completedExercises: 0,
        totalExercises: 2,
        lastOpenedAt: "2026-04-01T09:00:00Z",
        lastChapterId: "deleted-chapter-id",
      },
      {
        workspacePath: thirdRoot,
        courseId: "go-goframe-practice",
        courseTitle: "Go / GoFrame Practical Lab",
        language: "Go",
        courseSource: { kind: "builtin", courseId: "go-goframe-practice" },
        completedExercises: 2,
        totalExercises: 2,
        lastOpenedAt: "2026-04-01T08:00:00Z",
        lastChapterId: "ex-1",
      },
    ],
    workspaceProgress: {
      [firstRoot]: {
        completedExercises: 1,
        totalExercises: 2,
        runningChapterId: null,
        chapters: {
          "ex-0": { completionState: "completed", lastCheckResults: [], selfChecks: {} },
        },
      },
      [thirdRoot]: {
        completedExercises: 2,
        totalExercises: 2,
        runningChapterId: null,
        chapters: {
          "ex-0": { completionState: "completed", lastCheckResults: [], selfChecks: {} },
          "ex-1": { completionState: "completed", lastCheckResults: [], selfChecks: {} },
        },
      },
    },
  });

  const user = userEvent.setup();
  render(<App client={client} />);

  // 1) lastChapterId is completed -> advances to next incomplete exercise (ex-1).
  await user.click(await screen.findByRole("button", { name: "Workspaces" }));
  await user.click(await screen.findByRole("button", { name: /\/work\/first/ }));
  expect(await screen.findByRole("heading", { name: "Exercise 1: Complete a Single Request Round-Trip" })).toBeInTheDocument();

  // 2) lastChapterId no longer exists -> safely degrades to first incomplete exercise (ex-0).
  await user.click(screen.getByRole("button", { name: "Back to Home" }));
  await user.click(await screen.findByRole("button", { name: "Workspaces" }));
  await user.click(await screen.findByRole("button", { name: /\/work\/second/ }));
  expect(await screen.findByRole("heading", { name: "Exercise 0: Write Down the System Rules" })).toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();

  // 3) All exercises completed -> stays stably on valid lastChapterId (ex-1).
  await user.click(screen.getByRole("button", { name: "Back to Home" }));
  await user.click(await screen.findByRole("button", { name: "Workspaces" }));
  await user.click(await screen.findByRole("button", { name: /\/work\/third/ }));
  expect(await screen.findByRole("heading", { name: "Exercise 1: Complete a Single Request Round-Trip" })).toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("renders polished central editor topbar tabs, custom External IDE select (zero native select), and bottom status bar with language indicator, relative path, and LSP badge", async () => {
  const { client, user, editor } = await openWorkspace();
  expect(document.querySelectorAll("select")).toHaveLength(0);

  // Open second file so multi-file tab strip has 2 tabs
  await user.click(screen.getByRole("button", { name: "other.go" }));
  const tablist = within(screen.getByTestId("editor-topbar")).getByRole("tablist", {
    name: "Open files",
  });
  const tabs = within(tablist).getAllByRole("tab");
  expect(tabs).toHaveLength(2);
  expect(tabs[1]).toHaveAttribute("aria-selected", "true");

  // Keyboard ArrowLeft switches back to main.go tab
  tabs[1].focus();
  fireEvent.keyDown(tabs[1], { key: "ArrowLeft" });
  expect(tabs[0]).toHaveAttribute("aria-selected", "true");

  // Editing marks dirty dot and enables Save button
  fireEvent.change(editor, { target: { value: "package main\n// edited\n" } });
  expect(within(tabs[0]).getByRole("img", { name: "Unsaved changes" })).toBeInTheDocument();
  expect(within(screen.getByTestId("editor-topbar")).getByRole("button", { name: "Save" })).toBeEnabled();

  // Utility bar has custom External IDE Select (zero native <select>)
  const utilityBar = screen.getByTestId("editor-utility-bar");
  const ideCombo = within(utilityBar).getByRole("combobox", { name: "External IDE" });
  await user.click(ideCombo);
  await user.click(screen.getByRole("option", { name: "Cursor" }));
  expect(ideCombo).toHaveTextContent("Cursor");
  expect(document.querySelectorAll("select")).toHaveLength(0);

  // Bottom status bar displays language indicator, relative path, and live LSP status badge
  const statusBar = screen.getByTestId("editor-status-bar");
  expect(within(statusBar).getByTestId("editor-language-indicator")).toHaveTextContent("Go");
  expect(within(statusBar).getByText("main.go")).toBeInTheDocument();
  expect(within(statusBar).getByText("Unsaved changes")).toBeInTheDocument();

  act(() =>
    client.emitEvent({
      type: "languageStatusChanged",
      payload: { workspaceId: 1, path: "main.go", version: 3, language: "Go", status: "ready" },
    })
  );
  const lspBadge = await within(statusBar).findByTestId("editor-lsp-badge");
  expect(lspBadge).toHaveTextContent("Go LSP ready");
  expect(lspBadge).toHaveAttribute("data-lsp-status", "ready");
});
