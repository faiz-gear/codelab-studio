import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import themeInitScript from "../../public/theme-init.js?raw";
import { App } from "../App";
import { formatDomainError } from "../i18n";
import { APPEARANCE_CACHE_KEY, readCachedSettings } from "../theme/applyTheme";
import { FakeCoreClient } from "./fakeCoreClient";

beforeEach(() => {
  window.localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("data-accent");
  document.documentElement.dataset.homeTheme = "light";
  document.documentElement.dataset.workbenchTheme = "dark";
  document.documentElement.dataset.surface = "camp";
  document.documentElement.dataset.surfaceTheme = "light";
  document.documentElement.lang = "zh-CN";
  document.documentElement.style.removeProperty("--code-size");
  document.documentElement.style.removeProperty("--code-lh");
});

describe("CodeLab Studio frontend seam (CoreClient)", () => {
  it("renders Camp Home overview, custom language filter, course list, and recent Workspaces from CoreClient", async () => {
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

    // Cold-start applies authoritative dual-scene settings from CoreClient without legacy theme/accent attrs
    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent("学习概览");
    expect(document.documentElement.dataset.homeTheme).toBe("light");
    expect(document.documentElement.dataset.workbenchTheme).toBe("dark");
    expect(document.documentElement.dataset.surface).toBe("camp");
    expect(document.documentElement.dataset.surfaceTheme).toBe("light");
    expect(document.documentElement.hasAttribute("data-theme")).toBe(false);
    expect(document.documentElement.hasAttribute("data-accent")).toBe(false);
    expect(document.documentElement.lang).toBe("zh-CN");
    expect(
      document.documentElement.style.getPropertyValue("--code-size")
    ).toBe("13.5px");

    // Course list shows all 4 built-in languages initially
    const courseGrid = screen.getByTestId("course-grid");
    expect(within(courseGrid).getAllByRole("button")).toHaveLength(4);

    // Custom Arc Select language filter narrows the course list
    const filterCombo = screen.getByRole("combobox", { name: "筛选课程" });
    await user.click(filterCombo);
    await user.click(screen.getByRole("option", { name: "Go" }));
    expect(within(courseGrid).getAllByRole("button")).toHaveLength(1);
    expect(
      within(courseGrid).getByText("Go 与 GoFrame 开发实践")
    ).toBeInTheDocument();

    // Workspaces view shows persisted Workspace from CoreClient
    await user.click(screen.getByRole("button", { name: "工作区" }));
    const recentList = screen.getByTestId("recent-workspace-list");
    expect(
      within(recentList).getByText("/Users/learner/codelab/go-practice")
    ).toBeInTheDocument();
    expect(within(recentList).getByText("4 / 10 题")).toBeInTheDocument();
  });

  it("switches dual-scene themes, code font size, and language in Settings without legacy accent swatches, and persists via CoreClient", async () => {
    const client = new FakeCoreClient();
    const user = userEvent.setup();
    const { unmount } = render(<App client={client} />);

    await screen.findByRole("heading", { level: 1 });

    // Open Settings -> Editor & Desktop
    const trigger = screen.getByRole("button", { name: "设置" });
    await user.click(trigger);

    const dialog = screen.getByRole("dialog", { name: "设置" });
    await user.click(within(dialog).getByRole("tab", { name: "编辑器与桌面" }));

    // Legacy 8-color accent swatches, single-theme toggle, and copy-config button are retired
    expect(within(dialog).queryByRole("group", { name: "选择强调色" })).toBeNull();
    expect(within(dialog).queryByRole("group", { name: "切换明暗主题" })).toBeNull();
    expect(within(dialog).queryByRole("button", { name: "复制主题配置" })).toBeNull();

    // Switch Home theme to Dark and Workshop theme to Light independently
    const homeThemeGroup = within(dialog).getByRole("radiogroup", { name: "切换首页外观" });
    await user.click(within(homeThemeGroup).getByRole("radio", { name: "深色" }));
    expect(document.documentElement.dataset.homeTheme).toBe("dark");
    expect(document.documentElement.dataset.surfaceTheme).toBe("dark");
    expect(document.documentElement.dataset.workbenchTheme).toBe("dark");

    const workshopThemeGroup = within(dialog).getByRole("radiogroup", { name: "切换工坊外观" });
    await user.click(within(workshopThemeGroup).getByRole("radio", { name: "浅色" }));
    expect(document.documentElement.dataset.workbenchTheme).toBe("light");
    expect(document.documentElement.dataset.homeTheme).toBe("dark");

    // Switch code font size to Large (15px)
    await user.click(within(dialog).getByRole("button", { name: "大字 15" }));
    expect(
      document.documentElement.style.getPropertyValue("--code-size")
    ).toBe("15px");

    // Switch UI language to English (en-US)
    await user.click(within(dialog).getByRole("button", { name: "English" }));
    expect(document.documentElement.lang).toBe("en-US");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Overview"
    );

    // Escape closes Settings dialog and restores focus to Settings button
    await user.keyboard("{Escape}");
    expect(
      screen.queryByRole("dialog", { name: "Settings" })
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Settings" })).toHaveFocus();

    // Simulate app restart with same CoreClient persistence (no zh-CN flash on initial render)
    unmount();
    render(<App client={client} />);

    // Synchronously hydrated from appearance cache before async bootstrap settles
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Overview"
    );
    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent(
      "Overview"
    );
    expect(document.documentElement.dataset.homeTheme).toBe("dark");
    expect(document.documentElement.dataset.workbenchTheme).toBe("light");
    expect(document.documentElement.hasAttribute("data-theme")).toBe(false);
    expect(document.documentElement.hasAttribute("data-accent")).toBe(false);
    expect(
      document.documentElement.style.getPropertyValue("--code-size")
    ).toBe("15px");
    expect(document.documentElement.lang).toBe("en-US");
  });

  it("renders structured DomainError codes in zh-CN and en-US, allows dismissing persistent alerts, and reacts to CoreClient events", async () => {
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
        "检测到 最近工作区 配置文件损坏，已自动备份并恢复默认配置。"
      )
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "关闭提示" }));
    expect(
      screen.queryByText(
        "检测到 最近工作区 配置文件损坏，已自动备份并恢复默认配置。"
      )
    ).not.toBeInTheDocument();

    // Inject structured DomainError on next updateSettings in zh-CN
    client.failNext("updateSettings", {
      code: "STORAGE_WRITE_FAILED",
      details: { store: "settings" },
    });

    await user.click(screen.getByRole("button", { name: "设置" }));
    const dialog = screen.getByRole("dialog", { name: "设置" });
    await user.click(within(dialog).getByRole("tab", { name: "编辑器与桌面" }));
    const homeGroupZh = within(dialog).getByRole("radiogroup", { name: "切换首页外观" });
    await user.click(within(homeGroupZh).getByRole("radio", { name: "深色" }));

    expect(
      await screen.findByText(
        "保存本地数据（全局偏好）失败，请检查磁盘空间与写权限。"
      )
    ).toBeInTheDocument();
    expect(screen.queryByText(/STORAGE_WRITE_FAILED/)).not.toBeInTheDocument();

    // Switch to en-US, then inject another DomainError and verify English rendering
    await user.click(within(dialog).getByRole("button", { name: "English" }));
    client.failNext("updateSettings", {
      code: "STORAGE_WRITE_FAILED",
      details: { store: "settings" },
    });
    const homeGroupEn = within(dialog).getByRole("radiogroup", { name: "Switch Home theme" });
    await user.click(within(homeGroupEn).getByRole("radio", { name: "Dark" }));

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
    await user.click(screen.getByRole("button", { name: "Workspaces" }));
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
    expect(within(recentList).getByText("3 / 6")).toBeInTheDocument();
  });

  it("hydrates persisted en-US locale synchronously from cache without zh-CN first-frame flash", async () => {
    window.localStorage.setItem(
      APPEARANCE_CACHE_KEY,
      JSON.stringify({
        homeTheme: "dark",
        workbenchTheme: "dark",
        codeFontSize: 12.5,
        locale: "en-US",
      })
    );

    const client = new FakeCoreClient({
      settings: {
        homeTheme: "dark",
        workbenchTheme: "dark",
        codeFontSize: 12.5,
        locale: "en-US",
      },
    });

    render(<App client={client} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Overview"
    );
    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent(
      "Overview"
    );
  });

  it("lights up all 4 language builtin Course Packs in Camp Home list, custom language filter, and TopBar dropdown", async () => {
    const client = new FakeCoreClient();
    const user = userEvent.setup();
    render(<App client={client} />);

    await screen.findByRole("heading", { level: 1 });

    for (const [lang, expectedTitle, courseId] of [
      ["JS/TS", "TypeScript 数据流水线实战", "ts-data-pipeline"],
      ["Python", "Python 数据清洗与订单统计", "python-data-clean"],
      ["Java", "Java 21 并发限流器实战", "java-rate-limiter"],
    ] as const) {
      const courseGrid = screen.getByTestId("course-grid");
      const filterCombo = screen.getByRole("combobox", { name: "筛选课程" });
      await user.click(filterCombo);
      await user.click(screen.getByRole("option", { name: lang }));
      expect(within(courseGrid).getAllByRole("button")).toHaveLength(1);
      await user.click(
        within(courseGrid).getByRole("button", { name: new RegExp(expectedTitle) })
      );
      expect(
        await screen.findByRole("region", { name: "只读手册工作台" })
      ).toBeInTheDocument();
      expect(client.commandLog).toContainEqual({
        type: "openCourse",
        payload: { kind: "builtin", courseId },
      });

      // Verify all 4 builtins in Workshop Course Switcher (CommandPalette) and return Home
      await user.click(screen.getByTestId("workshop-course-switcher"));
      const palette = await screen.findByTestId("command-palette");
      expect(within(palette).getByRole("option", { name: /Go 与 GoFrame 开发实践/ })).toBeInTheDocument();
      expect(within(palette).getByRole("option", { name: /TypeScript 数据流水线实战/ })).toBeInTheDocument();
      expect(within(palette).getByRole("option", { name: /Python 数据清洗与订单统计/ })).toBeInTheDocument();
      expect(within(palette).getByRole("option", { name: /Java 21 并发限流器实战/ })).toBeInTheDocument();
      await user.keyboard("{Escape}");
      await user.click(screen.getByRole("button", { name: "返回首页" }));
      await screen.findByRole("heading", { level: 1 });
    }
  });

  it("traps keyboard focus inside ImportCourseModal and CommandPalette, supports roving mode keys, and preserves per-mode paths", async () => {
    const client = new FakeCoreClient({
      settings: { locale: "en-US" },
    });
    const user = userEvent.setup();
    render(<App client={client} />);

    await screen.findByRole("heading", { level: 1 });

    // Open Import modal from Camp Home header CTA
    const importTrigger = screen.getByRole("button", {
      name: "Import Course",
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

    // Enter Workshop and verify Tab wraps inside CommandPalette and Escape restores focus
    await user.click(screen.getByRole("button", { name: "Start" }));
    const quickFindTrigger = await screen.findByTestId("workshop-quick-find");
    await user.click(quickFindTrigger);
    const palette = screen.getByTestId("command-palette");
    const paletteInput = within(palette).getByRole("textbox");
    expect(paletteInput).toHaveFocus();
    await user.tab({ shift: true });
    expect(palette.contains(document.activeElement)).toBe(true);
    await user.keyboard("{Escape}");
    expect(screen.queryByTestId("command-palette")).not.toBeInTheDocument();
    expect(quickFindTrigger).toHaveFocus();
  });

  it("hydrates dual-scene themes, legacy cache fallback, and active surface dataset before first paint and across views", async () => {
    // 1. Legacy cache with only theme/accent falls back homeTheme -> legacy theme and workbenchTheme -> dark
    window.localStorage.setItem(
      APPEARANCE_CACHE_KEY,
      JSON.stringify({
        theme: "dark",
        accent: "blue",
        codeFontSize: 12.5,
        locale: "en-US",
      })
    );
    window.eval(themeInitScript);
    expect(document.documentElement.dataset.homeTheme).toBe("dark");
    expect(document.documentElement.dataset.workbenchTheme).toBe("dark");
    expect(document.documentElement.dataset.surface).toBe("camp");
    expect(document.documentElement.dataset.surfaceTheme).toBe("dark");
    expect(document.documentElement.lang).toBe("en-US");
    expect(document.documentElement.style.getPropertyValue("--code-size")).toBe("12.5px");

    const legacyCached = readCachedSettings();
    expect(legacyCached.homeTheme).toBe("dark");
    expect(legacyCached.workbenchTheme).toBe("dark");

    // 2. Dual-scene cache restores independent homeTheme / workbenchTheme before React mounts
    window.localStorage.setItem(
      APPEARANCE_CACHE_KEY,
      JSON.stringify({
        homeTheme: "dark",
        workbenchTheme: "light",
        codeFontSize: 15,
        locale: "en-US",
        preferredIde: "cursor",
      })
    );
    window.eval(themeInitScript);
    expect(document.documentElement.dataset.homeTheme).toBe("dark");
    expect(document.documentElement.dataset.workbenchTheme).toBe("light");
    expect(document.documentElement.dataset.surface).toBe("camp");
    expect(document.documentElement.dataset.surfaceTheme).toBe("dark");
    expect(document.documentElement.style.getPropertyValue("--code-size")).toBe("15px");

    const client = new FakeCoreClient({
      settings: {
        homeTheme: "dark",
        workbenchTheme: "light",
        codeFontSize: 15,
        locale: "en-US",
        preferredIde: "cursor",
      },
    });
    const user = userEvent.setup();
    render(<App client={client} />);

    // First frame renders en-US without zh-CN flash and keeps camp surface theme synced
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Overview"
    );
    expect(document.documentElement.dataset.surface).toBe("camp");
    expect(document.documentElement.dataset.surfaceTheme).toBe("dark");

    // Opening a course switches active surface to workshop with workbenchTheme ("light")
    await user.click(
      await screen.findByRole("button", { name: "Start" })
    );
    expect(
      await screen.findByRole("region", { name: "Read-only manual workbench" })
    ).toBeInTheDocument();
    expect(document.documentElement.dataset.surface).toBe("workshop");
    expect(document.documentElement.dataset.surfaceTheme).toBe("light");
    expect(document.documentElement.dataset.homeTheme).toBe("dark");
    expect(document.documentElement.dataset.workbenchTheme).toBe("light");

    // Cache written back preserves both scene themes and preferredIde without legacy theme/accent keys
    const persistedCache = JSON.parse(
      window.localStorage.getItem(APPEARANCE_CACHE_KEY) ?? "{}"
    ) as Record<string, unknown>;
    expect(persistedCache.homeTheme).toBe("dark");
    expect(persistedCache.workbenchTheme).toBe("light");
    expect(persistedCache.theme).toBeUndefined();
    expect(persistedCache.accent).toBeUndefined();
    expect(persistedCache.codeFontSize).toBe(15);
    expect(persistedCache.locale).toBe("en-US");
    expect(persistedCache.preferredIde).toBe("cursor");
  });
});
