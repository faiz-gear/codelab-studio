import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import { App } from "../App";
import type { AppCommand, AppResponse, LoadedCourse } from "../core/contracts";
import { createBuiltinGoCourseFixture, FakeCoreClient } from "./fakeCoreClient";

const repo = "https://example.test/team/course";
const draftPath = "/author/pack";

function pack(source: LoadedCourse["source"], chapterTitle: string): LoadedCourse {
  const course = createBuiltinGoCourseFixture();
  return {
    ...course, source, title: "A Course Pack", isBuiltin: false, trusted: false,
    chapters: course.chapters.slice(2).map((chapter) => ({ ...chapter, title: chapterTitle })),
    totalExercises: 1,
  };
}

class DraftClient extends FakeCoreClient {
  private course = pack({ kind: "localPack", path: draftPath }, "Original exercise");
  private existing = false;
  private trusted = false;
  private brokenManifestOnOpen = false;
  private conflictNextWrite = false;

  setBrokenManifestOnOpen(broken: boolean) {
    this.brokenManifestOnOpen = broken;
  }

  setConflictNextWrite(conflict: boolean) {
    this.conflictNextWrite = conflict;
  }

  override async dispatch(command: AppCommand): Promise<AppResponse> {
    switch (command.type) {
      case "createCourseDraft":
      case "openCourseDraft":
        this.existing = command.type === "openCourseDraft";
        this.commandLog.push(command);
        this.writeDiskFile(draftPath, "README.md", "Original exercise");
        this.writeDiskFile(draftPath, "codelab.json", this.brokenManifestOnOpen ? "broken" : "valid");
        this.writeDiskFile(draftPath, ".codelab-checks.json", "valid");
        return { type: "courseDraft", payload: {
          id: 41, root: draftPath, files: ["README.md", "codelab.json", ".codelab-checks.json"],
          preview: this.brokenManifestOnOpen
            ? {
                course: null,
                diagnostics: [{
                  path: "codelab.json",
                  error: {
                    code: "COURSE_MANIFEST_INVALID",
                    details: {
                      field: "language",
                      line: "4",
                      column: "15",
                      reasonCode: "UNSUPPORTED_LANGUAGE",
                    },
                  },
                }],
              }
            : { course: this.course, diagnostics: [] },
          requiresRegistryTrust: this.existing,
        } };
      case "readCourseDraftFile":
        return { type: "workspaceFile", payload: this.readDiskFile(draftPath, command.payload.path)! };
      case "previewCourseDraft": {
        const manual = command.payload.edits.find((edit) => edit.path === "README.md")?.text;
        const manifestEdit = command.payload.edits.find((edit) => edit.path === "codelab.json")?.text;
        const manifestDisk = this.readDiskFile(draftPath, "codelab.json");
        const manifest = manifestEdit ?? (manifestDisk?.kind === "text" ? manifestDisk.text : "valid");
        const checks = command.payload.edits.find((edit) => edit.path === ".codelab-checks.json")?.text;
        if (manifest === "broken") {
          return {
            type: "draftPreview",
            payload: {
              course: null,
              diagnostics: [{
                path: "codelab.json",
                error: {
                  code: "COURSE_MANIFEST_INVALID",
                  details: {
                    field: "language",
                    line: "4",
                    column: "15",
                    reasonCode: "UNSUPPORTED_LANGUAGE",
                  },
                },
              }],
            },
          };
        }
        return { type: "draftPreview", payload: {
          course: manual ? pack(this.course.source, manual) : this.course,
          diagnostics: checks === "invalid" ? [{
            path: ".codelab-checks.json",
            error: { code: "COURSE_CHECKS_INVALID", details: { field: "chapters[0].checks[0].type", reasonCode: "UNSUPPORTED_CHECK_TYPE" } },
          }] : [],
        } };
      }
      case "writeCourseDraftFile":
        this.commandLog.push(command);
        if (this.conflictNextWrite) {
          this.conflictNextWrite = false;
          const external = this.writeDiskFile(draftPath, command.payload.path, "External disk revision");
          return { type: "workspaceFileConflict", payload: external };
        }
        return { type: "workspaceFile", payload: this.writeDiskFile(draftPath, command.payload.path, command.payload.text) };
      case "startTrialWorkspace":
        this.commandLog.push(command);
        if (this.existing && !this.trusted) {
          return { type: "trialTrustRequired", payload: { sourceKind: "localPath", source: draftPath } };
        }
        return { type: "trialWorkspaceOpened", payload: {
          workspace: { id: 71, root: "/trial/isolated", recoveryNotices: [] },
          course: { ...pack(this.course.source, "Revised exercise"), trusted: true },
        } };
      case "grantTrust":
        this.trusted = command.payload.source === draftPath;
        return super.dispatch(command);
      default:
        return super.dispatch(command);
    }
  }
}

beforeEach(() => window.localStorage.clear());

it("opens Git in preview, grants trust by URL, and refreshes in the same Workspace", async () => {
  const source = { kind: "gitPack", url: repo } as const;
  const client = new FakeCoreClient({
    settings: { locale: "en-US" },
    localCourses: { [repo]: pack(source, "Original exercise") },
    pickedPaths: { workspaceDir: "/learner" },
  });
  const user = userEvent.setup();
  render(<App client={client} />);

  await user.click(await screen.findByRole("button", { name: "Import Course" }));
  await user.click(screen.getByRole("button", { name: "Git repository" }));
  await user.type(screen.getByLabelText("Git repository URL"), repo);
  await user.click(screen.getByRole("button", { name: "Fetch Git Course Pack" }));
  expect(await screen.findByRole("heading", { name: "Original exercise" })).toBeVisible();
  expect(screen.queryByRole("button", { name: "Choose Workspace" })).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Trust this Course" }));
  await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Trust this Course" }));
  expect(client.commandLog).toContainEqual({ type: "grantTrust", payload: { sourceKind: "gitRepo", source: repo } });
  await user.click(await screen.findByRole("button", { name: "Choose Workspace" }));
  expect(await screen.findByText("/learner")).toBeVisible();
  expect(screen.getByRole("button", { name: "Open in IDE" })).toBeVisible();

  client.registerLocalCourse(repo, pack(source, "Upstream exercise"));
  await user.click(screen.getByRole("button", { name: "Pull upstream updates" }));
  expect(await screen.findByRole("heading", { name: "Upstream exercise" })).toBeVisible();
  expect(screen.getByText("/learner")).toBeVisible();
});

it("prompts before trying an existing Course Pack and retries only after trust is granted", async () => {
  const client = new DraftClient({ settings: { locale: "en-US" }, pickedPaths: { coursePackDir: draftPath } });
  const user = userEvent.setup();
  render(<App client={client} />);
  await user.click(await screen.findByRole("button", { name: "Import Course" }));
  await user.click(screen.getByRole("button", { name: "Author Course Pack" }));
  await user.click(screen.getByRole("button", { name: "Open existing draft" }));
  await user.click(screen.getByRole("button", { name: "Browse folder" }));
  await user.click(screen.getByRole("button", { name: "Open draft" }));
  const start = await screen.findByRole("button", { name: "Start trial" });
  await waitFor(() => expect(start).toBeEnabled());
  await user.click(start);
  let dialog = await screen.findByRole("dialog", { name: "Trust this local Course?" });
  expect(within(dialog).getByText(draftPath)).toBeVisible();
  expect(client.commandLog.some(({ type }) => type === "grantTrust")).toBe(false);
  await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("button", { name: "Return to draft" })).not.toBeInTheDocument();
  await user.click(start);
  dialog = await screen.findByRole("dialog", { name: "Trust this local Course?" });
  await user.click(within(dialog).getByRole("button", { name: "Trust this Course" }));
  expect(await screen.findByRole("button", { name: "Return to draft" })).toBeVisible();
  expect(client.commandLog.filter(({ type }) => type === "grantTrust" || type === "startTrialWorkspace").slice(-2)).toEqual([
    { type: "grantTrust", payload: { sourceKind: "localPath", source: draftPath } },
    { type: "startTrialWorkspace", payload: { draftId: 41 } },
  ]);
});

it("creates a draft, previews unsaved Markdown and Schema errors, and saves before trial", async () => {
  const client = new DraftClient({ settings: { locale: "en-US" }, pickedPaths: { coursePackDir: draftPath } });
  const user = userEvent.setup();
  render(<App client={client} />);
  await user.click(await screen.findByRole("button", { name: "Import Course" }));
  await user.click(screen.getByRole("button", { name: "Author Course Pack" }));
  await user.type(screen.getByLabelText("Course name"), "Draft Course");
  await user.click(screen.getByRole("combobox", { name: "Language" }));
  await user.click(screen.getByRole("option", { name: "Python" }));
  await user.click(screen.getByRole("button", { name: "Browse folder" }));
  await user.click(screen.getByRole("button", { name: "Create draft" }));
  const manual = await screen.findByRole("textbox", { name: "Source editor" });
  fireEvent.change(manual, { target: { value: "Revised exercise" } });
  expect(await screen.findByRole("heading", { name: "Revised exercise" })).toBeVisible();

  await user.click(screen.getByRole("combobox", { name: "Source file" }));
  await user.click(screen.getByRole("option", { name: ".codelab-checks.json" }));
  const checks = await screen.findByRole("textbox", { name: "Source editor" });
  fireEvent.change(checks, { target: { value: "invalid" } });
  expect(await screen.findByText("chapters[0].checks[0].type")).toBeVisible();
  expect(screen.getByRole("button", { name: "Start trial" })).toBeDisabled();
  fireEvent.change(checks, { target: { value: "valid" } });

  const start = screen.getByRole("button", { name: "Start trial" });
  await waitFor(() => expect(start).toBeEnabled());
  await user.click(start);
  expect(await screen.findByRole("button", { name: "Return to draft" })).toBeVisible();
  expect(client.readDiskFile(draftPath, "README.md")).toMatchObject({ kind: "text", text: "Revised exercise" });
  expect(client.commandLog).toContainEqual({ type: "startTrialWorkspace", payload: { draftId: 41 } });
  await user.click(screen.getByRole("button", { name: "Return to draft" }));
  expect(await screen.findByRole("textbox", { name: "Source editor" })).toBeVisible();
});

it("enters DraftWorkbench from Camp New Course with Workshop shell, independent theme toggle, and Settings modal", async () => {
  const client = new DraftClient({
    settings: { locale: "en-US", homeTheme: "light", workbenchTheme: "dark" },
    pickedPaths: { coursePackDir: draftPath },
  });
  const user = userEvent.setup();
  const { container } = render(<App client={client} />);

  expect(await screen.findByRole("button", { name: "New Course" })).toBeVisible();
  expect(document.documentElement.dataset.surface).toBe("camp");
  expect(document.documentElement.dataset.surfaceTheme).toBe("light");

  await user.click(screen.getByRole("button", { name: "New Course" }));
  await user.type(screen.getByLabelText("Course name"), "Workshop Draft");
  await user.click(screen.getByRole("button", { name: "Browse folder" }));
  await user.click(screen.getByRole("button", { name: "Create draft" }));

  expect(await screen.findByTestId("draft-workbench")).toBeVisible();
  expect(screen.getByTestId("workshop-topbar")).toBeVisible();
  expect(document.documentElement.dataset.surface).toBe("workshop");
  expect(document.documentElement.dataset.surfaceTheme).toBe("dark");
  expect(container.querySelectorAll("select")).toHaveLength(0);

  // Course switcher in left rail is enabled and initial chapter is active
  expect(screen.getByTestId("workshop-course-switcher")).toBeEnabled();
  const leftRail = screen.getByTestId("workshop-left-rail");
  expect(within(leftRail).queryByRole("button", { name: "Files" })).not.toBeInTheDocument();
  expect(within(leftRail).queryByTestId("workshop-rail-mode")).not.toBeInTheDocument();
  const chapterList = screen.getByTestId("workshop-chapter-list");
  expect(within(chapterList).getByRole("button", { current: "step" })).toBeVisible();

  // Workshop theme toggle updates workbenchTheme independently of homeTheme
  await user.click(screen.getByTestId("workshop-theme-toggle"));
  await waitFor(() =>
    expect(document.documentElement.dataset.surfaceTheme).toBe("light")
  );
  expect(client.commandLog).toContainEqual({
    type: "updateSettings",
    payload: { workbenchTheme: "light" },
  });

  // Switch back to dark in Workshop, verify Camp Home stays light
  await user.click(screen.getByTestId("workshop-theme-toggle"));
  await waitFor(() =>
    expect(document.documentElement.dataset.surfaceTheme).toBe("dark")
  );

  // Settings modal opens cleanly from Workshop topbar in authoring mode
  await user.click(screen.getByTestId("workshop-settings-button"));
  expect(screen.getByRole("dialog", { name: "Settings" })).toBeVisible();
  await user.keyboard("{Escape}");
  await waitFor(() =>
    expect(screen.queryByRole("dialog", { name: "Settings" })).not.toBeInTheDocument()
  );

  // Back-to-home restores Camp surface with independent light homeTheme
  await user.click(screen.getByTestId("workshop-back-home"));
  expect(await screen.findByRole("button", { name: "New Course" })).toBeVisible();
  expect(document.documentElement.dataset.surface).toBe("camp");
  expect(document.documentElement.dataset.surfaceTheme).toBe("light");
});

it("renders Workshop preview-unavailable fallback, supports Focus Mode in both modes, and recovers live preview", async () => {
  const client = new DraftClient({
    settings: { locale: "en-US", workbenchTheme: "dark" },
    pickedPaths: { coursePackDir: draftPath },
  });
  client.setBrokenManifestOnOpen(true);
  const user = userEvent.setup();
  render(<App client={client} />);

  await user.click(await screen.findByRole("button", { name: "New Course" }));
  await user.click(screen.getByRole("button", { name: "Open existing draft" }));
  await user.click(screen.getByRole("button", { name: "Browse folder" }));
  await user.click(screen.getByRole("button", { name: "Open draft" }));

  const fallbackShell = await screen.findByTestId("draft-workbench-fallback");
  expect(fallbackShell).toHaveClass("wb--workshop");
  expect(fallbackShell).toHaveAttribute("data-focus", "false");
  const unavailablePane = screen.getByTestId("draft-preview-unavailable");
  expect(unavailablePane).toBeVisible();
  expect(within(unavailablePane).getByText("Course preview unavailable")).toBeVisible();
  expect(within(unavailablePane).getByText("Fix the source diagnostics to restore the Course preview.")).toBeVisible();

  const diagSection = screen.getByRole("region", { name: "Schema diagnostics" });
  expect(within(diagSection).getByText("codelab.json:4:15")).toBeVisible();
  expect(within(diagSection).getByText("language")).toBeVisible();
  expect(
    within(diagSection).getByText("Unsupported Course language (expected Go, JS/TS, Python, or Java).")
  ).toBeVisible();
  expect(within(diagSection).queryByText("UNSUPPORTED_LANGUAGE")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Start trial" })).toBeDisabled();

  // Focus Mode works in preview-unavailable fallback via ⌘/Ctrl + B and restores via Escape
  fireEvent.keyDown(window, { key: "b", metaKey: true });
  expect(fallbackShell).toHaveAttribute("data-focus", "true");
  expect(unavailablePane).not.toBeVisible();

  fireEvent.keyDown(window, { key: "Escape" });
  expect(fallbackShell).toHaveAttribute("data-focus", "false");
  expect(unavailablePane).toBeVisible();

  // Clicking diagnostic file jumps directly to codelab.json and fixing it restores live preview
  await user.click(within(diagSection).getByRole("button", { name: "codelab.json:4:15" }));
  const editor = await screen.findByRole("textbox", { name: "Source editor" });
  await waitFor(() => expect(editor).toHaveValue("broken"));
  fireEvent.change(editor, { target: { value: "valid" } });

  expect(await screen.findByTestId("course-workbench")).toBeVisible();
  expect(screen.queryByTestId("draft-workbench-fallback")).not.toBeInTheDocument();
  expect(await screen.findByRole("heading", { name: "Original exercise" })).toBeVisible();

  // Focus Mode in live-preview DraftWorkbench collapses left rail & right pane
  await user.click(screen.getByTestId("workshop-focus-toggle"));
  expect(screen.getByTestId("course-workbench")).toHaveAttribute("data-focus", "true");
  expect(screen.getByTestId("workshop-left-rail")).not.toBeVisible();
  expect(screen.getByTestId("manual-pane")).not.toBeVisible();

  fireEvent.keyDown(window, { key: "b", ctrlKey: true });
  expect(screen.getByTestId("course-workbench")).toHaveAttribute("data-focus", "false");
  expect(screen.getByTestId("workshop-left-rail")).toBeVisible();
  expect(screen.getByTestId("manual-pane")).toBeVisible();
});

it("supports Cmd/Ctrl+S save, external disk conflict resolution, and Back-to-Home unsaved draft confirmation guard", async () => {
  const client = new DraftClient({
    settings: { locale: "en-US" },
    pickedPaths: { coursePackDir: draftPath },
  });
  const user = userEvent.setup();
  render(<App client={client} />);

  await user.click(await screen.findByRole("button", { name: "New Course" }));
  await user.type(screen.getByLabelText("Course name"), "Guard Draft");
  await user.click(screen.getByRole("button", { name: "Browse folder" }));
  await user.click(screen.getByRole("button", { name: "Create draft" }));

  const editor = await screen.findByRole("textbox", { name: "Source editor" });
  expect(screen.getByTestId("draft-dirty-status")).toHaveTextContent("All changes saved");
  expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();

  // Edit triggers dirty state & Back-to-Home guard (Cancel keeps draft intact)
  fireEvent.change(editor, { target: { value: "Saved via shortcut" } });
  expect(screen.getByTestId("draft-dirty-status")).toHaveTextContent("Unsaved changes");
  expect(screen.getByRole("button", { name: "Save" })).toBeEnabled();

  await user.click(screen.getByTestId("workshop-back-home"));
  const cancelDialog = await screen.findByRole("dialog", {
    name: "Switch Workspace with unsaved changes?",
  });
  await user.click(within(cancelDialog).getByRole("button", { name: "Cancel" }));
  expect(screen.getByTestId("draft-workbench")).toBeVisible();
  expect(editor).toHaveValue("Saved via shortcut");

  // ⌘/Ctrl + S saves draft and clears dirty indicator
  fireEvent.keyDown(window, { key: "s", metaKey: true });
  await waitFor(() =>
    expect(screen.getByTestId("draft-dirty-status")).toHaveTextContent("All changes saved")
  );
  expect(client.readDiskFile(draftPath, "README.md")).toMatchObject({
    kind: "text",
    text: "Saved via shortcut",
  });

  // External disk conflict: Keep draft preserves local edits and allows retry save
  fireEvent.change(editor, { target: { value: "Local conflict edit" } });
  client.setConflictNextWrite(true);
  await user.click(screen.getByRole("button", { name: "Save" }));

  const conflictBar = await screen.findByTestId("draft-conflict-bar");
  expect(conflictBar).toBeVisible();
  expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Start trial" })).toBeDisabled();

  await user.click(within(conflictBar).getByRole("button", { name: "Keep draft" }));
  expect(screen.queryByTestId("draft-conflict-bar")).not.toBeInTheDocument();
  expect(editor).toHaveValue("Local conflict edit");

  // Back-to-Home with Save and switch saves the draft and returns to Camp Home
  await user.click(screen.getByTestId("workshop-back-home"));
  const saveDialog = await screen.findByRole("dialog", {
    name: "Switch Workspace with unsaved changes?",
  });
  await user.click(within(saveDialog).getByRole("button", { name: "Save and switch" }));
  expect(await screen.findByRole("button", { name: "New Course" })).toBeVisible();
  expect(client.readDiskFile(draftPath, "README.md")).toMatchObject({
    kind: "text",
    text: "Local conflict edit",
  });

  // Re-open draft, trigger conflict and choose Load disk version, then Discard changes on Back-to-Home
  await user.click(screen.getByRole("button", { name: "New Course" }));
  await user.click(screen.getByRole("button", { name: "Open existing draft" }));
  await user.click(screen.getByRole("button", { name: "Browse folder" }));
  await user.click(screen.getByRole("button", { name: "Open draft" }));

  const reopenedEditor = await screen.findByRole("textbox", { name: "Source editor" });
  fireEvent.change(reopenedEditor, { target: { value: "Will load disk" } });
  client.setConflictNextWrite(true);
  await user.click(screen.getByRole("button", { name: "Save" }));
  const conflictBar2 = await screen.findByTestId("draft-conflict-bar");
  await user.click(within(conflictBar2).getByRole("button", { name: "Load disk version" }));
  expect(reopenedEditor).toHaveValue("External disk revision");
  expect(screen.getByTestId("draft-dirty-status")).toHaveTextContent("All changes saved");

  fireEvent.change(reopenedEditor, { target: { value: "Discard me" } });
  await user.click(screen.getByTestId("workshop-back-home"));
  const discardDialog = await screen.findByRole("dialog", {
    name: "Switch Workspace with unsaved changes?",
  });
  await user.click(within(discardDialog).getByRole("button", { name: "Discard changes" }));
  expect(await screen.findByRole("button", { name: "New Course" })).toBeVisible();
  expect(client.readDiskFile(draftPath, "README.md")).toMatchObject({
    kind: "text",
    text: "External disk revision",
  });
});

it("renders complete zh-CN authoring flow including preview-unavailable fallback and trial roundtrip", async () => {
  const client = new DraftClient({
    settings: { locale: "zh-CN", homeTheme: "light", workbenchTheme: "dark" },
    pickedPaths: { coursePackDir: draftPath },
  });
  client.setBrokenManifestOnOpen(true);
  const user = userEvent.setup();
  render(<App client={client} />);

  await user.click(await screen.findByRole("button", { name: "新建课程" }));
  await user.click(screen.getByRole("button", { name: "打开已有草稿" }));
  await user.click(screen.getByRole("button", { name: "浏览目录" }));
  await user.click(screen.getByRole("button", { name: "打开草稿" }));

  const unavailablePane = await screen.findByTestId("draft-preview-unavailable");
  expect(within(unavailablePane).getByText("课程预览暂不可用")).toBeVisible();
  expect(within(unavailablePane).getByText("修复源文件诊断后可恢复课程预览。")).toBeVisible();
  expect(
    screen.getByText("不支持该课程语言（仅支持 Go、JS/TS、Python 或 Java）。")
  ).toBeVisible();

  await user.click(screen.getByRole("button", { name: "codelab.json:4:15" }));
  const editor = await screen.findByRole("textbox", { name: "源码编辑器" });
  await waitFor(() => expect(editor).toHaveValue("broken"));
  fireEvent.change(editor, { target: { value: "valid" } });

  await waitFor(() => expect(screen.getByRole("button", { name: "试跑" })).toBeEnabled());
  await user.click(screen.getByRole("button", { name: "试跑" }));

  const trustDialog = await screen.findByRole("dialog", { name: "信任此本地课程？" });
  await user.click(within(trustDialog).getByRole("button", { name: "信任此课程" }));
  expect(await screen.findByRole("button", { name: "返回草稿" })).toBeVisible();

  await user.click(screen.getByRole("button", { name: "返回草稿" }));
  expect(await screen.findByTestId("draft-workbench")).toBeVisible();
  expect(await screen.findByRole("textbox", { name: "源码编辑器" })).toBeVisible();
});
