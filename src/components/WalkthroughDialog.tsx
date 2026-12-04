import { useEffect, useRef, useState, type RefObject } from "react";
import type { Locale } from "../core/contracts";
import type { Messages } from "../i18n";
import { interpolate } from "../i18n";
import { trapFocusOnTab } from "./focusTrap";

export interface WalkthroughDialogProps {
  open: boolean;
  locale: Locale;
  messages: Messages["walkthrough"];
  returnFocusRef: RefObject<HTMLElement | null>;
  onSkip: () => void;
  onFinish: () => void;
}

const STEP_COUNT = 3;

export function WalkthroughDialog({
  open,
  locale,
  messages,
  returnFocusRef,
  onSkip,
  onFinish,
}: WalkthroughDialogProps) {
  const [step, setStep] = useState(0);
  const [hasRun, setHasRun] = useState(false);
  const dialogRef = useRef<HTMLElement | null>(null);
  const initialFocusRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const opener = returnFocusRef.current ?? document.activeElement;
    queueMicrotask(() => initialFocusRef.current?.focus());
    return () => {
      if (opener instanceof HTMLElement && opener.isConnected) {
        queueMicrotask(() => opener.focus());
      }
    };
  }, [open, returnFocusRef]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Tab") {
        trapFocusOnTab(dialogRef.current, event);
      } else if (event.key === "Escape") {
        event.preventDefault();
        onSkip();
      } else if (
        !event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        event.key === "ArrowLeft"
      ) {
        event.preventDefault();
        setStep((current) => Math.max(0, current - 1));
      } else if (
        !event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        event.key === "ArrowRight"
      ) {
        event.preventDefault();
        setStep((current) => Math.min(STEP_COUNT - 1, current + 1));
      } else if (
        !event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        event.key.toLowerCase() === "r" &&
        step === 2
      ) {
        event.preventDefault();
        setHasRun(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onSkip, step]);

  if (!open) return null;

  const stepNames = [
    messages.stepSelection,
    messages.stepEdit,
    messages.stepRun,
  ];
  const stepTip = [
    messages.selectTip,
    messages.editTip,
    messages.waitingForRun,
  ][step];
  const current = interpolate(messages.stepProgress, {
    current: String(step + 1),
    total: String(STEP_COUNT),
  });

  return (
    <div className="modal-scrim walkthrough-scrim" role="presentation">
      <section
        ref={dialogRef}
        className="walkthrough-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={messages.dialogLabel}
        aria-describedby="walkthrough-intro"
        lang={locale}
        data-testid="walkthrough-dialog"
      >
        <header className="walkthrough-header">
          <div>
            <h2>{messages.title}</h2>
            <p id="walkthrough-intro" className="walkthrough-intro">
              {messages.intro}
            </p>
          </div>
          <div className="walkthrough-header-actions">
            <span className="badge badge--neutral">
              {messages.demoWorkspace}
            </span>
            <button
              ref={initialFocusRef}
              type="button"
              className="btn btn--ghost btn--sm walkthrough-skip"
              aria-keyshortcuts="Escape"
              onClick={onSkip}
            >
              {messages.skipAction}
            </button>
          </div>
        </header>

        <ol
          className="walkthrough-steps"
          aria-label={messages.dialogLabel}
          aria-live="polite"
        >
          {stepNames.map((name, index) => (
            <li key={name} aria-current={index === step ? "step" : undefined}>
              <span className="walkthrough-step-number">{index + 1}</span>
              <span>{name}</span>
            </li>
          ))}
          <li className="walkthrough-step-progress">{current}</li>
        </ol>

        <div className="walkthrough-stage">
          <section className="walkthrough-editor" aria-label={messages.editorAriaLabel}>
            <header className="walkthrough-panel-head">
              <span className="walkthrough-file-dot" aria-hidden="true" />
              <span className="mono">{messages.fileName}</span>
              <span className="lang-tag" data-lang="Go">Go</span>
            </header>
            <div className="walkthrough-code" aria-live="polite">
              <div className="walkthrough-code-line">
                <span>1</span>
                <code>package main</code>
              </div>
              <div className="walkthrough-code-line">
                <span>2</span>
                <code>import "fmt"</code>
              </div>
              <div className="walkthrough-code-line walkthrough-code-blank">
                <span>3</span>
                <code>&nbsp;</code>
              </div>
              <div className="walkthrough-code-line">
                <span>4</span>
                <code>func main() &#123;</code>
              </div>
              <div
                className={`walkthrough-code-line walkthrough-greeting${step === 0 ? " is-selected" : step > 0 ? " is-changed" : ""}`}
              >
                <span>5</span>
                <code data-testid="walkthrough-greeting-code">
                  <span>{"    fmt.Println("}</span>
                  <span
                    className={
                      step === 0 ? "walkthrough-text-selection" : undefined
                    }
                  >
                    {step === 0 ? '"Hello"' : '"Hello, CodeLab!"'}
                  </span>
                  {step > 0 && (
                    <span
                      className="walkthrough-caret"
                      aria-hidden="true"
                    />
                  )}
                  <span>)</span>
                </code>
              </div>
              <div className="walkthrough-code-line">
                <span>6</span>
                <code>&#125;</code>
              </div>
            </div>
            {step > 0 && (
              <p className="walkthrough-change-label">{messages.changedLine}</p>
            )}
            {step < 2 && (
              <aside className="walkthrough-context-tip" aria-live="polite">
                <h3>{step === 0 ? messages.selectTitle : messages.editTitle}</h3>
                <p>{stepTip}</p>
              </aside>
            )}
          </section>

          <section className="walkthrough-terminal" aria-label={messages.terminalAriaLabel}>
            <header className="walkthrough-panel-head">
              <span className="walkthrough-terminal-dot" aria-hidden="true" />
              <span>{messages.terminalTitle}</span>
            </header>
            <div className="walkthrough-terminal-body" aria-live="polite">
              <p className="walkthrough-terminal-command">
                <span aria-hidden="true">$</span> go run main.go
              </p>
              {hasRun ? (
                <>
                  <p className="walkthrough-output-label">{messages.outputLabel}</p>
                  <pre>
                    <code>Hello, CodeLab!</code>
                  </pre>
                  <p className="walkthrough-exit-status">
                    <span aria-hidden="true">✓</span> {messages.exitStatus}
                  </p>
                </>
              ) : (
                <p className="walkthrough-terminal-waiting">{messages.waitingForRun}</p>
              )}
            </div>
          </section>
        </div>

        <footer className="walkthrough-footer">
          <div className="walkthrough-guidance">
            <p className="walkthrough-shortcut-hint">
              {messages.shortcutHint}
            </p>
          </div>
          <nav className="walkthrough-controls" aria-label={messages.dialogLabel}>
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              aria-keyshortcuts="ArrowLeft"
              disabled={step === 0}
              onClick={() => setStep((currentStep) => Math.max(0, currentStep - 1))}
            >
              {messages.backAction}
            </button>
            {step < STEP_COUNT - 1 ? (
              <button
                type="button"
                className="btn btn--primary btn--sm"
                aria-keyshortcuts="ArrowRight"
                onClick={() =>
                  setStep((currentStep) =>
                    Math.min(STEP_COUNT - 1, currentStep + 1)
                  )
                }
              >
                {messages.nextAction}
              </button>
            ) : hasRun ? (
              <>
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={() => {
                    setStep(0);
                    setHasRun(false);
                  }}
                >
                  {messages.replayAction}
                </button>
                <button
                  type="button"
                  className="btn btn--primary btn--sm"
                  onClick={onFinish}
                >
                  {messages.finishAction}
                </button>
              </>
            ) : (
              <button
                type="button"
                className="btn btn--primary btn--sm"
                aria-keyshortcuts="R"
                onClick={() => setHasRun(true)}
              >
                {messages.runAction}
              </button>
            )}
          </nav>
        </footer>
      </section>
    </div>
  );
}
