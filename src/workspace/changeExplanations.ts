import type {
  ChangeExplanation,
  ExerciseGuidance,
  WorkspaceComparison,
} from "../core/contracts";
import { editorText, type EditorTab } from "./editorSession";
import {
  mapReferenceRangeToWorkspace,
  resolveEditableTargetLine,
  splitLogicalLines,
} from "./referenceRange";

export interface ResolvedChangeExplanation {
  explanation: ChangeExplanation;
  startLine: number;
  endLine: number;
  anchorLine: number;
  fileMissing: boolean;
}

export interface ChangeExplanationFileGroup {
  path: string;
  entries: ResolvedChangeExplanation[];
}

export interface ChangeExplanationNavRequest {
  seq: number;
  path: string;
  entryId: string;
  startLine: number;
  endLine: number;
  anchorLine: number;
  mode: "reveal" | "focusEditor" | "focusInline";
  coveredByGuided: boolean;
}

export function isCoveredByGuidedTarget(
  explanation: ChangeExplanation,
  guidance: ExerciseGuidance | null | undefined
): boolean {
  if (!guidance) return false;
  return (
    explanation.target.file === guidance.target.file &&
    explanation.target.startLine === guidance.target.startLine &&
    explanation.target.endLine === guidance.target.endLine
  );
}

export function resolveActiveChangeExplanations({
  explanations,
  comparisons,
  tabs,
  rememberedDiskText,
}: {
  explanations: readonly ChangeExplanation[];
  comparisons: readonly WorkspaceComparison[];
  tabs: readonly EditorTab[];
  rememberedDiskText?: ReadonlyMap<string, string>;
}): ResolvedChangeExplanation[] {
  if (explanations.length === 0 || comparisons.length === 0) {
    return [];
  }

  const comparisonByPath = new Map<string, WorkspaceComparison>();
  for (const comparison of comparisons) {
    comparisonByPath.set(comparison.current.path, comparison);
  }

  const tabByPath = new Map<string, EditorTab>();
  for (const tab of tabs) {
    tabByPath.set(tab.file.path, tab);
  }

  const resolved: ResolvedChangeExplanation[] = [];

  for (const explanation of explanations) {
    const filePath = explanation.target.file;
    const comparison = comparisonByPath.get(filePath);
    if (!comparison) continue;

    const tab = tabByPath.get(filePath);
    if (tab) {
      const liveText = editorText(tab);
      if (liveText === null) continue;

      const matchesLoadedDisk =
        tab.draft === null &&
        tab.file.kind === "text" &&
        comparison.current.kind === "text" &&
        tab.file.text === comparison.current.text &&
        comparison.rangeAssociations !== undefined;

      if (matchesLoadedDisk) {
        const assoc = comparison.rangeAssociations?.find(
          (item) => item.id === explanation.id
        );
        if (!assoc || !assoc.overlapsDiff) continue;
        resolved.push({
          explanation,
          startLine: assoc.workspaceStartLine,
          endLine: assoc.workspaceEndLine,
          anchorLine: resolveEditableTargetLine(
            liveText,
            assoc.workspaceStartLine,
            assoc.workspaceEndLine
          ),
          fileMissing: false,
        });
        continue;
      }

      const mapped = mapReferenceRangeToWorkspace(
        liveText,
        comparison.proposed,
        explanation.target
      );
      if (!mapped.overlapsDiff) continue;
      resolved.push({
        explanation,
        startLine: mapped.startLine,
        endLine: mapped.endLine,
        anchorLine: mapped.anchorLine,
        fileMissing: false,
      });
      continue;
    }

    const remembered = rememberedDiskText?.get(filePath);
    if (
      remembered !== undefined &&
      (comparison.current.kind !== "text" || remembered !== comparison.current.text)
    ) {
      const mapped = mapReferenceRangeToWorkspace(
        remembered,
        comparison.proposed,
        explanation.target
      );
      if (!mapped.overlapsDiff) continue;
      resolved.push({
        explanation,
        startLine: mapped.startLine,
        endLine: mapped.endLine,
        anchorLine: mapped.anchorLine,
        fileMissing: false,
      });
      continue;
    }

    if (comparison.rangeAssociations !== undefined) {
      if (
        comparison.current.kind === "binary" ||
        comparison.current.kind === "tooLarge"
      ) {
        continue;
      }
      const assoc = comparison.rangeAssociations.find(
        (item) => item.id === explanation.id
      );
      if (!assoc || !assoc.overlapsDiff) continue;
      const anchorLine =
        comparison.current.kind === "text"
          ? resolveEditableTargetLine(
              comparison.current.text,
              assoc.workspaceStartLine,
              assoc.workspaceEndLine
            )
          : assoc.workspaceStartLine;
      resolved.push({
        explanation,
        startLine: assoc.workspaceStartLine,
        endLine: assoc.workspaceEndLine,
        anchorLine,
        fileMissing: comparison.current.kind === "missing",
      });
      continue;
    }

    if (comparison.current.kind === "text") {
      const mapped = mapReferenceRangeToWorkspace(
        comparison.current.text,
        comparison.proposed,
        explanation.target
      );
      if (!mapped.overlapsDiff) continue;
      resolved.push({
        explanation,
        startLine: mapped.startLine,
        endLine: mapped.endLine,
        anchorLine: mapped.anchorLine,
        fileMissing: false,
      });
      continue;
    }

    if (comparison.current.kind === "missing") {
      const refLines = splitLogicalLines(comparison.proposed);
      if (
        refLines.length > 0 &&
        explanation.target.startLine >= 1 &&
        explanation.target.endLine >= explanation.target.startLine &&
        explanation.target.endLine <= refLines.length
      ) {
        resolved.push({
          explanation,
          startLine: explanation.target.startLine,
          endLine: explanation.target.endLine,
          anchorLine: explanation.target.startLine,
          fileMissing: true,
        });
      }
    }
  }

  return resolved;
}

export function groupChangeExplanationsByFile(
  entries: readonly ResolvedChangeExplanation[]
): ChangeExplanationFileGroup[] {
  const byFile = new Map<
    string,
    { entry: ResolvedChangeExplanation; order: number }[]
  >();

  entries.forEach((entry, order) => {
    const file = entry.explanation.target.file;
    const list = byFile.get(file);
    if (list) {
      list.push({ entry, order });
    } else {
      byFile.set(file, [{ entry, order }]);
    }
  });

  const groups: ChangeExplanationFileGroup[] = [];
  for (const [path, items] of byFile) {
    items.sort((a, b) => {
      if (a.entry.startLine !== b.entry.startLine) {
        return a.entry.startLine - b.entry.startLine;
      }
      if (
        a.entry.explanation.target.startLine !==
        b.entry.explanation.target.startLine
      ) {
        return (
          a.entry.explanation.target.startLine -
          b.entry.explanation.target.startLine
        );
      }
      return a.order - b.order;
    });
    groups.push({ path, entries: items.map((item) => item.entry) });
  }
  return groups;
}
