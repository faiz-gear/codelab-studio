import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { App } from "../App";
import { formatDomainError } from "../i18n";
import { APPEARANCE_CACHE_KEY } from "../theme/applyTheme";
import { FakeCoreClient } from "./fakeCoreClient";

beforeEach(() => {
  window.localStorage.clear();
  document.documentElement.dataset.theme = "light";
  document.documentElement.dataset.accent = "neutral";
  document.documentElement.lang = "zh-CN";
  document.documentElement.style.removeProperty("--code-size");
  document.documentElement.style.removeProperty("--code-lh");
});

describe("CodeLab Studio frontend seam (CoreClient)", () => {
  it("renders Welcome Home hero, language filter, 2x2 course placeholders, and recent Workspaces from CoreClient", async () => {
    const client = new FakeCoreClient({
      recents: [
        {
          workspacePath: "/Users/learner/codelab/go-practice",
          courseId: "go-goframe-practice",
          courseTitle: "Go 与 GoFrame 开发实践",
          language: "Go",
          completedExercises: 4,
          totalExercises: 10,
          lastOpenedAt: "2026-11-24T06:00:00.000Z",
        },
      ],
    });

    const user = userEvent.setup();
    render(<App client={client} />);

    // Cold-start applies authoritative settings from CoreClient
    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent(
      "开始今天的本地实战。"
    );
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(document.documentElement.dataset.accent).toBe("neutral");
    expect(document.documentElement.lang).toBe("zh-CN");
    expect(
      document.documentElement.style.getPropertyValue("--code-size")
    ).toBe("13.5px");

    // 2x2 Course grid shows 1 enabled built-in Go course and 3 disabled Coming soon cards
    const courseGrid = screen.getByTestId("course-grid");
    expect(within(courseGrid).getAllByRole("button")).toHaveLength(4);
    expect(
      within(courseGrid).getByRole("button", { name: /Go 与 GoFrame 开发实践/ })
    ).toBeEnabled();
    expect(
      within(courseGrid).getByRole("button", { name: /TypeScript 数据流水线实战/ })
    ).toBeDisabled();
    expect(within(courseGrid).getAllByText("即将上线")).toHaveLength(3);
    expect(screen.queryByText(/ACP/)).not.toBeInTheDocument();

    // Language filter narrows the grid
    const filterGroup = screen.getByRole("group", { name: "按语言筛选" });
    await user.click(within(filterGroup).getByRole("button", { name: "Go" }));
    expect(within(courseGrid).getAllByRole("button")).toHaveLength(1);
    expect(
      within(courseGrid).getByText("Go 与 GoFrame 开发实践")
    ).toBeInTheDocument();

    // Recent Workspace list shows persisted Workspace from CoreClient
    const recentList = screen.getByTestId("recent-workspace-list");
    expect(
      within(recentList).getByText("/Users/learner/codelab/go-practice")
    ).toBeInTheDocument();
    expect(within(recentList).getByText("4/10")).toBeInTheDocument();
  });

  it("switches theme, 8 accents, code font size, language, and persists via CoreClient", async () => {
    const client = new FakeCoreClient();
    const user = userEvent.setup();
    const { unmount } = render(<App client={client} />);

    await screen.findByRole("heading", { level: 1 });

    // Open Appearance Drawer
    const trigger = screen.getByRole("button", { name: "外观" });
    await user.click(trigger);

    const dialog = screen.getByRole("dialog", { name: "外观定制" });

    // Verify all 8 Arc accent swatches exist, no dev-only Copy config button, and pick Rose
    expect(within(dialog).queryByRole("button", { name: /复制主题配置/ })).not.toBeInTheDocument();
    const accentGroup = within(dialog).getByRole("group", {
      name: "选择强调色",
    });
    expect(within(accentGroup).getAllByRole("button")).toHaveLength(8);
    await user.click(
      within(accentGroup).getByRole("button", { name: "玫红 Rose" })
    );
    expect(document.documentElement.dataset.accent).toBe("rose");
    expect(within(dialog).getByText("玫红 Rose")).toBeInTheDocument();

    // Switch to Dark theme
    await user.click(within(dialog).getByRole("button", { name: "深色 Dark" }));
    expect(document.documentElement.dataset.theme).toBe("dark");

    // Switch code font size to Large (15px)
    await user.click(within(dialog).getByRole("button", { name: "大字 15" }));
    expect(
      document.documentElement.style.getPropertyValue("--code-size")
    ).toBe("15px");

    // Escape closes drawer and restores focus to Appearance button
    await user.keyboard("{Escape}");
    expect(
      screen.queryByRole("dialog", { name: "外观定制" })
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "外观" })).toHaveFocus();

    // Switch UI language canonically in Settings -> General
    Object.defineProperties(HTMLDialogElement.prototype, {
      showModal: { configurable: true, value(this: HTMLDialogElement) { this.setAttribute("open", ""); } },
      close: { configurable: true, value(this: HTMLDialogElement) { this.removeAttribute("open"); } },
    });
    await user.click(screen.getByRole("button", { name: "设置" }));
    const settingsDialog = screen.getByRole("dialog", { name: "设置" });
    await user.click(within(settingsDialog).getByRole("tab", { name: "通用与语言" }));
    await user.click(within(settingsDialog).getByRole("button", { name: "English" }));
    expect(document.documentElement.lang).toBe("en-US");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Start today's local practice."
    );
    await user.click(within(settingsDialog).getByRole("button", { name: "Close" }));

    // Simulate app restart with same CoreClient persistence (no zh-CN flash on initial render)
    unmount();
    render(<App client={client} />);

    // Synchronously hydrated from appearance cache before async bootstrap settles
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Start today's local practice."
    );
    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent(
      "Start today's local practice."
    );
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(document.documentElement.dataset.accent).toBe("rose");
    expect(
      document.documentElement.style.getPropertyValue("--code-size")
    ).toBe("15px");
    expect(document.documentElement.lang).toBe("en-US");
  });

  it("renders structured DomainError codes in zh-CN and en-US, allows dismissing persistent alerts, and reacts to CoreClient events", async () => {
    Object.defineProperties(HTMLDialogElement.prototype, {
      showModal: { configurable: true, value(this: HTMLDialogElement) { this.setAttribute("open", ""); } },
      close: { configurable: true, value(this: HTMLDialogElement) { this.removeAttribute("open"); } },
    });
    const client = new FakeCoreClient({
      recoveryNotices: [
        {
          store: "recents",
          errorCode: "STORAGE_CORRUPTED",
          backupPath: "/tmp/recents.json.corrupt",
        },
      ],
    });
    const user = userEvent.setup();
    render(<App client={client} />);

    // Startup corruption recovery toast localized in zh-CN with manual dismiss
    expect(
      await screen.findByText(
        "检测到 最近 Workspace（recents） 配置文件损坏，已自动备份并恢复默认配置。"
      )
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "关闭提示" }));
    expect(
      screen.queryByText(
        "检测到 最近 Workspace（recents） 配置文件损坏，已自动备份并恢复默认配置。"
      )
    ).not.toBeInTheDocument();

    // Inject structured DomainError on next updateSettings in zh-CN
    client.failNext("updateSettings", {
      code: "STORAGE_WRITE_FAILED",
      details: { store: "settings" },
    });

    await user.click(screen.getByRole("button", { name: "外观" }));
    const dialog = screen.getByRole("dialog", { name: "外观定制" });
    await user.click(within(dialog).getByRole("button", { name: "深色 Dark" }));

    expect(
      await screen.findByText(
        "保存本地数据（全局偏好（settings））失败，请检查磁盘空间与写权限。"
      )
    ).toBeInTheDocument();
    expect(screen.queryByText(/STORAGE_WRITE_FAILED/)).not.toBeInTheDocument();

    // Switch to en-US in Settings, then inject another DomainError and verify English rendering
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "设置" }));
    const settingsDialog = screen.getByRole("dialog", { name: "设置" });
    await user.click(within(settingsDialog).getByRole("tab", { name: "通用与语言" }));
    await user.click(within(settingsDialog).getByRole("button", { name: "English" }));
    await user.click(within(settingsDialog).getByRole("button", { name: "Close" }));

    await user.click(screen.getByRole("button", { name: "Appearance" }));
    const enDialog = screen.getByRole("dialog", { name: "Appearance customization" });
    client.failNext("updateSettings", {
      code: "STORAGE_WRITE_FAILED",
      details: { store: "settings" },
    });
    await user.click(within(enDialog).getByRole("button", { name: "Dark" }));

    expect(
      await screen.findByText(
        "Failed to save local store (global settings). Check disk space and write permissions."
      )
    ).toBeInTheDocument();

    // Unknown or missing-detail error falls back safely without leaking raw placeholders
    expect(
      formatDomainError({ code: "STORAGE_READ_FAILED" }, "en-US")
    ).toBe("Unable to complete the operation. Please retry.");
    expect(
      formatDomainError({ code: "UNKNOWN_FUTURE_CODE" }, "zh-CN")
    ).toBe("操作未能完成，请重试。");

    // Reactive CoreClient event stream updates recent Workspaces live
    await user.keyboard("{Escape}");
    act(() => {
      client.emitEvent({
        type: "recentsUpdated",
        payload: [
          {
            workspacePath: "/Users/learner/codelab/python-clean",
            courseId: "python-data-clean",
            courseTitle: "Python Data Cleaning & Order Analytics",
            language: "Python",
            completedExercises: 3,
            totalExercises: 6,
            lastOpenedAt: new Date().toISOString(),
          },
        ],
      });
    });

    const recentList = screen.getByTestId("recent-workspace-list");
    expect(
      await within(recentList).findByText("/Users/learner/codelab/python-clean")
    ).toBeInTheDocument();
    expect(within(recentList).getByText("3/6")).toBeInTheDocument();
  });

  it("hydrates persisted en-US locale synchronously from cache without zh-CN first-frame flash", async () => {
    window.localStorage.setItem(
      APPEARANCE_CACHE_KEY,
      JSON.stringify({
        theme: "dark",
        accent: "blue",
        codeFontSize: 12.5,
        locale: "en-US",
      })
    );

    const client = new FakeCoreClient({
      settings: {
        theme: "dark",
        accent: "blue",
        codeFontSize: 12.5,
        locale: "en-US",
      },
    });

    render(<App client={client} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Start today's local practice."
    );
    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent(
      "Start today's local practice."
    );
  });

  it("traps keyboard focus inside ImportCourseModal and AppearanceDrawer, supports roving mode keys, and preserves per-mode paths", async () => {
    const client = new FakeCoreClient({
      settings: { locale: "en-US" },
    });
    const user = userEvent.setup();
    render(<App client={client} />);

    await screen.findByRole("heading", { level: 1 });

    // Open Import modal from Welcome Home CTA
    const importTrigger = screen.getByRole("button", {
      name: "Import Local Markdown / Course Pack",
    });
    importTrigger.focus();
    await user.click(importTrigger);

    const importDialog = screen.getByRole("dialog", {
      name: "Import or Author a Course Pack",
    });

    // Type a Markdown path, switch via ArrowRight on ArcSegmentedControl, verify draft preservation
    const mdInput = within(importDialog).getByLabelText("Local Markdown file path");
    await user.type(mdInput, "/tmp/handbook.md");

    const mdModeBtn = within(importDialog).getByRole("button", {
      name: "Single Markdown File",
    });
    mdModeBtn.focus();
    await user.keyboard("{ArrowRight}");
    const packModeBtn = within(importDialog).getByRole("button", {
      name: "Local Course Pack Directory",
    });
    expect(packModeBtn).toHaveAttribute("aria-pressed", "true");
    expect(packModeBtn).toHaveFocus();

    const packInput = within(importDialog).getByLabelText("Local Course Pack directory path");
    expect(packInput).toHaveValue("");
    await user.type(packInput, "/tmp/pack-dir");

    await user.click(mdModeBtn);
    expect(within(importDialog).getByLabelText("Local Markdown file path")).toHaveValue(
      "/tmp/handbook.md"
    );

    // Tab wraps cleanly inside ImportCourseModal (never leaves dialog)
    const submitBtn = within(importDialog).getByRole("button", {
      name: "Open Markdown Manual",
    });
    const closeBtn = within(importDialog).getByRole("button", {
      name: "Close import dialog",
    });
    submitBtn.focus();
    await user.tab();
    expect(closeBtn).toHaveFocus();
    await user.tab({ shift: true });
    expect(submitBtn).toHaveFocus();

    // Author mode validates Course name independently and hides create-only fields on Open existing draft
    await user.click(within(importDialog).getByRole("button", { name: "Author Course Pack" }));
    await user.click(within(importDialog).getByRole("button", { name: "Create draft" }));
    expect(within(importDialog).getByLabelText("Course name")).toHaveAttribute("aria-invalid", "true");
    expect(within(importDialog).getByLabelText("Course Pack directory")).toHaveAttribute("aria-invalid", "false");
    expect(within(importDialog).getByRole("alert")).toHaveTextContent(
      "Enter a course name to create a new draft."
    );
    await user.click(within(importDialog).getByRole("button", { name: "Open existing draft" }));
    expect(within(importDialog).queryByLabelText("Course name")).not.toBeInTheDocument();
    expect(within(importDialog).getByRole("button", { name: "Open draft" })).toBeInTheDocument();

    // Escape closes modal and restores focus to opener
    await user.keyboard("{Escape}");
    expect(
      screen.queryByRole("dialog", { name: "Import or Author a Course Pack" })
    ).not.toBeInTheDocument();
    expect(importTrigger).toHaveFocus();

    // Open AppearanceDrawer and verify Tab wraps inside drawer
    const appearanceTrigger = screen.getByRole("button", { name: "Appearance" });
    await user.click(appearanceTrigger);
    const drawer = screen.getByRole("dialog", { name: "Appearance customization" });
    const drawerClose = within(drawer).getByRole("button", {
      name: "Close appearance drawer",
    });
    expect(drawerClose).toHaveFocus();
    await user.tab({ shift: true });
    expect(drawer.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(drawerClose);
    await user.tab();
    expect(drawerClose).toHaveFocus();
  });
});
