import { ArcButton } from "./arc/ArcButton";
import { useEffect, useId, useRef, useState } from "react";
import type { CourseLanguage } from "../core/contracts";
import { interpolate } from "../i18n";
import { TerminalIcon } from "./Icons";
import { RuntimePanel, type RuntimePanelProps } from "./RuntimePanel";

export function PreflightPopover({
  activeLanguage = null,
  variant = "topbar",
  onOpenSettings,
  ...panel
}: RuntimePanelProps & {
  activeLanguage?: CourseLanguage | null;
  variant?: "topbar" | "sidebar";
  onOpenSettings: (trigger: HTMLElement) => void;
}) {
  const { report, messages } = panel;
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    heading.current?.focus();
    function dismissOutside(event: Event) {
      if (
        event.target instanceof Node &&
        !anchor.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("focusin", dismissOutside);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("focusin", dismissOutside);
    };
  }, [open]);

  const total = report?.languages.length ?? 0;
  const ready =
    report?.languages.filter((row) => row.status === "ok").length ?? 0;
  const installing = report?.installingCount ?? 0;
  const activeRow =
    activeLanguage && report?.checked
      ? report.languages.find((row) => row.language === activeLanguage)
      : undefined;

  const status = installing
    ? interpolate(messages.runtime.installingCount, { count: installing })
    : report?.checked && total > 0
      ? interpolate(messages.runtime.readyCount, { ready, total })
      : "";
  const tone = installing
    ? "warn"
    : !status
      ? "muted"
      : activeRow
        ? activeRow.status === "ok"
          ? "ok"
          : "warn"
        : ready === total
          ? "ok"
          : "warn";

  const isSidebar = variant === "sidebar";

  return (
    <div
      ref={anchor}
      className={isSidebar ? "preflight-anchor preflight-anchor--sidebar" : "preflight-anchor"}
      onKeyDown={(event) => {
        if (open && event.key === "Escape") {
          event.stopPropagation();
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      {isSidebar ? (
        <button
          ref={trigger}
          type="button"
          className="camp-foot-runtime"
          title={messages.topbar.envStatusTooltip}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          onClick={() => setOpen(!open)}
        >
          <TerminalIcon size={17} />
          <span className="camp-foot-runtime-label">{messages.topbar.envStatusLabel}</span>
          <span className="camp-foot-runtime-status" data-tone={tone}>
            <span className={`dot dot--${tone}`} aria-hidden="true" />
            {status && <span className="mono preflight-count">{status}</span>}
          </span>
        </button>
      ) : (
        <ArcButton
          ref={trigger}
          type="button"
          className="btn btn--ghost btn--sm btn--pill topbar-preflight-button"
          title={messages.topbar.envStatusTooltip}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          onClick={() => setOpen(!open)}
        >
          <span className={`dot dot--${tone}`} aria-hidden="true" />
          <span className="topbar-preflight-label">
            {messages.topbar.envStatusLabel}
          </span>
          {status && <span className="mono preflight-count">{status}</span>}
        </ArcButton>
      )}
      {open && (
        <section
          id={id}
          className={isSidebar ? "preflight-popover preflight-popover--sidebar" : "preflight-popover"}
          role="dialog"
          aria-labelledby={`${id}-title`}
        >
          <header className="preflight-head">
            <h2 id={`${id}-title`} ref={heading} tabIndex={-1}>
              {messages.topbar.envStatusLabel}
            </h2>
            <ArcButton
              type="button"
              className="btn btn--ghost btn--xs"
              onClick={() => {
                setOpen(false);
                if (trigger.current) onOpenSettings(trigger.current);
              }}
            >
              {messages.runtime.manage}
            </ArcButton>
          </header>
          <RuntimePanel {...panel} />
        </section>
      )}
    </div>
  );
}
