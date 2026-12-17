import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import { App } from "../App";
import { FakeCoreClient } from "./fakeCoreClient";

beforeEach(() => localStorage.clear());

const root = "/work/solutions";

async function openWorkspace() {
  const client = new FakeCoreClient({
    settings: { locale: "en-US" },
    pickedPaths: { workspaceDir: root },
    chapterSolutions: { "ex-0": { "main.go": "// reference", "nested/extra.go": "// extra" } },
    starterFiles: { "main.go": "// starter", "main_test.go": "// visible tests" },
  });
  client.writeDiskFile(root, "main.go", "// learner");
  const user = userEvent.setup();
  const { container } = render(<App client={client} />);
  await user.click(await screen.findByRole("button", { name: "Start" }));
  await user.click(await screen.findByRole("button", { name: "Choose Workspace" }));
  await user.click(await screen.findByRole("button", { name: "Files" }));
  await user.click(await screen.findByRole("button", { name: "main.go" }));
  return {
    client,
    user,
    container,
    editor: await screen.findByRole("textbox", { name: "Edit main.go" }),
  };
}

it("opens in-place multi-file Reference Solution diff without obscuring Instructions, switches files with custom Select, exits via Back to editor, and merges only the selected file", async () => {
  const { client, user, container, editor } = await openWorkspace();
  fireEvent.change(editor, { target: { value: "// learner draft" } });

  const triggers = await screen.findAllByRole("button", { name: "Compare reference" });
  await user.click(triggers[0]);

  // In-place inline diff: NO modal dialog, right Instructions pane stays visible, zero native <select>
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByTestId("manual-pane")).not.toHaveAttribute("hidden");
  expect(container.querySelectorAll("select")).toHaveLength(0);

  const inlineDiff = await screen.findByTestId("inline-diff-view");
  const header = within(inlineDiff).getByTestId("inline-diff-header");
  expect(header).toHaveTextContent("My code");
  expect(header).toHaveTextContent("Reference Solution");
  expect(await within(inlineDiff).findByText("// learner draft")).toBeInTheDocument();
  expect(within(inlineDiff).getByText("// reference")).toBeInTheDocument();
  expect(client.readDiskFile(root, "main.go")).toMatchObject({ text: "// learner" });

  // Back to editor returns focus to editor without mutating disk or losing draft
  await user.click(within(header).getByRole("button", { name: "Back to editor" }));
  expect(screen.queryByTestId("inline-diff-view")).not.toBeInTheDocument();
  expect(editor).toHaveValue("// learner draft");
  expect(editor).toHaveFocus();

  // Re-open inline diff, switch to nested/extra.go, then back to main.go and merge ONLY main.go
  await user.click(triggers[0]);
  const diffView = await screen.findByTestId("inline-diff-view");
  const files = await within(diffView).findByRole("combobox", { name: "File to compare" });
  await user.click(files);
  await user.click(screen.getByRole("option", { name: "nested/extra.go" }));
  expect(await within(diffView).findByText("// extra")).toBeInTheDocument();

  await user.click(files);
  await user.click(screen.getByRole("option", { name: "main.go" }));
  await user.click(within(diffView).getByRole("button", { name: "Merge into current file" }));

  await waitFor(() =>
    expect(client.readDiskFile(root, "main.go")).toMatchObject({ text: "// reference" })
  );
  expect(client.readDiskFile(root, "nested/extra.go")).toBeUndefined();

  // Exit inline diff back to editor -> editor shows merged reference text
  await user.click(within(diffView).getByRole("button", { name: "Back to editor" }));
  expect(screen.queryByTestId("inline-diff-view")).not.toBeInTheDocument();
  expect(editor).toHaveValue("// reference");
});

it("restores a deleted test file from Starter in-place without modal overlay and opens the restored text in the editor", async () => {
  const { client, user, container } = await openWorkspace();
  await user.click(screen.getByRole("button", { name: "Compare starter" }));

  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByTestId("manual-pane")).not.toHaveAttribute("hidden");
  expect(container.querySelectorAll("select")).toHaveLength(0);

  const inlineDiff = await screen.findByTestId("inline-diff-view");
  expect(within(inlineDiff).getByTestId("inline-diff-header")).toHaveTextContent("Starter");

  const picker = await within(inlineDiff).findByRole("combobox", { name: "File to compare" });
  await user.click(picker);
  await user.click(screen.getByRole("option", { name: "main_test.go" }));
  expect(await within(inlineDiff).findByText("File is missing")).toBeInTheDocument();
  expect(within(inlineDiff).getByText("// visible tests")).toBeInTheDocument();
  expect(client.readDiskFile(root, "main_test.go")).toBeUndefined();

  await user.click(within(inlineDiff).getByRole("button", { name: "Restore into current file" }));
  expect(screen.queryByTestId("inline-diff-view")).not.toBeInTheDocument();
  expect(await screen.findByRole("textbox", { name: "Edit main_test.go" })).toHaveValue("// visible tests");
  expect(client.readDiskFile(root, "main.go")).toMatchObject({ text: "// learner" });
});

it("preserves a draft and routes an external write to the editor conflict controls when merging in-place diff", async () => {
  const { client, user, editor } = await openWorkspace();
  fireEvent.change(editor, { target: { value: "// my draft" } });
  const triggers = screen.getAllByRole("button", { name: "Compare reference" });
  await user.click(triggers[0]);

  const inlineDiff = await screen.findByTestId("inline-diff-view");
  expect(await within(inlineDiff).findByText("// my draft")).toBeInTheDocument();

  act(() => client.writeDiskFile(root, "main.go", "// external save"));
  await user.click(within(inlineDiff).getByRole("button", { name: "Merge into current file" }));

  expect(await screen.findByRole("button", { name: "Load disk version" })).toBeInTheDocument();
  expect(screen.queryByTestId("inline-diff-view")).not.toBeInTheDocument();
  expect(editor).toHaveValue("// my draft");
  expect(client.readDiskFile(root, "main.go")).toMatchObject({ text: "// external save" });

  await user.click(screen.getByRole("button", { name: "Keep draft" }));
  expect(editor).toHaveValue("// my draft");
});

it("closes file picker listbox before inline diff on Escape, returns focus to editor without collapsing Focus Mode, and exits inline diff on chapter switch", async () => {
  const { user, editor } = await openWorkspace();

  // Enter Focus Mode first
  await user.click(screen.getByTestId("workshop-focus-toggle"));
  const wb = screen.getByTestId("course-workbench");
  expect(wb).toHaveAttribute("data-focus", "true");

  // Open in-place Reference diff
  await user.click(screen.getAllByRole("button", { name: "Compare reference" })[0]);
  const inlineDiff = await screen.findByTestId("inline-diff-view");

  // Open file picker listbox -> first Escape closes ONLY the listbox
  const picker = await within(inlineDiff).findByRole("combobox", { name: "File to compare" });
  await user.click(picker);
  expect(screen.getByRole("listbox")).toBeInTheDocument();

  await user.keyboard("{Escape}");
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  expect(screen.getByTestId("inline-diff-view")).toBeInTheDocument();
  expect(wb).toHaveAttribute("data-focus", "true");

  // Second Escape exits inline diff and returns focus to editor WITHOUT collapsing Focus Mode
  await user.keyboard("{Escape}");
  expect(screen.queryByTestId("inline-diff-view")).not.toBeInTheDocument();
  expect(editor).toHaveFocus();
  expect(wb).toHaveAttribute("data-focus", "true");

  // Exit Focus Mode, re-open inline diff, switch chapter -> inline diff closes cleanly
  await user.click(screen.getByTestId("workshop-focus-toggle"));
  expect(wb).toHaveAttribute("data-focus", "false");
  await user.click(screen.getAllByRole("button", { name: "Compare reference" })[0]);
  await screen.findByTestId("inline-diff-view");
  await user.click(screen.getByRole("button", { name: "Next Chapter" }));
  expect(screen.queryByTestId("inline-diff-view")).not.toBeInTheDocument();
});
