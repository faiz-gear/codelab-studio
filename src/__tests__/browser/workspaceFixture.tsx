import "../../styles/loadStyles";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "../../App";
import {
  DEFAULT_SETTINGS,
  type AppCommand,
  type AppResponse,
  type CheckResult,
  type LanguageFeatureResult,
  type LearningActivitySummary,
  type LearningProgress,
  type Locale,
} from "../../core/contracts";
import {
  BUILTIN_TS_EX1_SOLUTION,
  BUILTIN_TS_EX1_STARTER,
  BUILTIN_TS_EX8_DEDUP_SOLUTION,
  BUILTIN_TS_EX8_DEDUP_STARTER,
  BUILTIN_TS_EX8_NORMALIZE_SOLUTION,
  BUILTIN_TS_EX8_NORMALIZE_STARTER,
  BUILTIN_TS_EX8_PIPELINE_SOLUTION,
  BUILTIN_TS_EX8_PIPELINE_STARTER,
  createBuiltinGoCourseFixture,
  FakeCoreClient,
} from "../fakeCoreClient";

declare global {
  interface Window {
    workspaceSmoke: {
      replaceMainFile(text: string): void;
      readMainFile(): string | null;
      readTsFilterFile(): string | null;
      writeTerminalOutput(text: string): void;
      terminalInput(): string;
      setCheckProgress(progress: LearningProgress): void;
      setActivity(activity: LearningActivitySummary): void;
      setLocale(locale: Locale): Promise<void>;
    };
  }
}

const root = "/work/monaco";
const browserDraftRoot = "/author/browser-pack";

function buildBrowserDraftCourse(chapterTitle: string, trusted = false) {
  const base = createBuiltinGoCourseFixture("en-US");
  return {
    ...base,
    courseId: "browser-draft-pack",
    title: "Browser Draft Course",
    source: { kind: "localPack" as const, path: browserDraftRoot },
    isBuiltin: false,
    trusted,
    chapters: base.chapters.slice(2).map((chapter) => ({ ...chapter, title: chapterTitle })),
    totalExercises: 1,
  };
}

function evaluateTsExercise1(source: string): CheckResult {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
  const hasFilter = /\.filter\s*\(/.test(code);
  const hasMap = /\.map\s*\(/.test(code);
  const hasInclusiveAdult = />=\s*18/.test(code) || /18\s*<=/.test(code);
  const hasStrictAdult = /[^=!<>]>\s*18/.test(code) || /18\s*<(?!=)/.test(code);

  const passesUnderage = hasFilter && hasMap && (hasInclusiveAdult || hasStrictAdult);
  const passesBoundary18 = hasFilter && hasMap && hasInclusiveAdult;
  const passesImmutable = passesUnderage;

  const diffs: CheckResult["diffs"] = [];
  if (!passesUnderage) {
    diffs.push(
      { label: "filters underage users and returns names only", expected: "pass", actual: "missingOrFailed" },
      {
        label: "filter > filters underage users and returns names only",
        expected: "[\n  '小林',\n  '美玲'\n]",
        actual: "[\n  '小林',\n  '阿杰',\n  '美玲'\n]",
      }
    );
  }
  if (!passesBoundary18) {
    diffs.push(
      { label: "treats age 18 as an adult", expected: "pass", actual: "missingOrFailed" },
      {
        label: "filter > treats age 18 as an adult",
        expected: "[\n  '阿明'\n]",
        actual: hasStrictAdult ? "[]" : "[\n  '阿明',\n  '小雨'\n]",
      }
    );
  }
  if (!passesImmutable) {
    diffs.push(
      { label: "returns empty array without mutating input", expected: "pass", actual: "missingOrFailed" },
      {
        label: "filter > returns empty array without mutating input",
        expected: "[\n  'Alice'\n]",
        actual: "[\n  'Alice',\n  'Bob'\n]",
      }
    );
  }

  const passed = passesUnderage && passesBoundary18 && passesImmutable;
  return {
    checkId: "v1",
    status: passed ? "passed" : "failed",
    durationMs: 24,
    diffs,
    rawOutput: passed
      ? "3 pass\n0 fail\nRan 3 tests across 1 file."
      : "AssertionError: Expected values to be strictly deep-equal",
    testCases: [
      {
        name: "filter > filters underage users and returns names only",
        status: passesUnderage ? "passed" : "failed",
        durationMs: 4,
        output: passesUnderage ? "" : "Expected ['小林', '美玲']",
      },
      {
        name: "filter > treats age 18 as an adult",
        status: passesBoundary18 ? "passed" : "failed",
        durationMs: 3,
        output: passesBoundary18 ? "" : "Expected ['阿明']",
      },
      {
        name: "filter > returns empty array without mutating input",
        status: passesImmutable ? "passed" : "failed",
        durationMs: 2,
        output: passesImmutable ? "" : "Expected ['Alice']",
      },
    ],
    error: null,
  };
}

class BrowserCoreClient extends FakeCoreClient {
  private activeCourseId: string | null = null;

  override async dispatch(command: AppCommand): Promise<AppResponse> {
    if (command.type === "createCourseDraft" || command.type === "openCourseDraft") {
      this.commandLog.push(command);
      if (!this.readDiskFile(browserDraftRoot, "README.md")) {
        this.writeDiskFile(browserDraftRoot, "README.md", "# Browser Draft Exercise\n");
      }
      if (!this.readDiskFile(browserDraftRoot, "codelab.json")) {
        this.writeDiskFile(browserDraftRoot, "codelab.json", "{\"schemaVersion\":1,\"language\":\"Go\"}\n");
      }
      if (!this.readDiskFile(browserDraftRoot, ".codelab-checks.json")) {
        this.writeDiskFile(browserDraftRoot, ".codelab-checks.json", "{\"schemaVersion\":1,\"chapters\":[]}\n");
      }
      const manifestFile = this.readDiskFile(browserDraftRoot, "codelab.json");
      const broken = manifestFile?.kind === "text" && manifestFile.text.includes("broken");
      return {
        type: "courseDraft",
        payload: {
          id: 91,
          root: browserDraftRoot,
          files: ["README.md", "codelab.json", ".codelab-checks.json"],
          preview: broken
            ? {
                course: null,
                diagnostics: [{
                  path: "codelab.json",
                  error: {
                    code: "COURSE_MANIFEST_INVALID",
                    details: { field: "language", line: "2", column: "10", reasonCode: "UNSUPPORTED_LANGUAGE" },
                  },
                }],
              }
            : { course: buildBrowserDraftCourse("Browser Draft Exercise"), diagnostics: [] },
          requiresRegistryTrust: false,
        },
      };
    }
    if (command.type === "readCourseDraftFile") {
      return { type: "workspaceFile", payload: this.readDiskFile(browserDraftRoot, command.payload.path)! };
    }
    if (command.type === "previewCourseDraft") {
      const manifestEdit = command.payload.edits.find((edit) => edit.path === "codelab.json")?.text;
      const manifestDisk = this.readDiskFile(browserDraftRoot, "codelab.json");
      const manifest = manifestEdit ?? (manifestDisk?.kind === "text" ? manifestDisk.text : "");
      if (manifest.includes("broken")) {
        return {
          type: "draftPreview",
          payload: {
            course: null,
            diagnostics: [{
              path: "codelab.json",
              error: {
                code: "COURSE_MANIFEST_INVALID",
                details: { field: "language", line: "2", column: "10", reasonCode: "UNSUPPORTED_LANGUAGE" },
              },
            }],
          },
        };
      }
      const manual = command.payload.edits.find((edit) => edit.path === "README.md")?.text;
      const title = manual?.trim() ? manual.trim().replace(/^#+\s*/, "") : "Browser Draft Exercise";
      return {
        type: "draftPreview",
        payload: {
          course: buildBrowserDraftCourse(title),
          diagnostics: [],
        },
      };
    }
    if (command.type === "writeCourseDraftFile") {
      this.commandLog.push(command);
      return {
        type: "workspaceFile",
        payload: this.writeDiskFile(browserDraftRoot, command.payload.path, command.payload.text),
      };
    }
    if (command.type === "startTrialWorkspace") {
      this.commandLog.push(command);
      this.writeDiskFile("/trial/browser-isolated", "main.go", "package main\n");
      return {
        type: "trialWorkspaceOpened",
        payload: {
          workspace: { id: 92, root: "/trial/browser-isolated", recoveryNotices: [] },
          course: buildBrowserDraftCourse("Browser Draft Exercise", true),
        },
      };
    }

    const response = await super.dispatch(command);
    if (command.type === "openCourse" && response.type === "loadedCourse") {
      this.activeCourseId = response.payload.courseId;
    } else if (command.type === "closeActiveCourse") {
      this.activeCourseId = null;
    }

    if (
      command.type === "runChecks" &&
      response.type === "verificationStarted" &&
      this.activeCourseId === "ts-data-pipeline" &&
      command.payload.chapterId === "ex-1"
    ) {
      const file = this.readDiskFile(root, "src/filter.ts");
      const source = file?.kind === "text" ? file.text : "";
      const result = evaluateTsExercise1(source);
      const passed = result.status === "passed";
      const prevChapter = response.payload.progress.chapters["ex-1"];
      const completed = passed || prevChapter?.completionState === "completed";
      const progress: LearningProgress = {
        ...response.payload.progress,
        completedExercises: completed ? 1 : 0,
        runningChapterId: null,
        chapters: {
          ...response.payload.progress.chapters,
          "ex-1": {
            completionState: completed ? "completed" : "in_progress",
            selfChecks: prevChapter?.selfChecks ?? {},
            lastCheckResults: [result],
          },
        },
      };
      this.emitEvent({ type: "progressUpdated", payload: progress });
      if (completed) {
        this.emitEvent({
          type: "recentsUpdated",
          payload: [
            {
              workspacePath: root,
              courseId: "ts-data-pipeline",
              courseTitle: "TypeScript Data Pipeline Lab",
              language: "JS/TS",
              courseSource: { kind: "builtin", courseId: "ts-data-pipeline" },
              completedExercises: 1,
              totalExercises: 8,
              lastOpenedAt: new Date().toISOString(),
            },
          ],
        });
      }
    }

    if (!new URLSearchParams(location.search).has("language-server")) return response;
    if (command.type === "syncLanguageDocument" && command.payload.document) {
      const { workspaceId, version, document } = command.payload;
      const target = { workspaceId, version, path: document.path };
      const language = document.path.endsWith(".ts") ? "JS/TS" : "Go";
      this.emitEvent({ type: "languageStatusChanged", payload: { ...target, language, status: "ready" } });
      this.emitEvent({ type: "languageDiagnostics", payload: { ...target, diagnostics: [{
        message: "Fixture diagnostic", severity: 2,
        range: { start: { line: 0, character: 0 }, end: { line: 0, character: 7 } },
      }] } });
    } else if (command.type === "requestLanguageFeature") {
      const payload: LanguageFeatureResult = command.payload.feature === "completion"
        ? { kind: "completion", value: { items: [{ label: "mainFixture", kind: 3 }] } }
        : { kind: "hover", value: { contents: [{ kind: "markdown", value: "**Fixture documentation**" }] } };
      return { type: "languageFeature", payload };
    }
    return response;
  }
}

const client = new BrowserCoreClient({
  settings: { ...DEFAULT_SETTINGS, locale: "en-US" },
  pickedPaths: { workspaceDir: root, coursePackDir: browserDraftRoot },
  chapterSolutions: {
    "ex-0": { "main.go": "package main\n// reference implementation\n" },
    "ex-1": { "src/filter.ts": BUILTIN_TS_EX1_SOLUTION },
    "ex-8": {
      "src/pipeline.ts": BUILTIN_TS_EX8_PIPELINE_SOLUTION,
      "src/normalize.ts": BUILTIN_TS_EX8_NORMALIZE_SOLUTION,
      "src/dedup.ts": BUILTIN_TS_EX8_DEDUP_SOLUTION,
    },
  },
});
client.writeDiskFile(root, "main.go", "package main\n");
client.writeDiskFile(root, "other.go", "package second\n");
client.writeDiskFile(root, "src/filter.ts", BUILTIN_TS_EX1_STARTER);
client.writeDiskFile(root, "src/normalize.ts", BUILTIN_TS_EX8_NORMALIZE_STARTER);
client.writeDiskFile(root, "src/dedup.ts", BUILTIN_TS_EX8_DEDUP_STARTER);
client.writeDiskFile(root, "src/pipeline.ts", BUILTIN_TS_EX8_PIPELINE_STARTER);

window.workspaceSmoke = {
  setCheckProgress(progress) { client.emitEvent({type:"progressUpdated",payload:progress}); },
  setActivity(activity) { client.emitEvent({type:"activityUpdated",payload:activity}); },
  writeTerminalOutput(text) { client.writeTerminalOutput(text); },
  terminalInput() {
    return client.commandLog.flatMap((command) => command.type === "writeTerminal" ? [command.payload.text] : []).join("");
  },
  replaceMainFile(text) {
    client.writeDiskFile(root, "main.go", text);
  },
  readMainFile() {
    const file = client.readDiskFile(root, "main.go");
    return file?.kind === "text" ? file.text : null;
  },
  readTsFilterFile() {
    const file = client.readDiskFile(root, "src/filter.ts");
    return file?.kind === "text" ? file.text : null;
  },
  async setLocale(locale: Locale) {
    await client.dispatch({ type: "updateSettings", payload: { locale } });
  },
};

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App client={client} />
  </StrictMode>
);
