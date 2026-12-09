import { useEffect, useState } from "react";
import { ArcButton } from "./arc/ArcButton";
import { CloseIcon } from "./Icons";

export type ToastTone = "ok" | "warn" | "err" | "info";

export interface ToastMessage {
  id: number;
  tone: ToastTone;
  text: string;
}

export interface ToastStackProps {
  toasts: ToastMessage[];
  dismissLabel: string;
  onDismiss: (id: number) => void;
}

const AUTO_DISMISS_MS = 3800;

function ToastItem({
  toast,
  dismissLabel,
  onDismiss,
}: {
  toast: ToastMessage;
  dismissLabel: string;
  onDismiss: (id: number) => void;
}) {
  const persistent = toast.tone === "err" || toast.tone === "warn";
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (persistent || paused) return;
    const timer = window.setTimeout(() => {
      onDismiss(toast.id);
    }, AUTO_DISMISS_MS);
    return () => window.clearTimeout(timer);
  }, [onDismiss, paused, persistent, toast.id]);

  return (
    <div
      className={`toast${persistent ? " toast--persistent" : ""}`}
      role={persistent ? "alert" : "status"}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <span
        className={`dot ${
          toast.tone === "ok"
            ? "dot--ok"
            : toast.tone === "warn"
              ? "dot--warn"
              : toast.tone === "err"
                ? "dot--err"
                : "dot--muted"
        }`}
        aria-hidden="true"
      />
      <span className="toast-text">{toast.text}</span>
      <ArcButton
        type="button"
        className="btn btn--ghost btn--icon btn--xs toast-close"
        aria-label={dismissLabel}
        onClick={() => onDismiss(toast.id)}
      >
        <CloseIcon size={12} />
      </ArcButton>
    </div>
  );
}

export function ToastStack({
  toasts,
  dismissLabel,
  onDismiss,
}: ToastStackProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="toasts" aria-live="polite" aria-atomic="false">
      {toasts.map((toast) => (
        <ToastItem
          key={toast.id}
          toast={toast}
          dismissLabel={dismissLabel}
          onDismiss={onDismiss}
        />
      ))}
    </div>
  );
}
