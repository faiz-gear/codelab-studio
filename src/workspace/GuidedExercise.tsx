import { useId, useState, type ReactNode } from "react";
import {
  BookOpenIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  FileCodeIcon,
  MenuIcon,
  SparklesIcon,
} from "../components/Icons";
import type {
  Chapter,
  ChapterProgress,
  CheckResult,
  CourseCheckSpec,
  ExerciseGuidance,
  Locale,
} from "../core/contracts";
import { formatCheckDiff, formatDomainError, interpolate, type Messages } from "../i18n";
import { formatLineRange, selectGuidedDiffs } from "./referenceRange";

export type GuidedStage = "find" | "edit" | "verify" | "checking" | "retry" | "complete";

function ObjectiveMark({ done, number, messages }: { done: boolean; number: number; messages: Messages }) {
  return (
    <span className="guided-objective-mark" data-done={done}>
      <span aria-hidden="true">{done ? "✓" : number}</span>
      <span className="sr-only">{done ? messages.guided.stepDone : messages.guided.stepPending}</span>
    </span>
  );
}

export function GuidedExerciseHeader({
  guidance,
  exerciseOrdinal,
  totalExercises,
  targetStartLine,
  targetEndLine,
  located,
  edited,
  completed,
  stage,
  busy,
  toolsOpen,
  outlineOpen,
  prevChapter,
  nextChapter,
  messages,
  explainChangesControl,
  onToggleOutline,
  onSelectChapter,
  onFocusTarget,
  onVerify,
  onToggleTools,
}: {
  guidance: ExerciseGuidance;
  exerciseOrdinal: number | null;
  totalExercises: number;
  targetStartLine: number;
  targetEndLine: number;
  located: boolean;
  edited: boolean;
  completed: boolean;
  stage: GuidedStage;
  busy: boolean;
  toolsOpen: boolean;
  outlineOpen: boolean;
  prevChapter: Chapter | null;
  nextChapter: Chapter | null;
  messages: Messages;
  explainChangesControl?: ReactNode;
  onToggleOutline: () => void;
  onSelectChapter: (chapterId: string) => void;
  onFocusTarget: () => void;
  onVerify: () => void;
  onToggleTools: () => void;
}) {
  const t = messages.guided;
  const wb = messages.workbench;
  const rangeText = formatLineRange(targetStartLine, targetEndLine);

  return (
    <header className="guided-header" data-stage={stage} data-testid="guided-exercise-header">
      <div className="guided-header-main">
        <div className="guided-header-meta">
          <button
            type="button"
            className="btn btn--ghost btn--icon btn--xs"
            aria-label={wb.outlineToggle}
            aria-expanded={outlineOpen}
            title={wb.outlineToggle}
            onClick={onToggleOutline}
          >
            <MenuIcon size={14} />
          </button>
          {exerciseOrdinal !== null && (
            <span className="mono guided-counter" data-testid="guided-chapter-pos">
              {interpolate(wb.exerciseCounter, {
                current: exerciseOrdinal,
                total: totalExercises,
              })}
            </span>
          )}
          <button
            type="button"
            className="file-pill mono guided-target-pill"
            title={t.focusTarget}
            onClick={onFocusTarget}
          >
            <FileCodeIcon size={12} />
            <span>{guidance.target.file}</span>
            <span className="guided-target-range">{rangeText}</span>
          </button>
          <div className="guided-chapter-nav">
            <button
              type="button"
              className="btn btn--ghost btn--icon btn--xs"
              aria-label={wb.prevChapter}
              title={wb.prevChapter}
              disabled={!prevChapter}
              onClick={() => {
                if (prevChapter) onSelectChapter(prevChapter.chapterId);
              }}
            >
              <ChevronLeftIcon size={13} />
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--icon btn--xs"
              aria-label={wb.nextChapter}
              title={wb.nextChapter}
              disabled={!nextChapter}
              onClick={() => {
                if (nextChapter) onSelectChapter(nextChapter.chapterId);
              }}
            >
              <ChevronRightIcon size={13} />
            </button>
          </div>
        </div>
        <h1 className="guided-objective">{guidance.objective}</h1>
        <p className="guided-instruction">{guidance.instruction}</p>
      </div>

      <div className="guided-header-actions">
        <ol className="guided-objectives" aria-label={t.objectivesLabel} data-testid="guided-objective-strip">
          <li data-done={located} data-current={stage === "find"}>
            <button
              type="button"
              aria-current={stage === "find" ? "step" : undefined}
              onClick={onFocusTarget}
            >
              <ObjectiveMark done={located} number={1} messages={messages} />
              <span>{t.stepFind}</span>
            </button>
          </li>
          <li className="guided-objective-sep" aria-hidden="true">→</li>
          <li data-done={edited} data-current={stage === "edit"}>
            <button
              type="button"
              aria-current={stage === "edit" ? "step" : undefined}
              onClick={onFocusTarget}
            >
              <ObjectiveMark done={edited} number={2} messages={messages} />
              <span>{t.stepEdit}</span>
            </button>
          </li>
          <li className="guided-objective-sep" aria-hidden="true">→</li>
          <li data-done={completed} data-current={stage === "verify" || stage === "checking" || stage === "retry"}>
            <button
              type="button"
              disabled={busy}
              aria-current={stage === "verify" || stage === "checking" || stage === "retry" ? "step" : undefined}
              onClick={onVerify}
            >
              <ObjectiveMark done={completed} number={3} messages={messages} />
              <span>{t.stepVerify}</span>
            </button>
          </li>
        </ol>

        {explainChangesControl}

        <button
          type="button"
          className="btn btn--secondary btn--xs guided-tools-btn"
          aria-expanded={toolsOpen}
          data-testid="guided-tools-toggle"
          onClick={onToggleTools}
        >
          {toolsOpen ? t.hideTools : t.showTools}
        </button>
      </div>
    </header>
  );
}

export function GuidedFallbackNote({
  guidance,
  targetStartLine,
  targetEndLine,
  messages,
  onReturnFocus,
}: {
  guidance: ExerciseGuidance;
  targetStartLine: number;
  targetEndLine: number;
  messages: Messages;
  onReturnFocus: () => void;
}) {
  const [pinned, setPinned] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const popoverId = useId();
  const showing = pinned || hovered || focused;
  const t = messages.guided;

  function dismiss(returnFocus: boolean) {
    setPinned(false);
    setHovered(false);
    setFocused(false);
    if (returnFocus) onReturnFocus();
  }

  return (
    <div className="guided-fallback-bar">
      <span className="mono guided-fallback-range">
        {guidance.target.file} · {formatLineRange(targetStartLine, targetEndLine)}
      </span>
      <div
        className="guided-note-anchor"
        data-open={showing}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setFocused(true)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
            setFocused(false);
          }
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape" && showing) {
            event.preventDefault();
            event.stopPropagation();
            dismiss(true);
          }
        }}
      >
        <button
          type="button"
          className="guided-note-marker"
          data-testid="guided-note-marker"
          aria-label={interpolate(t.authorNoteAria, { objective: guidance.objective })}
          aria-expanded={showing}
          aria-pressed={pinned}
          aria-controls={showing ? popoverId : undefined}
          aria-describedby={showing ? popoverId : undefined}
          onClick={() => {
            if (pinned) dismiss(false);
            else setPinned(true);
          }}
        >
          <BookOpenIcon size={12} />
          <span>{t.authorNote}</span>
        </button>
        {showing && (
          <div
            id={popoverId}
            className="guided-note-popover"
            data-testid="guided-note-popover"
            role="region"
            aria-label={t.authorNote}
          >
            <div className="guided-note-heading">
              <span className="guided-note-heading-title">{t.authorNote}</span>
              <div className="guided-note-heading-actions">
                {pinned && <span className="guided-note-pinned">{t.pinnedLabel}</span>}
                {pinned && (
                  <button
                    type="button"
                    className="btn btn--ghost btn--icon btn--xs"
                    aria-label={t.closeNote}
                    onClick={() => dismiss(true)}
                  >
                    <CloseIcon size={12} />
                  </button>
                )}
              </div>
            </div>
            <dl className="guided-note-list">
              <div>
                <dt>{t.whatLabel}</dt>
                <dd>{guidance.what}</dd>
              </div>
              <div>
                <dt>{t.whyLabel}</dt>
                <dd>{guidance.why}</dd>
              </div>
            </dl>
          </div>
        )}
      </div>
    </div>
  );
}

export function GuidedCheckPanel({
  stage,
  busy,
  edited,
  editedAfterResult,
  chapterProgress,
  checks,
  results,
  completedExercises,
  totalExercises,
  nextChapter,
  locale,
  messages,
  onVerify,
  onReturnToEdit,
  onSelectChapter,
  onToggleSelfCheck,
  onAskFailure,
}: {
  stage: GuidedStage;
  busy: boolean;
  edited: boolean;
  editedAfterResult: boolean;
  chapterProgress: ChapterProgress | undefined;
  checks: CourseCheckSpec[];
  results: CheckResult[];
  completedExercises: number;
  totalExercises: number;
  nextChapter: Chapter | null;
  locale: Locale;
  messages: Messages;
  onVerify: () => void;
  onReturnToEdit: () => void;
  onSelectChapter: (chapterId: string) => void;
  onToggleSelfCheck?: (checkId: string, checked: boolean) => void;
  onAskFailure?: (check: CourseCheckSpec | undefined, result: CheckResult) => void;
}) {
  const t = messages.guided;
  const tv = messages.verification;
  const primaryResult =
    results.find((item) => item.status === "failed" || item.status === "timedOut") ??
    results.find((item) => item.status === "passed") ??
    results[0];
  const primarySpec = primaryResult ? checks.find((c) => c.id === primaryResult.checkId) : checks[0];
  const isChecking = stage === "checking" || busy;
  const isFailed =
    !isChecking && results.some((item) => item.status === "failed" || item.status === "timedOut");
  const isStickyCompleted = chapterProgress?.completionState === "completed";
  const showComplete = !isChecking && !isFailed && isStickyCompleted;
  const passedCheckCount = results.filter((item) => item.status === "passed").length;
  const hasSkippedCheck = results.some((item) => item.status === "skipped");
  const hasIncompleteResult =
    !isChecking && !isFailed && !showComplete && (passedCheckCount > 0 || hasSkippedCheck);
  const selfChecks = checks.filter((check) => check.kind === "selfCheck");
  const remainingRequiredSelfChecks = selfChecks.filter(
    (check) => check.required && !(chapterProgress?.selfChecks[check.id] ?? false)
  );

  const visibleDiffs = primaryResult ? selectGuidedDiffs(primaryResult) : [];
  const totalCases = primaryResult?.testCases.length ?? 0;
  const passedCases = primaryResult?.testCases.filter((tc) => tc.status === "passed").length ?? 0;
  const failedCases = primaryResult?.testCases.filter((tc) => tc.status === "failed").length ?? 0;

  return (
    <section
      className="guided-check"
      data-stage={
        isChecking
          ? "checking"
          : isFailed
            ? "retry"
            : showComplete
              ? "complete"
              : hasIncompleteResult || edited
                ? "verify"
                : "edit"
      }
      aria-label={t.checkRegionLabel}
      data-testid="guided-check-panel"
    >
      <div className="guided-check-head">
        <div className="guided-check-summary">
          <div className="guided-check-title-row">
            {showComplete ? (
              <h2>
                <CheckIcon size={15} />
                <span>{t.completeTitle}</span>
              </h2>
            ) : isFailed ? (
              <h2>{t.failedTitle}</h2>
            ) : hasIncompleteResult ? (
              <h2>{t.partialTitle}</h2>
            ) : (
              <h2>{t.verifyAction}</h2>
            )}
            {isStickyCompleted && (
              <span className="badge badge--success" data-testid="guided-completed-badge">
                {tv.completed}
              </span>
            )}
            {hasIncompleteResult && passedCheckCount > 0 && (
              <span className="badge badge--success" data-testid="guided-partial-passed-badge">
                {tv.status.passed}
              </span>
            )}
            {hasIncompleteResult && hasSkippedCheck && (
              <span className="badge badge--neutral" data-testid="guided-skipped-badge">
                {tv.status.skipped}
              </span>
            )}
            {primaryResult && !isChecking && (
              <span className="mono guided-check-duration">{primaryResult.durationMs} ms</span>
            )}
            {totalCases > 0 && !isChecking && (
              <span className="mono guided-check-cases-count">
                {isFailed
                  ? interpolate(t.failedCasesCount, { failed: failedCases, total: totalCases })
                  : interpolate(t.passedCasesCount, { passed: passedCases, total: totalCases })}
              </span>
            )}
            {showComplete && (
              <span className="mono guided-progress-pill" data-testid="guided-progress-counter">
                {completedExercises} / {totalExercises}
              </span>
            )}
          </div>
          <p className="guided-check-copy" role="status" aria-live="polite">
            {isChecking
              ? t.checkingStatus
              : isFailed
                ? t.failedSummary
                : showComplete
                  ? t.completeSummary
                  : hasIncompleteResult
                    ? remainingRequiredSelfChecks.length > 0
                      ? t.partialSelfChecksSummary
                      : t.partialSummary
                    : edited
                      ? t.readyToVerify
                      : t.readyToEdit}
          </p>
        </div>

        <div className="guided-check-actions">
          {isFailed && (
            <button
              type="button"
              className={editedAfterResult ? "btn btn--secondary btn--sm" : "btn btn--primary btn--sm"}
              onClick={onReturnToEdit}
            >
              {t.returnToEdit}
            </button>
          )}
          {showComplete && nextChapter && (
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={() => onSelectChapter(nextChapter.chapterId)}
            >
              <span>{messages.workbench.nextChapter}</span>
              <ChevronRightIcon size={13} />
            </button>
          )}
          <button
            type="button"
            className={
              isChecking
                ? "btn btn--primary btn--sm"
                : isFailed
                  ? editedAfterResult
                    ? "btn btn--primary btn--sm"
                    : "btn btn--secondary btn--sm"
                  : showComplete
                    ? "btn btn--secondary btn--sm"
                    : edited
                      ? "btn btn--primary btn--sm"
                      : "btn btn--secondary btn--sm"
            }
            disabled={isChecking}
            data-testid="guided-verify-button"
            onClick={onVerify}
          >
            {isChecking
              ? t.verifying
              : isFailed || showComplete || hasIncompleteResult
                ? t.verifyAgain
                : t.verifyAction}
          </button>
          {isFailed && primaryResult && onAskFailure && (
            <button
              type="button"
              className="btn btn--ai-soft btn--xs btn--pill"
              onClick={() => onAskFailure(primarySpec, primaryResult)}
            >
              <SparklesIcon size={11} />
              <span>{messages.tutor.context.askAiAction}</span>
            </button>
          )}
        </div>
      </div>

      {selfChecks.length > 0 && onToggleSelfCheck && (
        <div className="guided-self-checks" data-testid="guided-self-checks">
          {selfChecks.map((check) => (
            <label key={check.id} className="guided-self-check-item">
              <input
                type="checkbox"
                className="arc-checkbox"
                aria-label={check.title}
                disabled={isChecking}
                checked={chapterProgress?.selfChecks[check.id] ?? false}
                onChange={(event) => onToggleSelfCheck(check.id, event.target.checked)}
              />
              <span>{check.title}</span>
              {check.required && <span className="badge badge--neutral">{tv.required}</span>}
            </label>
          ))}
        </div>
      )}

      {isFailed && primaryResult && (
        <div className="guided-check-details" data-testid="guided-failure-details">
          {primaryResult.error && (
            <p className="verification-error" role="alert">
              {formatDomainError(primaryResult.error, locale)}
            </p>
          )}
          {visibleDiffs.length > 0 && (
            <div className="guided-diffs">
              {visibleDiffs.map((diff, index) => {
                const localized = formatCheckDiff(diff, messages);
                return (
                  <div className="guided-diff-card" key={`${diff.label}-${index}`}>
                    <div className="guided-diff-label mono">{localized.label}</div>
                    <div className="guided-diff-grid">
                      <div className="guided-diff-col">
                        <span className="guided-diff-heading">{tv.expected}</span>
                        <pre className="mono">{localized.expected}</pre>
                      </div>
                      <div className="guided-diff-col">
                        <span className="guided-diff-heading">{tv.actual}</span>
                        <pre className="mono">{localized.actual}</pre>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {primaryResult.testCases.length > 0 && (
            <div className="guided-cases">
              {primaryResult.testCases.map((testCase) => (
                <details className="check-test" key={testCase.name}>
                  <summary>
                    <span className={`badge badge--${testCase.status === "passed" ? "success" : "danger"}`}>
                      {tv.status[testCase.status]}
                    </span>
                    <span className="mono">
                      {testCase.name} · {testCase.durationMs} ms
                    </span>
                  </summary>
                  {testCase.output && <pre className="mono">{testCase.output}</pre>}
                </details>
              ))}
            </div>
          )}
          {primaryResult.rawOutput && (
            <details className="check-raw">
              <summary>{tv.raw}</summary>
              <pre className="mono">{primaryResult.rawOutput}</pre>
            </details>
          )}
        </div>
      )}
    </section>
  );
}
