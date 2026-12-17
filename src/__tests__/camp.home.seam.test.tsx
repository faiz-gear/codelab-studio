import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { App } from "../App";
import { CoreCommandError, type LoadedCourse } from "../core/contracts";
import { FakeCoreClient } from "./fakeCoreClient";

function formatLocalDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function createUntrustedLocalPackFixture(): LoadedCourse {
  return {
    courseId: "local-untrusted-pack",
    title: "External Untrusted Lab",
    description: "External course requiring trust before binding.",
    language: "Python",
    version: "1.0.0",
    author: "External Author",
    dependencies: [],
    source: { kind: "localPack", path: "/external/untrusted-pack" },
    entryMarkdownPath: "/external/untrusted-pack/README.md",
    isBuiltin: false,
    trusted: false,
    introHtml: "<p>External intro</p>",
    totalExercises: 1,
    chapters: [
      {
        chapterId: "ext-ex-1",
        title: "External Exercise 1",
        kind: "exercise",
        presentation: "linearFallback",
        defaultCwd: null,
        entryFile: "app.py",
        summaryHtml: "<p>Summary</p>",
        blocks: [{ kind: "prose", html: "<p>Body</p>" }],
        commands: [],
        threeStep: null,
        reflectionsHtml: null,
      },
    ],
  };
}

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

describe("Phase 1 Camp Home, Learning Activity Heatmap, Smart Resume, and ⌘K Quick Find seam", () => {
  it("renders light Camp Home by default without TopBar, toggles ONLY homeTheme independently, and collapses sidebar", async () => {
    const client = new FakeCoreClient();
    const user = userEvent.setup();
    const { container, unmount } = render(<App client={client} />);

    // Camp Home renders Overview heading and hides legacy Home TopBar
    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent("学习概览");
    expect(container.querySelector("header.topbar")).not.toBeInTheDocument();
    expect(document.documentElement.dataset.surface).toBe("camp");
    expect(document.documentElement.dataset.surfaceTheme).toBe("light");
    expect(document.documentElement.dataset.homeTheme).toBe("light");
    expect(document.documentElement.dataset.workbenchTheme).toBe("dark");

    // Procedural Landscape canvas renders in day mode
    const canvas = container.querySelector("canvas.lab-valley");
    expect(canvas).toBeInTheDocument();
    expect(canvas).toHaveAttribute("data-theme-mode", "light");

    // Zero native <select> elements on Home
    expect(container.querySelectorAll("select")).toHaveLength(0);

    // Toggle sidebar collapse
    const collapseBtn = screen.getByRole("button", { name: "收起侧栏" });
    expect(collapseBtn).toHaveAttribute("aria-expanded", "true");
    await user.click(collapseBtn);
    expect(screen.getByRole("button", { name: "展开侧栏" })).toHaveAttribute(
      "aria-expanded",
      "false"
    );
    await user.click(screen.getByRole("button", { name: "展开侧栏" }));

    // One-click home theme toggle updates ONLY homeTheme and switches Landscape to night
    const themeToggle = screen.getByRole("button", { name: "切换首页为深色外观" });
    await user.click(themeToggle);

    expect(document.documentElement.dataset.homeTheme).toBe("dark");
    expect(document.documentElement.dataset.surfaceTheme).toBe("dark");
    expect(document.documentElement.dataset.workbenchTheme).toBe("dark");
    expect(container.querySelector("canvas.lab-valley")).toHaveAttribute(
      "data-theme-mode",
      "dark"
    );
    expect(client.commandLog).toContainEqual({
      type: "updateSettings",
      payload: { homeTheme: "dark" },
    });

    // Persists across app remount
    unmount();
    const remounted = render(<App client={client} />);
    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent("学习概览");
    expect(document.documentElement.dataset.homeTheme).toBe("dark");
    expect(remounted.container.querySelector("canvas.lab-valley")).toHaveAttribute(
      "data-theme-mode",
      "dark"
    );
  });

  it("shows real empty learning activity state (0 days / 0 exercises), updates live on activityUpdated with hover/focus inspection, and clears via Privacy Settings", async () => {
    const todayKey = formatLocalDate(new Date());
    const client = new FakeCoreClient();
    const user = userEvent.setup();
    render(<App client={client} />);

    await screen.findByRole("heading", { level: 1 });

    // Real empty state: 0 days / 0 exercises, no fake heatmap cells
    const activityCard = screen.getByTestId("camp-activity-card");
    expect(within(activityCard).getByTestId("activity-streak-count")).toHaveTextContent("0");
    expect(within(activityCard).getByTestId("activity-total-count")).toHaveTextContent("0");
    expect(within(activityCard).getByTestId("activity-empty-state")).toBeInTheDocument();
    expect(within(activityCard).queryByTestId("activity-heatmap")).not.toBeInTheDocument();

    // Live activityUpdated event populates real 18-week heatmap
    act(() => {
      client.emitEvent({
        type: "activityUpdated",
        payload: {
          days: [{ date: todayKey, completedCount: 3 }],
          currentStreakDays: 2,
          totalCompleted: 3,
        },
      });
    });

    expect(within(activityCard).getByTestId("activity-streak-count")).toHaveTextContent("2");
    expect(within(activityCard).getByTestId("activity-total-count")).toHaveTextContent("3");
    expect(within(activityCard).queryByTestId("activity-empty-state")).not.toBeInTheDocument();

    const heatmap = within(activityCard).getByTestId("activity-heatmap");
    const todayCell = heatmap.querySelector(`[data-date="${todayKey}"]`) as HTMLElement;
    expect(todayCell).toBeInTheDocument();
    expect(todayCell).toHaveAttribute("data-heat", "3");

    // Keyboard focus on a cell updates the live day detail readout
    act(() => {
      todayCell.focus();
    });
    expect(within(activityCard).getByTestId("activity-detail")).toHaveTextContent("完成 3 题");

    // Clear learning activity from Privacy Settings -> heatmap immediately resets to real empty state
    await user.click(screen.getByRole("button", { name: "设置" }));
    const settingsDialog = screen.getByRole("dialog", { name: "设置" });
    await user.click(within(settingsDialog).getByRole("tab", { name: "隐私与本地数据" }));
    await user.click(within(settingsDialog).getByRole("button", { name: "清空学习记录" }));
    await user.keyboard("{Escape}");

    expect(within(activityCard).getByTestId("activity-streak-count")).toHaveTextContent("0");
    expect(within(activityCard).getByTestId("activity-total-count")).toHaveTextContent("0");
    expect(within(activityCard).getByTestId("activity-empty-state")).toBeInTheDocument();
  });

  it("navigates Overview, Catalog (with custom Select filters), and Workspaces (multi-workspace), and connects sidebar footer tools", async () => {
    const client = new FakeCoreClient({
      recents: [
        {
          workspacePath: "/work/go-primary",
          courseId: "go-goframe-practice",
          courseTitle: "Go 与 GoFrame 开发实践",
          language: "Go",
          courseSource: { kind: "builtin", courseId: "go-goframe-practice" },
          completedExercises: 1,
          totalExercises: 2,
          lastOpenedAt: "2026-12-15T10:00:00.000Z",
          lastChapterId: "ex-1",
        },
        {
          workspacePath: "/work/go-second",
          courseId: "go-goframe-practice",
          courseTitle: "Go 与 GoFrame 开发实践",
          language: "Go",
          courseSource: { kind: "builtin", courseId: "go-goframe-practice" },
          completedExercises: 0,
          totalExercises: 2,
          lastOpenedAt: "2026-12-10T10:00:00.000Z",
        },
      ],
    });
    const user = userEvent.setup();
    const { container } = render(<App client={client} />);

    await screen.findByRole("heading", { level: 1 });

    // Switch to Catalog view and filter via custom Arc Select (zero native <select>)
    const nav = screen.getByRole("navigation", { name: "首页导航" });
    await user.click(within(nav).getByRole("button", { name: "课程库" }));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("课程库");
    expect(container.querySelectorAll("select")).toHaveLength(0);

    const statusSelect = screen.getByRole("combobox", { name: "按学习状态筛选" });
    await user.click(statusSelect);
    await user.click(screen.getByRole("option", { name: "学习中" }));
    expect(within(screen.getByTestId("course-grid")).getAllByRole("button")).toHaveLength(1);
    expect(
      within(screen.getByTestId("course-grid")).getByText("Go 与 GoFrame 开发实践")
    ).toBeInTheDocument();

    // Switch to Workspaces view -> lists BOTH workspaces for the same course
    await user.click(within(nav).getByRole("button", { name: "工作区" }));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("工作区");
    const workspaceList = screen.getByTestId("recent-workspace-list");
    expect(within(workspaceList).getByText("/work/go-primary")).toBeInTheDocument();
    expect(within(workspaceList).getByText("/work/go-second")).toBeInTheDocument();

    // Clicking brand mark returns to Overview
    await user.click(screen.getByRole("button", { name: "返回学习概览" }));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("学习概览");

    // Footer tool: New Course opens ImportCourseModal directly in Author mode
    await user.click(screen.getByRole("button", { name: "新建课程" }));
    const authorDialog = screen.getByRole("dialog", { name: "导入或创作课程包" });
    expect(within(authorDialog).getByLabelText("课程名称")).toBeInTheDocument();
    await user.keyboard("{Escape}");

    // Footer tool: Keyboard Shortcuts opens ShortcutsModal
    await user.click(screen.getByRole("button", { name: "键盘快捷键" }));
    const shortcutsDialog = screen.getByRole("dialog", { name: "键盘快捷键" });
    expect(within(shortcutsDialog).getByText("全局快速查找")).toBeInTheDocument();
    await user.keyboard("{Escape}");

    // Footer tool: Runtime status opens real PreflightPopover
    await user.click(screen.getByRole("button", { name: /运行环境/ }));
    expect(screen.getByRole("dialog", { name: "运行环境" })).toBeInTheDocument();
    await user.keyboard("{Escape}");

    // Header tool: Import Course opens ImportCourseModal
    await user.click(screen.getByRole("button", { name: "导入课程" }));
    expect(screen.getByRole("dialog", { name: "导入或创作课程包" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
  });

  it("supports smart resume via Hero CTA, clickable progress segment, course row with recent workspace, and gates unbound/untrusted courses safely", async () => {
    const untrustedPack = createUntrustedLocalPackFixture();
    const client = new FakeCoreClient({
      localCourses: {
        "/external/untrusted-pack": untrustedPack,
      },
      recents: [
        {
          workspacePath: "/work/go-resume",
          courseId: "go-goframe-practice",
          courseTitle: "Go 与 GoFrame 开发实践",
          language: "Go",
          courseSource: { kind: "builtin", courseId: "go-goframe-practice" },
          completedExercises: 1,
          totalExercises: 2,
          lastOpenedAt: "2026-12-15T10:00:00.000Z",
          lastChapterId: "ex-1",
        },
        {
          workspacePath: "/work/untrusted-dir",
          courseId: "local-untrusted-pack",
          courseTitle: "External Untrusted Lab",
          language: "Python",
          courseSource: { kind: "localPack", path: "/external/untrusted-pack" },
          completedExercises: 0,
          totalExercises: 1,
          lastOpenedAt: "2026-12-14T10:00:00.000Z",
        },
      ],
    });
    const user = userEvent.setup();
    render(<App client={client} />);

    await screen.findByRole("heading", { level: 1 });

    // 1. Clicking Hero CTA resumes latest recent workspace directly on lastChapterId (ex-1)
    await user.click(screen.getByRole("button", { name: "继续练习" }));
    expect(
      await screen.findByRole("heading", {
        level: 2,
        name: "练习 1：让一个请求完成往返",
      })
    ).toBeInTheDocument();
    expect(client.commandLog).toContainEqual({
      type: "openRecentWorkspace",
      payload: { path: "/work/go-resume" },
    });

    // Return Home
    await user.click(screen.getByRole("button", { name: "返回首页" }));
    await screen.findByRole("heading", { level: 1 });

    // 2. Clicking segment 1 ("练习 1" -> first exercise ex-0) on Hero progress rail jumps directly to ex-0
    const heroCard = screen.getByTestId("camp-hero-card");
    await user.click(within(heroCard).getByRole("button", { name: "练习 1" }));
    expect(
      await screen.findByRole("heading", {
        level: 2,
        name: "练习 0：写清楚系统的规则",
      })
    ).toBeInTheDocument();

    // Return Home
    await user.click(screen.getByRole("button", { name: "返回首页" }));
    await screen.findByRole("heading", { level: 1 });

    // 3. Clicking a course WITHOUT a recent workspace (Python) enters workbench workspace-choose gate
    await user.click(
      within(screen.getByTestId("course-grid")).getByRole("button", {
        name: /Python 数据清洗与订单统计/,
      })
    );
    expect(await screen.findByRole("button", { name: "选择工作区" })).toBeInTheDocument();

    // Return Home
    await user.click(screen.getByRole("button", { name: "返回首页" }));
    await screen.findByRole("heading", { level: 1 });

    // 4. Opening an UNTRUSTED external course workspace enters trust gate (no bound workspace execution)
    const nav = screen.getByRole("navigation", { name: "首页导航" });
    await user.click(within(nav).getByRole("button", { name: "工作区" }));
    await user.click(
      within(screen.getByTestId("recent-workspace-list")).getByRole("button", {
        name: /External Untrusted Lab/,
      })
    );
    expect(await screen.findByRole("button", { name: "信任此课程" })).toBeInTheDocument();
  });

  it("supports global ⌘/Ctrl + K Quick Find on both Camp Home and Workbench with full keyboard navigation and focus restoration", async () => {
    const client = new FakeCoreClient({
      recents: [
        {
          workspacePath: "/work/go-cmdk",
          courseId: "go-goframe-practice",
          courseTitle: "Go 与 GoFrame 开发实践",
          language: "Go",
          courseSource: { kind: "builtin", courseId: "go-goframe-practice" },
          completedExercises: 0,
          totalExercises: 2,
          lastOpenedAt: "2026-12-15T10:00:00.000Z",
          lastChapterId: "ex-0",
        },
      ],
    });
    client.writeDiskFile("/work/go-cmdk", "main.go", "package main\n");
    client.writeDiskFile("/work/go-cmdk", "handler.go", "package main\n");
    const user = userEvent.setup();
    render(<App client={client} />);

    await screen.findByRole("heading", { level: 1 });

    // 1. Open Quick Find on Camp Home via sidebar button, Escape restores focus
    const quickFindBtn = screen.getByRole("button", { name: /快速查找/ });
    quickFindBtn.focus();
    await user.click(quickFindBtn);

    const homePalette = screen.getByRole("dialog", { name: "快速查找" });
    const homeInput = within(homePalette).getByRole("textbox");
    expect(homeInput).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "快速查找" })).not.toBeInTheDocument();
    expect(quickFindBtn).toHaveFocus();

    // 2. Open Quick Find via Ctrl+K on Home, search for Go workspace, open via Enter
    await user.keyboard("{Control>}k{/Control}");
    const homePalette2 = screen.getByRole("dialog", { name: "快速查找" });
    const homeInput2 = within(homePalette2).getByRole("textbox");
    await user.type(homeInput2, "go-cmdk");
    await user.keyboard("{Enter}");

    expect(
      await screen.findByRole("heading", {
        level: 2,
        name: "练习 0：写清楚系统的规则",
      })
    ).toBeInTheDocument();

    // 3. In Workbench: Ctrl+K prioritizes current course chapters & workspace files
    await user.keyboard("{Control>}k{/Control}");
    const wbPalette = screen.getByRole("dialog", { name: "快速查找" });
    const wbInput = within(wbPalette).getByRole("textbox");
    expect(wbInput).toHaveFocus();

    // Search for chapter ex-1 and jump via ArrowDown / Enter
    await user.type(wbInput, "让一个请求完成往返");
    await user.keyboard("{Enter}");
    expect(
      await screen.findByRole("heading", {
        level: 2,
        name: "练习 1：让一个请求完成往返",
      })
    ).toBeInTheDocument();

    // 4. In Workbench: Ctrl+K searches bound workspace files and opens selected file
    await user.keyboard("{Control>}k{/Control}");
    const filePalette = screen.getByRole("dialog", { name: "快速查找" });
    const fileInput = within(filePalette).getByRole("textbox");
    await user.type(fileInput, "handler.go");
    await user.keyboard("{Enter}");

    expect(await screen.findByRole("tab", { name: /handler\.go/ })).toBeInTheDocument();

    // 5. Return Home and click Hero "练习目录" quick trigger -> opens course + chapters palette
    await user.click(screen.getByRole("button", { name: "返回首页" }));
    await screen.findByRole("heading", { level: 1 });

    await user.click(screen.getByRole("button", { name: "练习目录" }));
    const chaptersPalette = await screen.findByRole("dialog", { name: "练习目录" });
    expect(within(chaptersPalette).getByText("练习 0：写清楚系统的规则")).toBeInTheDocument();
    await user.keyboard("{Escape}");
  });

  it("applies tabular .mono styling to live counters in CampActivityCard, CampCourseList, and CampWorkspacesView", async () => {
    const client = new FakeCoreClient({
      activity: {
        days: [{ date: "2026-12-16", completedCount: 2 }],
        currentStreakDays: 1,
        totalCompleted: 2,
      },
    });
    const user = userEvent.setup();
    const { container } = render(<App client={client} />);

    await screen.findByRole("heading", { level: 1 });
    expect(screen.getByTestId("activity-streak-count")).toHaveClass("mono");
    expect(screen.getByTestId("activity-total-count")).toHaveClass("mono");

    const courseCount = container.querySelector(".camp-list-count");
    expect(courseCount).toBeInTheDocument();
    expect(courseCount).toHaveClass("mono");

    const nav = screen.getByRole("navigation", { name: "首页导航" });
    await user.click(within(nav).getByRole("button", { name: "工作区" }));
    const workspaceCount = container.querySelector(".camp-workspaces .camp-list-count");
    expect(workspaceCount).toBeInTheDocument();
    expect(workspaceCount).toHaveClass("mono");
  });

  it("preserves explicit chapter selected from Hero progress segment across first workspace bind", async () => {
    const client = new FakeCoreClient({
      pickedPaths: { workspaceDir: "/work/go-first-bind" },
    });
    const user = userEvent.setup();
    render(<App client={client} />);

    await screen.findByRole("heading", { level: 1 });
    const heroCard = screen.getByTestId("camp-hero-card");

    // Click segment 2 ("练习 2" -> ex-1) for an unbound course
    await user.click(within(heroCard).getByRole("button", { name: "练习 2" }));
    expect(
      await screen.findByRole("heading", {
        level: 2,
        name: "练习 1：让一个请求完成往返",
      })
    ).toBeInTheDocument();

    // Bind a brand-new workspace from the gate card -> must preserve ex-1 (not overwrite back to ex-0)
    await user.click(await screen.findByRole("button", { name: "选择工作区" }));
    expect(
      await screen.findByRole("heading", {
        level: 2,
        name: "练习 1：让一个请求完成往返",
      })
    ).toBeInTheDocument();
    expect(client.commandLog).toContainEqual({
      type: "setWorkspaceChapter",
      payload: { chapterId: "ex-1" },
    });
  });

  it("indexes deeply nested workspace files in Workshop ⌘K Quick Find while skipping ignored directories", async () => {
    const root = "/work/java-deep";
    const client = new FakeCoreClient({
      recents: [
        {
          workspacePath: root,
          courseId: "go-goframe-practice",
          courseTitle: "Go 与 GoFrame 开发实践",
          language: "Go",
          courseSource: { kind: "builtin", courseId: "go-goframe-practice" },
          completedExercises: 0,
          totalExercises: 2,
          lastOpenedAt: "2026-12-15T10:00:00.000Z",
          lastChapterId: "ex-0",
        },
      ],
    });
    const deepFile = "src/main/java/com/example/app/OrderService.java";
    client.writeDiskFile(root, deepFile, "public class OrderService {}\n");
    client.writeDiskFile(root, "dist/bundle.js", "console.log('dist');\n");
    client.writeDiskFile(root, "node_modules/pkg/index.js", "module.exports = {};\n");
    client.writeDiskFile(root, "target/debug/app.txt", "target\n");
    client.writeDiskFile(root, ".git/config", "[core]\n");
    client.writeDiskFile(root, ".codelab/state.json", "{}\n");

    const user = userEvent.setup();
    render(<App client={client} />);

    await user.click(await screen.findByRole("button", { name: "继续练习" }));
    await screen.findByTestId("workshop-topbar");

    await user.keyboard("{Control>}k{/Control}");
    const palette = await screen.findByRole("dialog", { name: "快速查找" });
    const input = within(palette).getByRole("textbox");

    // Deeply nested file (depth 6) MUST be searchable and openable
    await user.type(input, "OrderService.java");
    expect(await within(palette).findByRole("option", { name: new RegExp(deepFile) })).toBeInTheDocument();

    // Ignored directories must NOT appear in results
    await user.clear(input);
    await user.type(input, "bundle.js");
    expect(within(palette).queryByRole("option", { name: /bundle\.js/ })).not.toBeInTheDocument();

    await user.clear(input);
    await user.type(input, "OrderService.java");
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("tab", { name: /OrderService\.java/ })).toBeInTheDocument();
  });

  it("reflects recent.lastChapterId in CampHeroCard next-exercise hint and current progress segment for out-of-order resume", async () => {
    const client = new FakeCoreClient({
      recents: [
        {
          workspacePath: "/work/ts-ooo",
          courseId: "ts-data-pipeline",
          courseTitle: "TypeScript 异步数据管道",
          language: "JS/TS",
          courseSource: { kind: "builtin", courseId: "ts-data-pipeline" },
          completedExercises: 1,
          totalExercises: 8,
          lastOpenedAt: "2026-12-16T08:00:00.000Z",
          lastChapterId: "ex-5",
        },
      ],
    });
    render(<App client={client} />);

    await screen.findByRole("heading", { level: 1 });
    const heroCard = screen.getByTestId("camp-hero-card");

    expect(heroCard).toHaveTextContent("已完成 1 / 8 节 · 下一节：练习 5");
    expect(within(heroCard).getByRole("button", { name: "练习 5" })).toHaveAttribute(
      "data-current",
      "true"
    );
    expect(within(heroCard).getByRole("button", { name: "练习 2" })).not.toHaveAttribute(
      "data-current"
    );
  });

  it("does not surface a spurious NO_ACTIVE_COURSE toast when returning home while a terminal poll is in flight", async () => {
    const client = new FakeCoreClient({
      recents: [
        {
          workspacePath: "/work/go-teardown-race",
          courseId: "go-goframe-practice",
          courseTitle: "Go 与 GoFrame 开发实践",
          language: "Go",
          courseSource: { kind: "builtin", courseId: "go-goframe-practice" },
          completedExercises: 0,
          totalExercises: 2,
          lastOpenedAt: "2026-12-16T08:00:00.000Z",
          lastChapterId: "ex-1",
        },
      ],
    });

    const originalDispatch = client.dispatch.bind(client);
    let courseClosed = false;
    client.dispatch = async (command) => {
      if (command.type === "closeActiveCourse") {
        courseClosed = true;
        // Keep closeActiveCourse pending long enough for the active terminal poll (250ms)
        // to hit Core after active_course is cleared, reproducing the desktop race.
        await new Promise((resolve) => setTimeout(resolve, 320));
        return originalDispatch(command);
      }
      if (courseClosed && command.type === "readTerminals") {
        throw new CoreCommandError({ code: "NO_ACTIVE_COURSE" });
      }
      return originalDispatch(command);
    };

    const user = userEvent.setup();
    render(<App client={client} />);

    await user.click(await screen.findByRole("button", { name: "继续练习" }));
    await screen.findByTestId("workshop-topbar");

    // Open Terminal tab and spawn a terminal so the 250ms readTerminals poll is active
    await user.click(screen.getByRole("tab", { name: /终端/ }));
    await user.click(await screen.findByRole("button", { name: /新建终端/ }));

    // Return to Camp Home while readTerminals polling is active
    await user.click(screen.getByRole("button", { name: "返回首页" }));
    await screen.findByRole("heading", { level: 1, name: "学习概览" });

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
