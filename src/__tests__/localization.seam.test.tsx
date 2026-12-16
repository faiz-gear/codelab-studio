import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import {
  DEFAULT_SETTINGS,
  type AppCommand,
  type AppResponse,
  type LearningProgress,
  type LoadedCourse,
  type Locale,
  type PreflightReport,
} from "../core/contracts";
import {
  formatCheckDiff,
  formatDomainError,
  getMessages,
  interpolate,
} from "../i18n";
import { formatCheckFailureQuote } from "../tutor/contextRequest";
import { CheckResults } from "../verification/CheckResults";
import { GuidedCheckPanel } from "../workspace/GuidedExercise";
import { createBuiltinGoCourseFixture, FakeCoreClient } from "./fakeCoreClient";

beforeEach(() => {
  window.localStorage.clear();
  document.documentElement.dataset.theme = "light";
  document.documentElement.dataset.accent = "neutral";
  document.documentElement.lang = "zh-CN";
});

describe("Localization consistency across zh-CN and en-US seams (#63)", () => {
  it("localizes built-in recent Workspace titles on Welcome Home in en-US while preserving external titles", async () => {
    const client = new FakeCoreClient({
      settings: { locale: "en-US" },
      recents: [
        {
          workspacePath: "/Users/learner/codelab/ts-lab",
          courseId: "ts-data-pipeline",
          courseTitle: "TypeScript 数据流水线实战",
          language: "JS/TS",
          completedExercises: 2,
          totalExercises: 8,
          lastOpenedAt: new Date().toISOString(),
        },
        {
          workspacePath: "/Users/learner/codelab/custom-pack",
          courseId: "external-custom-course",
          courseTitle: "Team Internal Service Lab",
          language: "Go",
          completedExercises: 1,
          totalExercises: 3,
          lastOpenedAt: new Date().toISOString(),
        },
      ],
    });

    const user = userEvent.setup();
    render(<App client={client} />);

    const heroCard = await screen.findByTestId("camp-hero-card");
    expect(
      within(heroCard).getByRole("heading", { name: "TypeScript Data Pipeline Lab" })
    ).toBeInTheDocument();
    expect(
      within(heroCard).getByRole("button", { name: "Continue" })
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Workspaces" }));
    const recentList = screen.getByTestId("recent-workspace-list");
    expect(
      within(recentList).getByText("TypeScript Data Pipeline Lab")
    ).toBeInTheDocument();
    expect(
      within(recentList).getByText("Team Internal Service Lab")
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/TypeScript 数据流水线实战/)
    ).not.toBeInTheDocument();
  });

  it("interpolates localized theme and accent labels in the copied theme toast in both locales", async () => {
    const client = new FakeCoreClient({
      settings: { locale: "zh-CN", theme: "dark", accent: "violet" },
    });
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);

    render(<App client={client} />);
    await screen.findByRole("heading", { level: 1 });

    await user.click(screen.getByRole("button", { name: "设置" }));
    const settingsDialog = screen.getByRole("dialog", { name: "设置" });
    await user.click(within(settingsDialog).getByRole("tab", { name: "编辑器与桌面" }));
    await user.click(within(settingsDialog).getByRole("button", { name: "复制主题配置" }));

    expect(
      await screen.findByText("已复制主题配置（深色 · 紫罗兰）")
    ).toBeInTheDocument();

    await user.click(within(settingsDialog).getByRole("button", { name: "English" }));
    await user.click(
      within(settingsDialog).getByRole("button", { name: "Copy theme config" })
    );

    expect(
      await screen.findByText("Copied theme config (Dark · Violet)")
    ).toBeInTheDocument();
  });

  it("localizes the custom ACP preset badge in zh-CN across TutorDrawer and TutorSettingsPanel", async () => {
    const client = new FakeCoreClient({
      settings: {
        locale: "zh-CN",
        tutor: {
          ...DEFAULT_SETTINGS.tutor,
          preset: "custom",
          command: "my-local-acp --stdio",
        },
      },
      pickedPaths: { workspaceDir: "/work/custom-acp" },
    });
    const user = userEvent.setup();
    render(<App client={client} />);

    // Open builtin course and AI Tutor drawer
    await user.click(
      await screen.findByRole("button", { name: "开始练习" })
    );
    await user.click(screen.getByRole("button", { name: "AI 助教" }));

    const drawer = await screen.findByTestId("tutor-drawer");
    expect(within(drawer).getByText("ACP · 自定义")).toBeInTheDocument();
    expect(within(drawer).queryByText("ACP · Custom")).not.toBeInTheDocument();

    // Click the ACP badge to open Tutor Settings
    await user.click(within(drawer).getByText("ACP · 自定义"));
    const settingsPanel = await screen.findByTestId("tutor-settings-panel");
    expect(within(settingsPanel).getByText("自定义")).toBeInTheDocument();
    expect(within(settingsPanel).queryByText("Custom")).not.toBeInTheDocument();
  });

  it("localizes managed LSP ToolCheck status instead of rendering raw 'managed'", async () => {
    const preflight: PreflightReport = {
      revision: 1,
      checked: true,
      probing: false,
      installingCount: 0,
      installDir: "/codelab/runtimes",
      languages: [
        {
          language: "Go",
          status: "ok",
          system: [
            {
              tool: "go",
              status: "ok",
              value: "1.23.12",
              executable: "/usr/local/bin/go",
              problem: null,
            },
          ],
          lsp: {
            tool: "gopls",
            status: "ok",
            value: "managed",
            executable: "/codelab/runtimes/go/lsp/gopls",
            problem: null,
          },
          managed: null,
          selected: { source: "system", tool: "go" },
          preferManaged: false,
          canInstall: false,
          install: null,
        },
      ],
      tools: [],
      goProxy: null,
    };

    const client = new FakeCoreClient({
      settings: { locale: "zh-CN" },
      preflight,
    });
    const user = userEvent.setup();
    render(<App client={client} />);

    await user.click(await screen.findByRole("button", { name: /运行环境/ }));
    const popover = within(screen.getByRole("dialog", { name: "运行环境" }));
    expect(popover.getByText("gopls")).toBeInTheDocument();
    expect(popover.getByText("托管")).toBeInTheDocument();
    expect(popover.queryByText("managed")).not.toBeInTheDocument();
  });

  it("localizes dataDir store errors and all Course Pack diagnostic reasonCodes", () => {
    expect(
      formatDomainError(
        { code: "STORAGE_WRITE_FAILED", details: { store: "dataDir" } },
        "zh-CN"
      )
    ).toBe("保存本地数据（应用数据目录）失败，请检查磁盘空间与写权限。");
    expect(
      formatDomainError(
        { code: "STORAGE_READ_FAILED", details: { store: "dataDir" } },
        "en-US"
      )
    ).toBe(
      "Failed to read local store (application data directory). Check directory permissions and retry."
    );

    const zhReasons = getMessages("zh-CN").coursePack.diagnosticReasons;
    const enReasons = getMessages("en-US").coursePack.diagnosticReasons;
    for (const code of [
      "MISSING_MANIFEST",
      "MANIFEST_READ_FAILED",
      "CHECKS_READ_FAILED",
      "UNSUPPORTED_CHAPTER_KIND",
      "UNSUPPORTED_LANGUAGE",
      "INVALID_TIMEOUT",
    ]) {
      expect(zhReasons[code]).toBeTruthy();
      expect(enReasons[code]).toBeTruthy();
    }
  });

  it("localizes known CheckDiff wire tokens in CheckResults, GuidedExercise, and failure quotes while keeping test names", async () => {
    const course = createBuiltinGoCourseFixture();
    const client = new FakeCoreClient({
      settings: { locale: "zh-CN" },
      builtinCourses: [course],
      pickedPaths: { workspaceDir: "/work/diff-l10n" },
    });
    client.writeDiskFile("/work/diff-l10n", "main.go", "package main\n");
    const user = userEvent.setup();
    render(<App client={client} />);

    await user.click(
      await screen.findByRole("button", { name: "开始练习" })
    );
    await user.click(await screen.findByRole("button", { name: "选择工作区" }));

    const result = {
      checkId: "v1",
      status: "failed" as const,
      durationMs: 18,
      diffs: [
        { label: "status", expected: "200", actual: "500" },
        { label: "bodyContains", expected: "ok", actual: "fail" },
        { label: "exitCode", expected: "0", actual: "1" },
        { label: "TestHealthEndpoint", expected: "pass", actual: "missingOrFailed" },
        { label: "goTestReport", expected: "pass", actual: "ambiguousTestName" },
      ],
      rawOutput: "",
      testCases: [],
      error: null,
    };

    const progress: LearningProgress = {
      workspaceId: client.progress!.workspaceId,
      completedExercises: 0,
      totalExercises: 10,
      runningChapterId: null,
      chapters: {
        "ex-0": {
          completionState: "in_progress",
          selfChecks: {},
          lastCheckResults: [result],
        },
      },
    };
    act(() => client.emitEvent({ type: "progressUpdated", payload: progress }));

    await user.click(screen.getByRole("tab", { name: /验收结果/ }));
    const panel = await screen.findByRole("tabpanel", { name: /验收结果/ });

    expect(within(panel).getByText("状态码")).toBeInTheDocument();
    expect(within(panel).getByText("响应体包含")).toBeInTheDocument();
    expect(within(panel).getByText("退出码")).toBeInTheDocument();
    expect(within(panel).getByText("Go 测试报告")).toBeInTheDocument();
    expect(within(panel).getByText("TestHealthEndpoint")).toBeInTheDocument();
    expect(within(panel).getByText("未运行或未通过")).toBeInTheDocument();
    expect(within(panel).getByText("测试名称匹配不唯一")).toBeInTheDocument();
    expect(within(panel).queryByText("bodyContains")).not.toBeInTheDocument();
    expect(within(panel).queryByText("missingOrFailed")).not.toBeInTheDocument();
    expect(within(panel).queryByText("ambiguousTestName")).not.toBeInTheDocument();

    const zhQuote = formatCheckFailureQuote(
      undefined,
      result,
      getMessages("zh-CN"),
      "zh-CN"
    );
    expect(zhQuote).toContain("状态码");
    expect(zhQuote).toContain("响应体包含");
    expect(zhQuote).toContain("未运行或未通过");
    expect(zhQuote).not.toContain("bodyContains");
    expect(zhQuote).not.toContain("missingOrFailed");

    const enQuote = formatCheckFailureQuote(
      undefined,
      result,
      getMessages("en-US"),
      "en-US"
    );
    expect(enQuote).toContain("HTTP status");
    expect(enQuote).toContain("Body contains");
    expect(enQuote).toContain("Missing or failed");
  });

  it("localizes Tutor Context Snapshot chip previews in zh-CN while preserving the English LLM wire preamble", async () => {
    const client = new FakeCoreClient({
      settings: { locale: "zh-CN" },
      pickedPaths: { workspaceDir: "/work/tutor-preview" },
    });
    client.markPortConflict(0, "panic: nil pointer dereference");
    client.writeDiskFile(
      "/work/tutor-preview",
      "task-api/main.go",
      "package main\nfunc main() {}\n"
    );
    const user = userEvent.setup();
    render(<App client={client} />);

    await user.click(
      await screen.findByRole("button", { name: "开始练习" })
    );
    await user.click(await screen.findByRole("button", { name: "选择工作区" }));
    await user.click(screen.getByRole("button", { name: "AI 助教" }));

    const drawer = await screen.findByTestId("tutor-drawer");
    const contextBar = within(drawer).getByTestId("tutor-context-bar");
    await waitFor(() => {
      expect(within(contextBar).getByTestId("context-chip-chapter")).toBeInTheDocument();
      expect(within(contextBar).getByTestId("context-chip-terminalErrors")).toBeInTheDocument();
    });

    await user.click(
      within(within(contextBar).getByTestId("context-chip-chapter")).getByRole(
        "button",
        { name: /预览/ }
      )
    );
    const chapterPreview = within(drawer).getByTestId("context-chip-preview");
    expect(chapterPreview).toHaveTextContent("当前章节");
    expect(chapterPreview).not.toHaveTextContent("Current Chapter");

    await user.click(
      within(
        within(contextBar).getByTestId("context-chip-terminalErrors")
      ).getByRole("button", { name: /预览/ })
    );
    const termPreview = within(drawer).getByTestId("context-chip-preview");
    expect(termPreview).toHaveTextContent("终端报错尾");
    expect(termPreview).toHaveTextContent("panic: nil pointer dereference");
    expect(termPreview).not.toHaveTextContent("Terminal Error Tail");

    // Switch to en-US via Settings -> Editor & Desktop and verify preview switches to English with zero CJK
    await user.click(screen.getByRole("button", { name: "设置" }));
    const settingsDialog = screen.getByRole("dialog", { name: "设置" });
    await user.click(within(settingsDialog).getByRole("tab", { name: "编辑器与桌面" }));
    await user.click(within(settingsDialog).getByRole("button", { name: "English" }));
    await user.keyboard("{Escape}");

    const enTermPreview = within(drawer).getByTestId("context-chip-preview");
    expect(enTermPreview).toHaveTextContent("Terminal Error Tail");
    expect(enTermPreview).toHaveTextContent("panic: nil pointer dereference");
    expect(enTermPreview.textContent).not.toMatch(/[\u4e00-\u9fff]/);
  });

  it("localizes GuidedCheckPanel diffs while preserving wire-token deduplication for failed test cases", () => {
    const noop = () => {};
    render(
      <GuidedCheckPanel
        stage="retry"
        busy={false}
        edited={true}
        editedAfterResult={false}
        chapterProgress={{
          completionState: "in_progress",
          selfChecks: {},
          lastCheckResults: [],
        }}
        checks={[]}
        results={[
          {
            checkId: "v-suite",
            status: "failed",
            durationMs: 22,
            diffs: [
              // Detailed diff + redundant missingOrFailed diff for same test: selectGuidedDiffs must keep only the detailed one
              { label: "TestAlreadyReported", expected: "pass", actual: "assertion failed" },
              { label: "TestAlreadyReported", expected: "pass", actual: "missingOrFailed" },
              // Non-redundant missing test & bodyContains: must render localized
              { label: "TestMissingFromRun", expected: "pass", actual: "missingOrFailed" },
              { label: "bodyContains", expected: "ok", actual: "err" },
            ],
            rawOutput: "",
            testCases: [],
            error: null,
          },
        ]}
        completedExercises={0}
        totalExercises={10}
        nextChapter={null}
        locale="zh-CN"
        messages={getMessages("zh-CN")}
        onVerify={noop}
        onReturnToEdit={noop}
        onSelectChapter={noop}
        onToggleSelfCheck={noop}
        onAskFailure={noop}
      />
    );

    const details = screen.getByTestId("guided-failure-details");
    expect(within(details).getByText("响应体包含")).toBeInTheDocument();
    expect(within(details).getByText("TestMissingFromRun")).toBeInTheDocument();
    expect(within(details).getByText("未运行或未通过")).toBeInTheDocument();
    expect(within(details).queryByText("bodyContains")).not.toBeInTheDocument();
    expect(within(details).queryByText("missingOrFailed")).not.toBeInTheDocument();
    // TestAlreadyReported appears only once (detailed diff kept, redundant missingOrFailed dropped)
    expect(within(details).getAllByText(/TestAlreadyReported/)).toHaveLength(1);
    expect(within(details).getByText("assertion failed")).toBeInTheDocument();
  });

  it("renders headingless Markdown fallback chapter title localized in zh-CN and switches to Overview in en-US", async () => {
    const mdPath = "/docs/notes.md";
    const headinglessCourse: LoadedCourse = {
      courseId: "local-md-notes",
      title: "notes",
      description: "",
      language: null,
      version: null,
      author: null,
      dependencies: [],
      source: { kind: "localMarkdown", path: mdPath },
      entryMarkdownPath: mdPath,
      isBuiltin: false,
      trusted: false,
      introHtml: null,
      totalExercises: 0,
      chapters: [
        {
          chapterId: "overview",
          title: "Overview",
          hasFallbackTitle: true,
          kind: "guide",
          presentation: "linearFallback",
          defaultCwd: null,
          entryFile: null,
          summaryHtml: null,
          blocks: [{ kind: "prose", html: "<p>Quick notes.</p>" }],
          commands: [],
          threeStep: null,
          reflectionsHtml: null,
        },
      ],
    };

    const client = new FakeCoreClient({
      settings: { locale: "zh-CN" },
      localCourses: { [mdPath]: headinglessCourse },
    });
    const user = userEvent.setup();
    render(<App client={client} />);

    await user.click(await screen.findByRole("button", { name: "导入课程" }));
    await user.type(screen.getByLabelText("本地 Markdown 文件路径"), mdPath);
    await user.click(screen.getByRole("button", { name: "打开 Markdown 手册" }));

    expect(
      await screen.findByRole("heading", { level: 2, name: "概览" })
    ).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 2, name: "Overview" })).toBeNull();

    // Switch locale to en-US and verify fallback title updates live to "Overview"
    await user.click(screen.getByRole("button", { name: "设置" }));
    const settingsDialog = screen.getByRole("dialog", { name: "设置" });
    await user.click(within(settingsDialog).getByRole("tab", { name: "编辑器与桌面" }));
    await user.click(within(settingsDialog).getByRole("button", { name: "English" }));
    await user.keyboard("{Escape}");

    expect(
      await screen.findByRole("heading", { level: 2, name: "Overview" })
    ).toBeInTheDocument();
  });

  it("guards prototype-chain lookups in formatCheckDiff, CheckResults, formatCheckFailureQuote, and i18n helpers", () => {
    const protoDiffs = [
      { label: "toString", expected: "constructor", actual: "valueOf" },
      { label: "constructor", expected: "toString", actual: "hasOwnProperty" },
    ];

    for (const locale of ["zh-CN", "en-US"] as const) {
      const messages = getMessages(locale);
      for (const diff of protoDiffs) {
        const formatted = formatCheckDiff(diff, messages);
        expect(formatted).toEqual(diff);
        expect(typeof formatted.label).toBe("string");
        expect(typeof formatted.expected).toBe("string");
        expect(typeof formatted.actual).toBe("string");
      }
    }

    expect(interpolate("keep {toString} and {constructor}", {})).toBe(
      "keep {toString} and {constructor}"
    );
    expect(formatDomainError({ code: "toString" }, "en-US")).toBe(
      getMessages("en-US").errors.UNEXPECTED_ERROR
    );
    expect(
      formatDomainError(
        { code: "STORAGE_WRITE_FAILED", details: { store: "constructor" } },
        "en-US"
      )
    ).toContain("constructor");
    expect(
      formatDomainError(
        { code: "STORAGE_WRITE_FAILED", details: { store: "constructor" } },
        "en-US"
      )
    ).not.toContain("[native code]");

    const result = {
      checkId: "proto-check",
      status: "failed" as const,
      durationMs: 12,
      diffs: protoDiffs,
      rawOutput: "",
      testCases: [],
      error: null,
    };

    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const { container } = render(
        <CheckResults
          checks={[]}
          results={[result]}
          messages={getMessages("zh-CN")}
          locale="zh-CN"
        />
      );
      expect(errorSpy).not.toHaveBeenCalled();
      expect(container.textContent).toContain("toString");
      expect(container.textContent).toContain("constructor");
      expect(container.textContent).toContain("valueOf");
      expect(container.textContent).toContain("hasOwnProperty");
      expect(container.textContent).not.toContain("[native code]");
    } finally {
      errorSpy.mockRestore();
    }

    for (const locale of ["zh-CN", "en-US"] as const) {
      const quote = formatCheckFailureQuote(
        undefined,
        result,
        getMessages(locale),
        locale
      );
      expect(quote).toContain("toString");
      expect(quote).toContain("constructor");
      expect(quote).toContain("valueOf");
      expect(quote).toContain("hasOwnProperty");
      expect(quote).not.toContain("function ");
      expect(quote).not.toContain("[native code]");
    }
  });

  it("preserves authored courseTitle for external localPack recents whose courseId collides with a built-in course", async () => {
    const client = new FakeCoreClient({
      settings: { locale: "en-US" },
      recents: [
        {
          workspacePath: "/Users/learner/codelab/acme-go-pack",
          courseId: "go-goframe-practice",
          courseTitle: "Acme Internal Go Service Workshop",
          language: "Go",
          courseSource: {
            kind: "localPack",
            path: "/Users/learner/packs/acme-go",
          },
          completedExercises: 3,
          totalExercises: 5,
          lastOpenedAt: new Date().toISOString(),
        },
        {
          workspacePath: "/Users/learner/codelab/ts-builtin",
          courseId: "ts-data-pipeline",
          courseTitle: "TypeScript 数据流水线实战",
          language: "JS/TS",
          courseSource: {
            kind: "builtin",
            courseId: "ts-data-pipeline",
          },
          completedExercises: 2,
          totalExercises: 8,
          lastOpenedAt: new Date().toISOString(),
        },
      ],
    });
    const user = userEvent.setup();
    render(<App client={client} />);

    const heroCard = await screen.findByTestId("camp-hero-card");
    expect(
      within(heroCard).getByRole("heading", { name: "Acme Internal Go Service Workshop" })
    ).toBeInTheDocument();
    expect(within(heroCard).getByRole("button", { name: "Continue" })).toBeInTheDocument();

    // Built-in catalog row for go-goframe-practice must not inherit the external localPack progress (3 / 5).
    const courseGrid = screen.getByTestId("course-grid");
    const goCard = within(courseGrid)
      .getByText("Go & GoFrame Engineering Practice")
      .closest("button");
    expect(goCard).not.toBeNull();
    expect(goCard!).toHaveTextContent("0 / 10");
    expect(goCard!).not.toHaveTextContent("3 / 5");

    // Check Workspaces view titles
    await user.click(screen.getByRole("button", { name: "Workspaces" }));
    const recentList = screen.getByTestId("recent-workspace-list");
    expect(
      within(recentList).getByText("Acme Internal Go Service Workshop")
    ).toBeInTheDocument();
    expect(
      await within(recentList).findByText("TypeScript Data Pipeline Lab")
    ).toBeInTheDocument();
    expect(
      within(recentList).queryByText("Go & GoFrame Engineering Practice")
    ).not.toBeInTheDocument();

    // Switching to zh-CN still preserves the authored external title while localizing the genuine builtin recent.
    await user.click(screen.getByRole("button", { name: "Settings" }));
    const settingsDialog = screen.getByRole("dialog", { name: "Settings" });
    await user.click(within(settingsDialog).getByRole("tab", { name: "Editor & Desktop" }));
    await user.click(within(settingsDialog).getByRole("button", { name: "简体中文" }));
    await user.keyboard("{Escape}");

    expect(
      within(recentList).getByText("Acme Internal Go Service Workshop")
    ).toBeInTheDocument();
    expect(
      await within(recentList).findByText("TypeScript 数据流水线实战")
    ).toBeInTheDocument();
    expect(
      within(recentList).queryByText("Go 与 GoFrame 开发实践")
    ).not.toBeInTheDocument();

    // Overview hero still preserves authored external title
    await user.click(screen.getByRole("button", { name: "学习概览" }));
    expect(
      within(screen.getByTestId("camp-hero-card")).getByRole("heading", {
        name: "Acme Internal Go Service Workshop",
      })
    ).toBeInTheDocument();
  });

  it("switches built-in Course Pack content, TopBar, checks, and Tutor Context Snapshot live without losing activeChapterId or workspace edits", async () => {
    const client = new FakeCoreClient({
      settings: { locale: "zh-CN" },
      pickedPaths: { workspaceDir: "/work/live-bilingual" },
    });
    client.writeDiskFile("/work/live-bilingual", "task-api/main.go", "package main\n");
    const user = userEvent.setup();
    render(<App client={client} />);

    // Start in zh-CN and open built-in Go course
    const courseGrid = await screen.findByTestId("course-grid");
    await user.click(
      await within(courseGrid).findByRole("button", { name: /Go 与 GoFrame 开发实践/ })
    );
    await user.click(await screen.findByRole("button", { name: "选择工作区" }));
    await screen.findByText("/work/live-bilingual");

    // Navigate to Exercise 1 and edit a file + open AI Tutor drawer
    await user.click(screen.getByRole("button", { name: "下一节" }));
    expect(
      await screen.findByRole("heading", { level: 2, name: "练习 1：让一个请求完成往返" })
    ).toBeInTheDocument();
    expect(screen.getByText(/GET \/healthz 返回 200/)).toBeInTheDocument();

    await user.click(
      within(screen.getByTestId("manual-pane")).getByRole("button", { name: /task-api\/main\.go/ })
    );
    const editor = await screen.findByRole("textbox", { name: "编辑 task-api/main.go" });
    await user.type(editor, "// unsaved edit");

    await user.click(screen.getByRole("button", { name: "AI 助教" }));
    const tutorDrawer = await screen.findByTestId("tutor-drawer");
    await waitFor(() => {
      expect(within(tutorDrawer).getByTestId("context-chip-chapter")).toHaveTextContent(
        "练习 1：让一个请求完成往返"
      );
    });

    // Switch live to en-US via Settings -> Editor & Desktop
    await user.click(screen.getByRole("button", { name: "设置" }));
    const settingsDialog = screen.getByRole("dialog", { name: "设置" });
    await user.click(within(settingsDialog).getByRole("tab", { name: "编辑器与桌面" }));
    await user.click(within(settingsDialog).getByRole("button", { name: "English" }));
    await user.keyboard("{Escape}");

    // Active chapter stays ex-1 with English title, English course switcher, and English Tutor Context Snapshot
    expect(screen.getByTestId("workshop-course-switcher")).toHaveTextContent(
      "Go & GoFrame Engineering Practice"
    );
    await waitFor(() => {
      expect(within(screen.getByTestId("tutor-drawer")).getByTestId("context-chip-chapter")).toHaveTextContent(
        "Exercise 1: Complete a Single Request Round-Trip"
      );
    });
    // Switch right pane to Instructions tab to verify English chapter title and check title
    await user.click(screen.getByRole("button", { name: "Instructions" }));
    expect(
      await screen.findByRole("heading", {
        level: 2,
        name: "Exercise 1: Complete a Single Request Round-Trip",
      })
    ).toBeInTheDocument();
    expect(
      screen.getByText('GET /healthz returns 200 {"status":"ok"}')
    ).toBeInTheDocument();
    // Bound workspace and unsaved editor draft remain completely intact
    expect(screen.getByRole("textbox", { name: "Edit task-api/main.go" })).toHaveValue(
      "package main\n// unsaved edit"
    );
  });

  it("updates built-in Recent Workspace titles live on locale switch while preserving external localPack titles", async () => {
    const client = new FakeCoreClient({
      settings: { locale: "zh-CN" },
      recents: [
        {
          workspacePath: "/Users/learner/codelab/ts-builtin",
          courseId: "ts-data-pipeline",
          courseTitle: "TypeScript 数据流水线实战",
          language: "JS/TS",
          courseSource: { kind: "builtin", courseId: "ts-data-pipeline" },
          completedExercises: 3,
          totalExercises: 8,
          lastOpenedAt: new Date().toISOString(),
        },
        {
          workspacePath: "/Users/learner/codelab/ts-external-fork",
          courseId: "ts-data-pipeline",
          courseTitle: "External Fork Pack Title",
          language: "JS/TS",
          courseSource: { kind: "localPack", path: "/packs/ts-fork" },
          completedExercises: 1,
          totalExercises: 8,
          lastOpenedAt: new Date().toISOString(),
        },
      ],
    });
    const user = userEvent.setup();
    render(<App client={client} />);

    await user.click(await screen.findByRole("button", { name: "工作区" }));
    const recentList = await screen.findByTestId("recent-workspace-list");
    expect(
      await within(recentList).findByText("TypeScript 数据流水线实战")
    ).toBeInTheDocument();
    expect(
      within(recentList).getByText("External Fork Pack Title")
    ).toBeInTheDocument();

    // Switch live to en-US -> built-in recent updates from builtinCourses, external localPack stays untouched
    await user.click(screen.getByRole("button", { name: "设置" }));
    const settingsDialog = screen.getByRole("dialog", { name: "设置" });
    await user.click(within(settingsDialog).getByRole("tab", { name: "编辑器与桌面" }));
    await user.click(within(settingsDialog).getByRole("button", { name: "English" }));
    await user.keyboard("{Escape}");

    expect(
      await within(recentList).findByText("TypeScript Data Pipeline Lab")
    ).toBeInTheDocument();
    expect(
      within(recentList).getByText("External Fork Pack Title")
    ).toBeInTheDocument();
    expect(within(recentList).queryByText("TypeScript 数据流水线实战")).toBeNull();
  });

  const bilingualDraftPath = "/author/bilingual-pack";

  function buildBilingualDraftCourse(locale: Locale, trusted: boolean): LoadedCourse {
    const base = createBuiltinGoCourseFixture(locale);
    const isEn = locale === "en-US";
    return {
      ...base,
      courseId: "bilingual-draft",
      title: isEn ? "Bilingual Draft Course" : "双语草稿课程",
      description: isEn ? "English draft description." : "中文草稿描述。",
      language: "JS/TS",
      source: { kind: "localPack", path: bilingualDraftPath },
      isBuiltin: false,
      trusted,
      chapters: [
        {
          ...base.chapters[2],
          chapterId: "ex-1",
          title: isEn ? "Exercise 1: Draft Task" : "练习 1：草稿任务",
        },
      ],
      totalExercises: 1,
    };
  }

  class BilingualDraftClient extends FakeCoreClient {
    private inTrial = false;
    private currentLocale: Locale = "zh-CN";

    override async dispatch(command: AppCommand): Promise<AppResponse> {
      switch (command.type) {
        case "openCourseDraft":
          this.writeDiskFile(bilingualDraftPath, "README.md", "# 双语草稿课程\n\n## 练习 1：草稿任务 {#ex-1}\n");
          this.writeDiskFile(bilingualDraftPath, "README.en-US.md", "# Bilingual Draft Course\n\n## Exercise 1: Draft Task {#ex-1}\n");
          return {
            type: "courseDraft",
            payload: {
              id: 88,
              root: bilingualDraftPath,
              files: ["README.md", "README.en-US.md", "codelab.json"],
              preview: {
                course: buildBilingualDraftCourse(this.currentLocale, false),
                diagnostics: [],
              },
              requiresRegistryTrust: false,
            },
          };
        case "readCourseDraftFile":
          return {
            type: "workspaceFile",
            payload: this.readDiskFile(bilingualDraftPath, command.payload.path)!,
          };
        case "previewCourseDraft":
          return {
            type: "draftPreview",
            payload: {
              course: buildBilingualDraftCourse(this.currentLocale, false),
              diagnostics: [],
            },
          };
        case "startTrialWorkspace":
          this.inTrial = true;
          return {
            type: "trialWorkspaceOpened",
            payload: {
              workspace: { id: 91, root: "/trial/bilingual-isolated", recoveryNotices: [] },
              course: buildBilingualDraftCourse(this.currentLocale, true),
            },
          };
        case "closeActiveCourse":
          this.inTrial = false;
          return super.dispatch(command);
        case "updateSettings": {
          const prevLocale = this.currentLocale;
          const response = await super.dispatch(command);
          if (response.type === "settings") {
            this.currentLocale = response.payload.locale;
          }
          if (this.inTrial && this.currentLocale !== prevLocale) {
            this.emitEvent({
              type: "courseLoaded",
              payload: buildBilingualDraftCourse(this.currentLocale, true),
            });
          }
          return response;
        }
        default:
          return super.dispatch(command);
      }
    }
  }

  it("keeps TopBar course title synced on live locale switch in DraftWorkbench", async () => {
    const client = new BilingualDraftClient({
      settings: { locale: "zh-CN" },
      pickedPaths: { coursePackDir: bilingualDraftPath },
    });
    const user = userEvent.setup();
    render(<App client={client} />);

    await user.click(await screen.findByRole("button", { name: "导入课程" }));
    await user.click(screen.getByRole("button", { name: "创作课程包" }));
    await user.click(screen.getByRole("button", { name: "打开已有草稿" }));
    await user.click(screen.getByRole("button", { name: "浏览目录" }));
    await user.click(screen.getByRole("button", { name: "打开草稿" }));

    expect(
      await screen.findByRole("heading", { level: 2, name: "练习 1：草稿任务" })
    ).toBeInTheDocument();
    expect(screen.getByTestId("workshop-course-switcher")).toHaveTextContent(
      "双语草稿课程"
    );

    await user.click(screen.getByRole("button", { name: "设置" }));
    const settingsDialog = screen.getByRole("dialog", { name: "设置" });
    await user.click(within(settingsDialog).getByRole("tab", { name: "编辑器与桌面" }));
    await user.click(within(settingsDialog).getByRole("button", { name: "English" }));

    expect(
      await screen.findByRole("heading", { level: 2, name: "Exercise 1: Draft Task" })
    ).toBeInTheDocument();
    expect(
      screen.getByTestId("workshop-course-switcher")
    ).toHaveTextContent("Bilingual Draft Course");
    expect(
      screen.getByTestId("workshop-course-switcher").textContent
    ).not.toMatch(/[\u4e00-\u9fff]/);

    // Switching back to zh-CN inside DraftWorkbench restores the Chinese title in Left Rail too
    await user.click(within(settingsDialog).getByRole("button", { name: "简体中文" }));
    await user.keyboard("{Escape}");
    expect(
      await screen.findByRole("heading", { level: 2, name: "练习 1：草稿任务" })
    ).toBeInTheDocument();
    expect(
      screen.getByTestId("workshop-course-switcher")
    ).toHaveTextContent("双语草稿课程");
  });

  it("keeps Workshop course title synced on live locale switch after returning from Trial Workspace", async () => {
    const client = new BilingualDraftClient({
      settings: { locale: "zh-CN" },
      pickedPaths: { coursePackDir: bilingualDraftPath },
    });
    const user = userEvent.setup();
    render(<App client={client} />);

    await user.click(await screen.findByRole("button", { name: "导入课程" }));
    await user.click(screen.getByRole("button", { name: "创作课程包" }));
    await user.click(screen.getByRole("button", { name: "打开已有草稿" }));
    await user.click(screen.getByRole("button", { name: "浏览目录" }));
    await user.click(screen.getByRole("button", { name: "打开草稿" }));

    const trialBtn = await screen.findByRole("button", { name: "试跑" });
    await waitFor(() => expect(trialBtn).toBeEnabled());
    await user.click(trialBtn);
    expect(await screen.findByRole("button", { name: "返回草稿" })).toBeVisible();

    await user.click(screen.getByRole("button", { name: "设置" }));
    const settingsDialog = screen.getByRole("dialog", { name: "设置" });
    await user.click(within(settingsDialog).getByRole("tab", { name: "编辑器与桌面" }));
    await user.click(within(settingsDialog).getByRole("button", { name: "English" }));
    await user.keyboard("{Escape}");

    expect(
      await screen.findByTestId("workshop-course-switcher")
    ).toHaveTextContent("Bilingual Draft Course");

    await user.click(screen.getByRole("button", { name: "Return to draft" }));
    // Immediately upon returning to DraftWorkbench (even before debounced previewCourseDraft),
    // Left Rail course title must stay on the English title with zero stale zh-CN flash.
    expect(await screen.findByRole("textbox", { name: "Source editor" })).toBeVisible();
    expect(
      screen.getByTestId("workshop-course-switcher")
    ).toHaveTextContent("Bilingual Draft Course");
    expect(
      screen.getByTestId("workshop-course-switcher").textContent
    ).not.toMatch(/[\u4e00-\u9fff]/);
    expect(
      await screen.findByRole("heading", { level: 2, name: "Exercise 1: Draft Task" })
    ).toBeInTheDocument();
    expect(
      screen.getByTestId("workshop-course-switcher")
    ).toHaveTextContent("Bilingual Draft Course");
  });
});
