import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { DEFAULT_SETTINGS } from "../core/contracts";
import { FakeCoreClient } from "./fakeCoreClient";

describe("first-run editor-to-terminal walkthrough", () => {
  it("shows the simulated edit and output, persists completion, and supports both replay entries", async () => {
    const client = new FakeCoreClient({
      showWalkthrough: true,
      settings: { ...DEFAULT_SETTINGS, locale: "en-US" },
      pickedPaths: { workspaceDir: "/work/walkthrough-check" },
    });
    client.writeDiskFile("/work/walkthrough-check", "main.go", "package learner\n");
    const user = userEvent.setup();
    render(<App client={client} />);

    const dialog = await screen.findByRole("dialog", { name: "A quick tour" });
    expect(within(dialog).getByText("Demo Workspace")).toBeVisible();
    expect(within(dialog).getByTestId("walkthrough-greeting-code")).toHaveTextContent('fmt.Println("Hello")');
    expect(within(dialog).getByText("This line prints the greeting in the terminal. Select it, then see how changing the text affects the output.")).toBeVisible();

    await user.keyboard("{ArrowRight}");
    expect(within(dialog).getByTestId("walkthrough-greeting-code")).toHaveTextContent('fmt.Println("Hello, CodeLab!")');
    expect(within(dialog).getByText("Changed line")).toBeVisible();

    await user.keyboard("{ArrowRight}");
    await user.keyboard("r");
    expect(within(dialog).getByText("Hello, CodeLab!", { exact: true })).toBeVisible();
    expect(within(dialog).getByText("Process exited with code 0")).toBeVisible();
    expect(client.commandLog.some((command) => ["openTerminal", "writeTerminal", "runCommandBlock"].includes(command.type))).toBe(false);

    await user.click(within(dialog).getByRole("button", { name: "Finish walkthrough" }));
    await waitFor(() => expect(client.commandLog).toContainEqual({
      type: "updateSettings",
      payload: { walkthroughCompleted: true },
    }));
    expect(screen.queryByRole("dialog", { name: "A quick tour" })).toBeNull();

    await user.click(screen.getByRole("button", { name: "Start Built-in Go / GoFrame Lab" }));
    await user.click(screen.getByRole("button", { name: "Choose Workspace" }));
    await user.click(screen.getByRole("button", { name: "Switch or import Course" }));
    await user.click(screen.getByRole("menuitem", { name: "Replay editor walkthrough" }));
    expect(await screen.findByRole("dialog", { name: "A quick tour" })).toBeVisible();
    await user.keyboard("{ArrowRight}{ArrowRight}r");
    expect(client.readDiskFile("/work/walkthrough-check", "main.go")).toMatchObject({
      kind: "text",
      text: "package learner\n",
    });

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "A quick tour" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Settings" }));
    const settings = screen.getByRole("dialog", { name: "Settings" });
    await user.click(within(settings).getByRole("tab", { name: "Editor & Desktop" }));
    await user.click(within(settings).getByRole("button", { name: "Replay editor walkthrough" }));
    expect(await screen.findByRole("dialog", { name: "A quick tour" })).toBeVisible();
    expect(client.readDiskFile("/work/walkthrough-check", "main.go")).toMatchObject({
      kind: "text",
      text: "package learner\n",
    });
  });

  it("waits for bootstrap before opening on a clean first run", async () => {
    const client = new FakeCoreClient({ showWalkthrough: true });
    const dispatch = client.dispatch.bind(client);
    let releaseBootstrap!: () => void;
    const bootstrapGate = new Promise<void>((resolve) => {
      releaseBootstrap = resolve;
    });
    vi.spyOn(client, "dispatch").mockImplementation(async (command) => {
      if (command.type === "bootstrap") await bootstrapGate;
      return dispatch(command);
    });
    render(<App client={client} />);

    expect(screen.queryByRole("dialog", { name: "快速导览" })).toBeNull();
    releaseBootstrap();
    expect(await screen.findByRole("dialog", { name: "快速导览" })).toBeVisible();
  });

  it.each([
    { label: "a completed walkthrough", completed: true, includeRecent: false },
    { label: "an existing Workspace", completed: false, includeRecent: true },
  ])("does not interrupt returning learners with $label", async ({ completed, includeRecent }) => {
    const client = new FakeCoreClient({
      showWalkthrough: !completed,
      settings: { ...DEFAULT_SETTINGS, locale: "zh-CN" },
      recents: includeRecent ? [{
        workspacePath: "/work/learner",
        courseId: "go-goframe-practice",
        courseTitle: "Go practice",
        language: "Go",
        completedExercises: 0,
        totalExercises: 10,
        lastOpenedAt: "2026-11-29T00:00:00.000Z",
      }] : [],
    });
    render(<App client={client} />);

    await screen.findByRole("heading", { name: "开始今天的本地实战。" });
    expect(screen.queryByRole("dialog", { name: "快速导览" })).toBeNull();
  });
});
