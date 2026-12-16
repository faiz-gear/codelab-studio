import {
  useEffect,
  useMemo,
  type KeyboardEvent,
  type MouseEvent,
  type RefObject,
} from "react";
import type {
  Chapter,
  ChapterProgress,
  CheckResult,
  CourseCheckSpec,
  GlobalSettings,
} from "../../core/contracts";
import type { CommandWorkbench } from "../../execution/CommandWorkbench";
import { TerminalPanel } from "../../execution/TerminalPanel";
import type { Messages } from "../../i18n";
import type { ActiveSelection } from "../../tutor/contextRequest";
import { CheckResults } from "../../verification/CheckResults";
import { ArcButton } from "../arc/ArcButton";
import {
  CheckIcon,
  ChevronRightIcon,
  PlayIcon,
  TerminalIcon,
} from "../Icons";

export type WorkshopBottomTab = "checks" | "terminal";
export type DaemonIndicatorStatus = "idle" | "running" | "stale";

export interface WorkshopBottomPaneProps {
  activeTab: WorkshopBottomTab;
  onTabChange: (tab: WorkshopBottomTab) => void;
  activeChapter: Chapter | undefined;
  nextChapter: Chapter | null;
  chapterProgress: ChapterProgress | undefined;
  checkResults: CheckResult[];
  runningChapterId: string | null;
  verificationBusy: boolean;
  switching: boolean;
  workspaceBound: boolean;
  courseTrusted: boolean;
  workspaceId: number | null;
  workbench: CommandWorkbench | null;
  execution: ReturnType<CommandWorkbench["snapshot"]>;
  daemonStatus: DaemonIndicatorStatus;
  settings: GlobalSettings;
  messages: Messages;
  bottomHeightPx: number | null;
  restoredBottomHeightPx: number;
  effectiveTerminalHeightPx: number;
  effectiveTerminalMaximized: boolean;
  hasOpenTerminal: boolean;
  bottomMinPx: number;
  bottomMaxPx: number;
  dragging: boolean;
  stripRef: RefObject<HTMLDivElement | null>;
  onSplitterMouseDown: (event: MouseEvent<HTMLDivElement>) => void;
  onSplitterDoubleClick: () => void;
  onSplitterKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
  onToggleMaximize: () => void;
  onCloseLastTerminal: () => void;
  onRunChecks: () => void;
  onCompleteExercise: () => void;
  onToggleSelfCheck: (checkId: string, checked: boolean) => void;
  onExportRecord: () => void;
  onRequestReset: () => void;
  onSelectChapter: (chapterId: string) => void;
  onGoHome?: () => void;
  onAskCheck: (check: CourseCheckSpec | undefined, result: CheckResult) => void;
  onAskAllChecks: () => void;
  onTerminalAskAI: (payload: { port: number | null; text: string }) => void;
  onExecutionError: (error: unknown) => void;
  onSelectionChange: (selection: ActiveSelection | null) => void;
}

export function WorkshopBottomPane({
  activeTab,
  onTabChange,
  activeChapter,
  nextChapter,
  chapterProgress,
  checkResults,
  runningChapterId,
  verificationBusy,
  switching,
  workspaceBound,
  courseTrusted,
  workspaceId,
  workbench,
  execution,
  daemonStatus,
  settings,
  messages,
  bottomHeightPx,
  restoredBottomHeightPx,
  effectiveTerminalHeightPx,
  effectiveTerminalMaximized,
  hasOpenTerminal,
  bottomMinPx,
  bottomMaxPx,
  dragging,
  stripRef,
  onSplitterMouseDown,
  onSplitterDoubleClick,
  onSplitterKeyDown,
  onToggleMaximize,
  onCloseLastTerminal,
  onRunChecks,
  onCompleteExercise,
  onToggleSelfCheck,
  onExportRecord,
  onRequestReset,
  onSelectChapter,
  onGoHome,
  onAskCheck,
  onAskAllChecks,
  onTerminalAskAI,
  onExecutionError,
  onSelectionChange,
}: WorkshopBottomPaneProps) {
  const t = messages.workbench;
  const tv = messages.verification;
  const te = messages.execution;
  const tw = messages.workshop;

  const step3Checks = useMemo(
    () => activeChapter?.threeStep?.step3Checks ?? [],
    [activeChapter]
  );
  const automatedChecks = useMemo(
    () => step3Checks.filter((check) => check.kind !== "selfCheck"),
    [step3Checks]
  );
  const selfChecks = useMemo(
    () => step3Checks.filter((check) => check.kind === "selfCheck"),
    [step3Checks]
  );

  const hasAutomatedChecks = automatedChecks.length > 0;
  const isExercise = activeChapter?.kind === "exercise";
  const isPureSelfCheckExercise = isExercise && !hasAutomatedChecks;
  const isCompleted = chapterProgress?.completionState === "completed";
  const isRunningThisChapter =
    Boolean(activeChapter) && runningChapterId === activeChapter?.chapterId;
  const isAnyCheckRunning = verificationBusy || Boolean(runningChapterId);
  const workspaceReady = workspaceBound && courseTrusted;

  const passedAutomatedCount = useMemo(
    () =>
      checkResults.filter((result) => result.status === "passed").length,
    [checkResults]
  );
  const allAutomatedPassed =
    hasAutomatedChecks &&
    automatedChecks.every((spec) =>
      checkResults.some(
        (result) => result.checkId === spec.id && result.status === "passed"
      )
    );
  const hasFailedResult = checkResults.some(
    (result) => result.status === "failed" || result.status === "timedOut"
  );
  const hasUncheckedRequiredSelfChecks = selfChecks.some(
    (check) => check.required && !(chapterProgress?.selfChecks[check.id] ?? false)
  );

  const primaryDisabled = !workspaceReady ||
    switching ||
    isAnyCheckRunning ||
    (!hasAutomatedChecks && (!isExercise || isCompleted));

  const checkTone = isRunningThisChapter
    ? "running"
    : hasFailedResult
      ? "failure"
      : isCompleted
        ? "passed"
        : "idle";

  // Global ⌘/Ctrl + Enter shortcut for primary verification action (capture phase so Monaco doesn't swallow it)
  useEffect(() => {
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (
        event.isComposing ||
        event.altKey ||
        event.shiftKey ||
        !(event.metaKey || event.ctrlKey) ||
        event.key !== "Enter"
      ) {
        return;
      }
      if (
        document.querySelector(
          "dialog[open], .modal-scrim, .command-palette-scrim, .preflight-popover"
        )
      ) {
        return;
      }
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (
        target?.closest(
          '[data-testid="tutor-drawer"], .desk-files-create-form, .terminal-viewport'
        )
      ) {
        return;
      }
      if (primaryDisabled) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      if (isPureSelfCheckExercise) {
        onCompleteExercise();
      } else {
        onRunChecks();
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [
    isPureSelfCheckExercise,
    onCompleteExercise,
    onRunChecks,
    primaryDisabled,
  ]);

  const handleTabListKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (
      !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key) ||
      (event.target as HTMLElement).getAttribute("role") !== "tab"
    ) {
      return;
    }
    event.preventDefault();
    const nextTab: WorkshopBottomTab =
      event.key === "Home"
        ? "checks"
        : event.key === "End"
          ? "terminal"
          : activeTab === "checks"
            ? "terminal"
            : "checks";
    onTabChange(nextTab);
    document
      .getElementById(
        nextTab === "checks"
          ? "verification-results-tab"
          : "execution-terminal-tab"
      )
      ?.focus();
  };

  const terminalTabTitle =
    daemonStatus === "stale"
      ? tw.daemonStaleIndicator
      : daemonStatus === "running"
        ? tw.daemonRunningIndicator
        : undefined;

  const splitterValueNow =
    activeTab === "checks"
      ? restoredBottomHeightPx
      : hasOpenTerminal
        ? effectiveTerminalHeightPx
        : restoredBottomHeightPx;

  return (
    <>
      <div
        className={`split-y${dragging ? " is-drag" : ""}`}
        role="separator"
        aria-orientation="horizontal"
        aria-label={t.terminalSplitterAriaLabel}
        aria-valuenow={splitterValueNow}
        aria-valuemin={bottomMinPx}
        aria-valuemax={bottomMaxPx}
        tabIndex={0}
        title={t.terminalSplitterTitle}
        data-testid="terminal-splitter"
        onMouseDown={onSplitterMouseDown}
        onDoubleClick={onSplitterDoubleClick}
        onKeyDown={onSplitterKeyDown}
      />
      <section
        className="desk-check workshop-bottom-pane"
        data-testid="workshop-bottom-pane"
        data-active-tab={activeTab}
        data-check={checkTone}
        aria-label={tw.bottomPaneAriaLabel}
      >
        <div ref={stripRef} className="desk-check-header">
          <div
            className="desk-check-tabs"
            role="tablist"
            aria-label={tw.bottomTabsAriaLabel}
            onKeyDown={handleTabListKeyDown}
          >
            <button
              type="button"
              role="tab"
              id="verification-results-tab"
              aria-selected={activeTab === "checks"}
              tabIndex={activeTab === "checks" ? 0 : -1}
              aria-controls="verification-results-panel"
              className="desk-check-tab"
              onClick={() => onTabChange("checks")}
            >
              <span>{tv.results}</span>
              {(hasAutomatedChecks || checkResults.length > 0) && (
                <span className="desk-check-count mono">
                  {passedAutomatedCount}/{checkResults.length || automatedChecks.length}
                </span>
              )}
            </button>
            <button
              type="button"
              role="tab"
              id="execution-terminal-tab"
              aria-selected={activeTab === "terminal"}
              tabIndex={activeTab === "terminal" ? 0 : -1}
              aria-controls="execution-terminal-panel"
              className="desk-check-tab"
              data-daemon-status={daemonStatus}
              title={terminalTabTitle}
              onClick={() => onTabChange("terminal")}
            >
              <TerminalIcon size={13} />
              <span>{te.terminal}</span>
              {daemonStatus === "running" && (
                <span
                  className="desk-daemon-dot desk-daemon-dot--running"
                  role="img"
                  aria-label={tw.daemonRunningIndicator}
                  data-testid="terminal-tab-daemon-running"
                />
              )}
              {daemonStatus === "stale" && (
                <span
                  className="desk-daemon-stale"
                  role="img"
                  aria-label={tw.daemonStaleIndicator}
                  data-testid="terminal-tab-daemon-stale"
                >
                  <span
                    className="desk-daemon-dot desk-daemon-dot--stale"
                    aria-hidden="true"
                  />
                  <span className="desk-daemon-stale-label" aria-hidden="true">
                    {tw.daemonStaleShort}
                  </span>
                </span>
              )}
            </button>
          </div>

          <div className="desk-check-actions">
            {isCompleted && (
              <span className="verification-completed">{tv.completed}</span>
            )}
            <ArcButton
              className="btn btn--ghost btn--xs"
              type="button"
              disabled={!workspaceReady || switching}
              onClick={onExportRecord}
            >
              {tv.export}
            </ArcButton>
            <ArcButton
              className="btn btn--ghost btn--xs"
              type="button"
              disabled={!workspaceReady || switching}
              onClick={onRequestReset}
            >
              {tv.reset}
            </ArcButton>
            {isCompleted && nextChapter && (
              <ArcButton
                className="btn btn--secondary btn--xs desk-check-next"
                type="button"
                data-testid="bottom-next-exercise"
                onClick={() => onSelectChapter(nextChapter.chapterId)}
              >
                <span>{tw.nextExercise}</span>
                <ChevronRightIcon size={13} />
              </ArcButton>
            )}
            {isCompleted && !nextChapter && onGoHome && (
              <ArcButton
                className="btn btn--secondary btn--xs desk-check-next"
                type="button"
                data-testid="bottom-back-home"
                onClick={onGoHome}
              >
                <span>{tw.backHome}</span>
              </ArcButton>
            )}
            {isPureSelfCheckExercise ? (
              <ArcButton
                className="btn btn--primary btn--sm desk-check-primary"
                type="button"
                data-testid="bottom-primary-action"
                aria-keyshortcuts="Meta+Enter Control+Enter"
                disabled={primaryDisabled}
                onClick={onCompleteExercise}
              >
                <CheckIcon size={13} />
                <span>{tv.complete}</span>
              </ArcButton>
            ) : (
              <ArcButton
                className="btn btn--primary btn--sm desk-check-primary"
                type="button"
                data-testid="bottom-primary-action"
                aria-keyshortcuts="Meta+Enter Control+Enter"
                disabled={primaryDisabled}
                onClick={onRunChecks}
              >
                <PlayIcon size={12} />
                <span>{isRunningThisChapter ? tv.running : tv.run}</span>
                <kbd className="desk-check-kbd" aria-hidden="true">
                  ⌘↵
                </kbd>
              </ArcButton>
            )}
          </div>
        </div>

        <div
          role="tabpanel"
          id="verification-results-panel"
          aria-labelledby="verification-results-tab"
          hidden={activeTab !== "checks"}
          className="desk-check-body"
          style={
            bottomHeightPx !== null
              ? { height: `${restoredBottomHeightPx}px` }
              : undefined
          }
        >
          {selfChecks.length > 0 && (
            <div className="desk-self-checks" data-testid="bottom-self-checks">
              <div className="desk-self-checks-head">{tw.selfChecksHeading}</div>
              <div className="desk-self-checks-list">
                {selfChecks.map((check) => {
                  const checked = chapterProgress?.selfChecks[check.id] ?? false;
                  return (
                    <label
                      key={check.id}
                      className="desk-self-check-item"
                      data-testid={`bottom-self-check-${check.id}`}
                    >
                      <input
                        type="checkbox"
                        className="arc-checkbox"
                        aria-label={check.title}
                        disabled={!workspaceReady || switching || verificationBusy}
                        checked={checked}
                        onChange={(event) =>
                          onToggleSelfCheck(check.id, event.target.checked)
                        }
                      />
                      <span className="desk-self-check-title">{check.title}</span>
                      {check.required && (
                        <span className="badge badge--neutral">{tv.required}</span>
                      )}
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {allAutomatedPassed && !isCompleted && hasUncheckedRequiredSelfChecks && (
            <p
              className="desk-check-gate-note"
              role="status"
              data-testid="bottom-self-check-gate-note"
            >
              {messages.guided.partialSelfChecksSummary}
            </p>
          )}

          {!workspaceReady ? (
            <p className="verification-empty desk-check-hint">
              {!courseTrusted ? tw.checksUntrustedHint : tw.checksUnboundHint}
            </p>
          ) : hasAutomatedChecks || checkResults.length > 0 ? (
            <CheckResults
              checks={step3Checks}
              results={checkResults}
              messages={messages}
              locale={settings.locale}
              onAskCheck={onAskCheck}
              onAskAll={onAskAllChecks}
            />
          ) : selfChecks.length > 0 ? (
            !isCompleted && (
              <p className="verification-empty desk-check-hint">
                {hasUncheckedRequiredSelfChecks
                  ? tw.selfCheckPendingHint
                  : tw.selfCheckReadyHint}
              </p>
            )
          ) : isExercise ? (
            !isCompleted && (
              <p className="verification-empty desk-check-hint">
                {tw.manualExerciseHint}
              </p>
            )
          ) : (
            <p className="verification-empty desk-check-hint">
              {tw.guideNoChecksHint}
            </p>
          )}
        </div>

        <div
          role="tabpanel"
          className={`execution-terminal-container${effectiveTerminalMaximized ? " execution-terminal-container--maximized" : ""}`}
          id="execution-terminal-panel"
          aria-labelledby="execution-terminal-tab"
          hidden={activeTab !== "terminal"}
          style={
            workbench && hasOpenTerminal
              ? { height: `${effectiveTerminalHeightPx}px` }
              : bottomHeightPx !== null
                ? { height: `${restoredBottomHeightPx}px` }
                : undefined
          }
        >
          {workbench && workspaceId !== null ? (
            <TerminalPanel
              key={`terminal-${workspaceId}`}
              workbench={workbench}
              state={execution}
              messages={messages}
              settings={settings}
              disabled={switching}
              maximized={effectiveTerminalMaximized}
              staleDaemon={daemonStatus === "stale"}
              onToggleMaximize={onToggleMaximize}
              onCloseLastTerminal={onCloseLastTerminal}
              onError={onExecutionError}
              onSelectionChange={onSelectionChange}
              onAskAI={onTerminalAskAI}
            />
          ) : (
            <p className="verification-empty desk-check-hint">
              {tw.terminalLockedHint}
            </p>
          )}
        </div>
      </section>
    </>
  );
}
