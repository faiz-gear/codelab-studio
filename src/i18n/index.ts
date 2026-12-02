import {
  ACP_AGENT_PRESETS,
  type AcpAgentPreset,
  type Chapter,
  type CheckDiff,
  type ContextChip,
  type DomainError,
  type Locale,
  type StoreDetailKey,
} from "../core/contracts";
import { enUS } from "./en-US";
import { COURSE_PLACEHOLDER_META, zhCN, type Messages } from "./zh-CN";

const DICTIONARIES: Record<Locale, Messages> = {
  "zh-CN": zhCN,
  "en-US": enUS,
};

const LITERAL_VALUE_DIFF_LABELS = new Set([
  "response",
  "status",
  "bodyContains",
  "bodyEquals",
  "exitCode",
  "forbidOutput",
  "outputLimit",
]);

function lookupOwn<T>(record: Record<string, T>, key: string): T | undefined {
  return Object.hasOwn(record, key) ? record[key] : undefined;
}

export function getMessages(locale: Locale): Messages {
  return Object.hasOwn(DICTIONARIES, locale) ? DICTIONARIES[locale] : zhCN;
}

export function interpolate(
  template: string,
  params?: Record<string, string | number>
): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (full, key: string) =>
    Object.hasOwn(params, key) ? String(params[key]) : full
  );
}

export function formatDomainError(
  error: { code: string; details?: Record<string, string> },
  locale: Locale
): string {
  const messages = getMessages(locale);
  const template = Object.hasOwn(messages.errors, error.code)
    ? messages.errors[error.code as DomainError["code"]]
    : messages.errors.UNEXPECTED_ERROR;
  const rawDetails = error.details ?? {};
  const localizedDetails: Record<string, string> = { ...rawDetails };
  if (rawDetails.store && Object.hasOwn(messages.stores, rawDetails.store)) {
    localizedDetails.store =
      messages.stores[rawDetails.store as StoreDetailKey];
  }
  const rendered = interpolate(template, localizedDetails);
  if (/\{\w+\}/.test(rendered)) {
    return messages.errors.UNEXPECTED_ERROR;
  }
  return rendered;
}

export function formatChapterTitle(
  chapter: Pick<Chapter, "title" | "hasFallbackTitle">,
  messages: Messages
): string {
  if (chapter.hasFallbackTitle) {
    return messages.workbench.defaultChapterTitle;
  }
  return chapter.title;
}

export function resolveAcpPresetShortLabel(
  preset: AcpAgentPreset,
  messages: Messages
): string {
  if (preset === "custom") {
    return messages.tutor.customPresetLabel;
  }
  return (
    ACP_AGENT_PRESETS.find((item) => item.id === preset)?.label ??
    messages.tutor.presets[preset]
  );
}

export function formatCheckDiff(
  diff: CheckDiff,
  messages: Messages
): CheckDiff {
  const { diffLabels, diffValues } = messages.verification;
  const label = lookupOwn(diffLabels, diff.label) ?? diff.label;
  const preserveLiteralValues = LITERAL_VALUE_DIFF_LABELS.has(diff.label);
  const expected = preserveLiteralValues
    ? diff.expected
    : (lookupOwn(diffValues, diff.expected) ?? diff.expected);
  const actual =
    diff.actual === "missingOrFailed" || diff.actual === "ambiguousTestName"
      ? (lookupOwn(diffValues, diff.actual) ?? diff.actual)
      : preserveLiteralValues
        ? diff.actual
        : (lookupOwn(diffValues, diff.actual) ?? diff.actual);
  return { label, expected, actual };
}

export function formatContextChipPreview(
  chip: ContextChip,
  messages: Messages
): string {
  const data = chip.previewData;
  if (!data) {
    return chip.preview;
  }
  const p = messages.tutor.context.preview;
  const wb = messages.workbench;
  const tv = messages.verification;

  switch (data.dimension) {
    case "chapter": {
      if (data.dropped) return "";
      const title = data.hasFallbackTitle ? wb.defaultChapterTitle : data.title;
      const heading = interpolate(p.chapterHeading, {
        chapterId: data.chapterId,
        title,
      });
      const kind =
        data.kind === "guide" ? wb.chapterKindGuide : wb.chapterKindExercise;
      const parts: string[] = [interpolate(p.chapterKindLabel, { kind })];
      if (data.entryFile) {
        parts.push(interpolate(p.entryFileLabel, { path: data.entryFile }));
      }
      if (data.body.trim()) {
        parts.push(data.body.trim());
      }
      if (data.checks && data.checks.length > 0) {
        const list = data.checks.map((item) => `- ${item}`).join("\n");
        parts.push(`${p.checksHeading}\n${list}`);
      }
      let out = `${heading}\n${parts.join("\n\n")}`;
      if (chip.truncated) {
        out += `\n${p.truncatedNotice}`;
      }
      return out;
    }
    case "activeFile": {
      if (data.dropped || !data.lines) return "";
      const heading = data.lineRange
        ? interpolate(p.activeFileHeading, {
            path: data.path,
            range: data.lineRange,
          })
        : interpolate(p.activeFileHeadingNoRange, { path: data.path });
      let out = `${heading}\n${data.lines}`;
      if (chip.truncated) {
        out += `\n${p.truncatedNotice}`;
      }
      return out;
    }
    case "terminalErrors": {
      if (!data.lines) return "";
      const heading = interpolate(p.terminalErrorsHeading, {
        count: data.lineCount,
      });
      return chip.truncated
        ? `${heading}\n${p.earlierOmittedNotice}\n${data.lines}`
        : `${heading}\n${data.lines}`;
    }
    case "verification": {
      if (data.dropped) return "";
      const lines: string[] = [];
      for (const item of data.items) {
        if (item.status && item.durationMs !== undefined && item.durationMs !== null) {
          lines.push(
            `- [${tv.status[item.status]}] ${item.title} (${item.durationMs} ms)`
          );
        } else {
          lines.push(`- [${p.checkPending}] ${item.title}`);
        }
        for (const diff of item.diffs ?? []) {
          const localized = formatCheckDiff(diff, messages);
          lines.push(
            `  - ${interpolate(p.checkDiffLine, {
              label: localized.label,
              expected: localized.expected,
              actual: localized.actual,
            })}`
          );
        }
        for (const failedTest of item.failedTests ?? []) {
          lines.push(`  - ${interpolate(p.failedTestLine, { name: failedTest.name })}`);
          for (const outLine of failedTest.lines ?? []) {
            lines.push(`    ${outLine}`);
          }
        }
      }
      for (const raw of data.rawOutputs ?? []) {
        lines.push(interpolate(p.rawOutputHeading, { title: raw.title }));
        lines.push(...raw.lines);
      }
      if (lines.length === 0) return "";
      const heading = interpolate(p.verificationHeading, {
        chapterId: data.chapterId,
        state: p.completionStates[data.completionState],
      });
      let out = `${heading}\n${lines.join("\n")}`;
      if (chip.truncated) {
        out += `\n${p.truncatedNotice}`;
      }
      return out;
    }
  }
}

export function formatRelativeTime(
  isoTimestamp: string,
  locale: Locale,
  nowMs: number = Date.now()
): string {
  const parsed = Date.parse(isoTimestamp);
  const t = getMessages(locale).relativeTime;
  if (Number.isNaN(parsed)) {
    return t.justNow;
  }
  const diffMinutes = Math.max(0, Math.floor((nowMs - parsed) / 60_000));
  if (diffMinutes < 1) return t.justNow;
  if (diffMinutes < 60) return interpolate(t.minutesAgo, { n: diffMinutes });
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return interpolate(t.hoursAgo, { n: diffHours });
  const diffDays = Math.floor(diffHours / 24);
  return interpolate(t.daysAgo, { n: diffDays });
}

export { COURSE_PLACEHOLDER_META };
export type { Messages };
