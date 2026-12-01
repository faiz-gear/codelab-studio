import type { CheckResult, ReferenceCodeRange } from "../core/contracts";

export interface MappedWorkspaceRange {
  startLine: number;
  endLine: number;
  anchorLine: number;
  overlapsDiff: boolean;
}

interface ChangedHunk {
  wsStart: number;
  wsEnd: number;
  refStart: number;
  refEnd: number;
}

const MAX_LCS_CELLS = 4_000_000;

export function splitLogicalLines(text: string): string[] {
  if (text.length === 0) return [];
  return text.replace(/\r?\n$/, "").split(/\r?\n/);
}

function clampLine(line: number, maxLine: number): number {
  return Math.max(1, Math.min(line, Math.max(1, maxLine)));
}

export function resolveEditableTargetLine(
  workspaceText: string,
  startLine: number,
  endLine: number
): number {
  const lines = splitLogicalLines(workspaceText);
  if (lines.length === 0) return 1;
  const start = clampLine(startLine, lines.length);
  const end = clampLine(Math.max(start, endLine), lines.length);
  for (let line = start; line <= end; line++) {
    const trimmed = lines[line - 1]?.trim() ?? "";
    if (
      trimmed.length > 0 &&
      !trimmed.startsWith("//") &&
      !trimmed.startsWith("#") &&
      !trimmed.startsWith("/*") &&
      !trimmed.startsWith("*")
    ) {
      return line;
    }
  }
  return start;
}

export function mapReferenceRangeToWorkspace(
  workspaceText: string,
  referenceText: string | null,
  target: ReferenceCodeRange
): MappedWorkspaceRange {
  const wsLines = splitLogicalLines(workspaceText);
  const wsLen = wsLines.length;
  if (wsLen === 0) {
    return { startLine: 1, endLine: 1, anchorLine: 1, overlapsDiff: true };
  }

  const fallback = (): MappedWorkspaceRange => {
    const startLine = clampLine(target.startLine, wsLen);
    const endLine = clampLine(Math.max(startLine, target.endLine), wsLen);
    return {
      startLine,
      endLine,
      anchorLine: resolveEditableTargetLine(workspaceText, startLine, endLine),
      overlapsDiff: false,
    };
  };

  if (referenceText === null) return fallback();
  const refLines = splitLogicalLines(referenceText);
  const refLen = refLines.length;
  if (
    refLen === 0 ||
    target.startLine < 1 ||
    target.endLine < target.startLine ||
    target.endLine > refLen
  ) {
    return fallback();
  }

  if (wsLen * refLen > MAX_LCS_CELLS) {
    const base = fallback();
    return { ...base, overlapsDiff: workspaceText !== referenceText };
  }

  const cols = refLen + 1;
  const dp = new Uint32Array((wsLen + 1) * cols);
  for (let r = wsLen - 1; r >= 0; r--) {
    for (let c = refLen - 1; c >= 0; c--) {
      dp[r * cols + c] =
        wsLines[r] === refLines[c]
          ? dp[(r + 1) * cols + (c + 1)] + 1
          : Math.max(dp[(r + 1) * cols + c], dp[r * cols + (c + 1)]);
    }
  }

  const refToWs = new Array<number | null>(refLen).fill(null);
  const hunks: ChangedHunk[] = [];
  let r = 0;
  let c = 0;
  while (r < wsLen || c < refLen) {
    if (r < wsLen && c < refLen && wsLines[r] === refLines[c]) {
      refToWs[c] = r + 1;
      r++;
      c++;
      continue;
    }
    const wsStart = r + 1;
    const refStart = c + 1;
    while (
      (r < wsLen || c < refLen) &&
      (r === wsLen || c === refLen || wsLines[r] !== refLines[c])
    ) {
      if (c === refLen || (r < wsLen && dp[(r + 1) * cols + c] >= dp[r * cols + (c + 1)])) {
        r++;
      } else {
        c++;
      }
    }
    hunks.push({ wsStart, wsEnd: r, refStart, refEnd: c });
  }

  const overlapping = hunks.filter((hunk) =>
    hunk.refStart <= hunk.refEnd
      ? hunk.refStart <= target.endLine && target.startLine <= hunk.refEnd
      : hunk.refStart > target.startLine && hunk.refStart <= target.endLine
  );

  let minWs = Number.POSITIVE_INFINITY;
  let maxWs = 0;
  for (let line = target.startLine; line <= target.endLine; line++) {
    const wsLine = refToWs[line - 1];
    if (wsLine !== null) {
      minWs = Math.min(minWs, wsLine);
      maxWs = Math.max(maxWs, wsLine);
    }
  }

  if (overlapping.length > 0) {
    for (const hunk of overlapping) {
      if (hunk.wsStart <= hunk.wsEnd) {
        const start = clampLine(hunk.wsStart, wsLen);
        const end = clampLine(hunk.wsEnd, wsLen);
        minWs = Math.min(minWs, start);
        maxWs = Math.max(maxWs, Math.max(start, end));
      }
    }
    if (minWs > maxWs) {
      for (const hunk of overlapping) {
        const start = clampLine(hunk.wsStart, wsLen);
        minWs = Math.min(minWs, start);
        maxWs = Math.max(maxWs, start);
      }
    }
    const startLine = minWs;
    const endLine = Math.max(startLine, maxWs);
    return {
      startLine,
      endLine,
      anchorLine: resolveEditableTargetLine(workspaceText, startLine, endLine),
      overlapsDiff: true,
    };
  }

  if (minWs <= maxWs) {
    return {
      startLine: minWs,
      endLine: maxWs,
      anchorLine: resolveEditableTargetLine(workspaceText, minWs, maxWs),
      overlapsDiff: false,
    };
  }

  return fallback();
}

export function formatLineRange(startLine: number, endLine: number): string {
  return startLine === endLine ? `L${startLine}` : `L${startLine}–L${endLine}`;
}

export function selectGuidedDiffs(result: CheckResult): CheckResult["diffs"] {
  const detailed = result.diffs.filter(
    (diff) => !(diff.expected === "pass" && diff.actual === "missingOrFailed")
  );
  if (detailed.length === 0) return result.diffs;

  const detailedLabels = detailed.map((diff) => diff.label);
  const extraMissing = result.diffs.filter(
    (diff) =>
      diff.expected === "pass" &&
      diff.actual === "missingOrFailed" &&
      !detailedLabels.some(
        (label) => label === diff.label || label.endsWith(` > ${diff.label}`) || label.endsWith(`/${diff.label}`)
      )
  );
  return [...detailed, ...extraMissing];
}
