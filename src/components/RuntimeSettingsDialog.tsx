import { ArcButton } from "./arc/ArcButton";
import { ArcSegmentedControl } from "./arc/ArcSegmentedControl";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import type { GlobalSettings, Locale, UpdateSettingsPatch } from "../core/contracts";
import { CloseIcon } from "./Icons";
import { RuntimePanel, type RuntimePanelProps } from "./RuntimePanel";

type SettingsTab = "runtimes" | "general";

const LOCALE_OPTIONS: readonly { value: Locale; label: string }[] = [
  { value: "zh-CN", label: "简体中文" },
  { value: "en-US", label: "English" },
];

export function RuntimeSettingsDialog({
  settings,
  onUpdateSettings,
  onClose,
  ...panel
}: RuntimePanelProps & {
  settings: GlobalSettings;
  onUpdateSettings: (patch: UpdateSettingsPatch) => void;
  onClose: () => void;
}) {
  const [activeTab, setActiveTab] = useState<SettingsTab>("runtimes");
  const dialog = useRef<HTMLDialogElement>(null);
  const runtimesTabRef = useRef<HTMLButtonElement>(null);
  const generalTabRef = useRef<HTMLButtonElement>(null);
  const id = useId();
  const { messages } = panel;

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    runtimesTabRef.current?.focus();
    return () => element.close();
  }, []);

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight" && event.key !== "Home" && event.key !== "End") {
      return;
    }
    event.preventDefault();
    const next: SettingsTab =
      event.key === "Home"
        ? "runtimes"
        : event.key === "End"
          ? "general"
          : activeTab === "runtimes"
            ? "general"
            : "runtimes";
    setActiveTab(next);
    (next === "runtimes" ? runtimesTabRef.current : generalTabRef.current)?.focus();
  }

  return (
    <dialog
      ref={dialog}
      className="modal-card runtime-settings"
      aria-modal="true"
      aria-labelledby={`${id}-title`}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <header className="modal-head">
        <h2 id={`${id}-title`}>{messages.topbar.settingsLabel}</h2>
        <ArcButton
          type="button"
          className="btn btn--ghost btn--icon btn--xs"
          aria-label={messages.runtime.close}
          onClick={onClose}
        >
          <CloseIcon size={14} />
        </ArcButton>
      </header>
      <div
        className="runtime-settings-tabs"
        role="tablist"
        aria-label={messages.topbar.settingsLabel}
      >
        <ArcButton
          ref={runtimesTabRef}
          id={`${id}-tab-runtimes`}
          type="button"
          className="btn btn--ghost btn--sm runtime-settings-tab"
          role="tab"
          aria-selected={activeTab === "runtimes"}
          tabIndex={activeTab === "runtimes" ? 0 : -1}
          aria-controls={`${id}-panel-runtimes`}
          onClick={() => setActiveTab("runtimes")}
          onKeyDown={handleTabKeyDown}
        >
          {messages.runtime.settingsTab}
        </ArcButton>
        <ArcButton
          ref={generalTabRef}
          id={`${id}-tab-general`}
          type="button"
          className="btn btn--ghost btn--sm runtime-settings-tab"
          role="tab"
          aria-selected={activeTab === "general"}
          tabIndex={activeTab === "general" ? 0 : -1}
          aria-controls={`${id}-panel-general`}
          onClick={() => setActiveTab("general")}
          onKeyDown={handleTabKeyDown}
        >
          {messages.runtime.generalTab}
        </ArcButton>
      </div>
      {activeTab === "runtimes" ? (
        <div
          className="modal-body"
          id={`${id}-panel-runtimes`}
          role="tabpanel"
          aria-labelledby={`${id}-tab-runtimes`}
        >
          <RuntimePanel {...panel} expanded />
        </div>
      ) : (
        <div
          className="modal-body settings-general"
          id={`${id}-panel-general`}
          role="tabpanel"
          aria-labelledby={`${id}-tab-general`}
        >
          <section className="settings-section">
            <span className="drawer-label">{messages.appearance.localeLabel}</span>
            <ArcSegmentedControl
              className="appearance-segmented"
              options={LOCALE_OPTIONS}
              value={settings.locale}
              label={messages.appearance.localeGroupLabel}
              fullWidth
              onValueChange={(locale) => onUpdateSettings({ locale })}
            />
          </section>

          <section className="settings-section">
            <span className="drawer-label">{messages.runtime.shortcutsHeading}</span>
            <dl className="settings-shortcuts">
              <div className="settings-shortcut-row">
                <dt>{messages.runtime.shortcutFocusMode}</dt>
                <dd><kbd className="kbd-chip mono">⌘/Ctrl + B</kbd></dd>
              </div>
              <div className="settings-shortcut-row">
                <dt>{messages.runtime.shortcutSaveFile}</dt>
                <dd><kbd className="kbd-chip mono">⌘/Ctrl + S</kbd></dd>
              </div>
              <div className="settings-shortcut-row">
                <dt>{messages.runtime.shortcutCloseOverlay}</dt>
                <dd><kbd className="kbd-chip mono">Esc</kbd></dd>
              </div>
            </dl>
          </section>
        </div>
      )}
    </dialog>
  );
}
