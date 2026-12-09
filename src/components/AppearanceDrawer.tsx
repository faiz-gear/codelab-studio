import { ArcButton } from "./arc/ArcButton";
import { useEffect, useRef } from "react";
import {
  ACCENT_PRESETS,
  CODE_FONT_SIZE_PRESETS,
  type AccentPreset,
  type GlobalSettings,
  type ThemeMode,
  type UpdateSettingsPatch,
} from "../core/contracts";
import type { Messages } from "../i18n";
import { ArcSegmentedControl } from "./arc/ArcSegmentedControl";
import { CheckIcon, CloseIcon } from "./Icons";
import { useDialogFocusTrap } from "./useDialogFocusTrap";

const ACCENT_SWATCH_COLOR_LIGHT: Record<AccentPreset, string> = {
  neutral: "#525252",
  violet: "#6836f5",
  blue: "#0562ef",
  green: "#077e53",
  amber: "#9c5b00",
  orange: "#b84900",
  coral: "#c5342b",
  rose: "#bc2470",
};

const ACCENT_SWATCH_COLOR_DARK: Record<AccentPreset, string> = {
  neutral: "#cccccc",
  violet: "#a78bff",
  blue: "#6ba3ff",
  green: "#53dca6",
  amber: "#ffcb62",
  orange: "#ffad5e",
  coral: "#ff9386",
  rose: "#ff8bc5",
};

interface SegmentedOption<T extends string | number> {
  value: T;
  label: string;
}

interface SegmentedGroupProps<T extends string | number> {
  label: string;
  groupLabel: string;
  options: readonly SegmentedOption<T>[];
  value: T;
  onSelect: (value: T) => void;
}

function SegmentedGroup<T extends string | number>({
  label,
  groupLabel,
  options,
  value,
  onSelect,
}: SegmentedGroupProps<T>) {
  return (
    <div>
      <span className="drawer-label">{label}</span>
      <ArcSegmentedControl
        className="appearance-segmented"
        options={options}
        value={value}
        label={groupLabel}
        fullWidth
        onValueChange={onSelect}
      />
    </div>
  );
}

export interface AppearanceDrawerProps {
  open: boolean;
  settings: GlobalSettings;
  messages: Messages;
  onClose: () => void;
  onUpdateSettings: (patch: UpdateSettingsPatch) => void;
}

export function AppearanceDrawer({
  open,
  settings,
  messages,
  onClose,
  onUpdateSettings,
}: AppearanceDrawerProps) {
  const drawerRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useDialogFocusTrap(drawerRef, open);

  useEffect(() => {
    if (!open) return;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const sizeOptions: readonly SegmentedOption<number>[] = [
    { value: CODE_FONT_SIZE_PRESETS[0], label: messages.appearance.sizeCompact },
    { value: CODE_FONT_SIZE_PRESETS[1], label: messages.appearance.sizeStandard },
    { value: CODE_FONT_SIZE_PRESETS[2], label: messages.appearance.sizeLarge },
  ];

  const themeOptions: readonly SegmentedOption<ThemeMode>[] = [
    { value: "light", label: messages.appearance.themeLight },
    { value: "dark", label: messages.appearance.themeDark },
  ];

  return (
    <div
      className="drawer-scrim"
      role="dialog"
      aria-modal="true"
      aria-label={messages.appearance.dialogLabel}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div ref={drawerRef} className="appearance-drawer">
        <div className="drawer-head">
          <h2>{messages.appearance.title}</h2>
          <ArcButton
            ref={closeButtonRef}
            type="button"
            className="btn btn--ghost btn--icon btn--xs"
            aria-label={messages.appearance.close}
            onClick={onClose}
          >
            <CloseIcon />
          </ArcButton>
        </div>

        <div className="drawer-body">
          <SegmentedGroup
            label={messages.appearance.themeLabel}
            groupLabel={messages.appearance.themeGroupLabel}
            options={themeOptions}
            value={settings.theme}
            onSelect={(theme) => onUpdateSettings({ theme })}
          />

          <div>
            <div className="drawer-label-row">
              <span className="drawer-label">{messages.appearance.accentLabel}</span>
              <span className="drawer-label-value">
                {messages.appearance.accents[settings.accent]}
              </span>
            </div>
            <div
              className="swatch-row"
              role="group"
              aria-label={messages.appearance.accentGroupLabel}
            >
              {ACCENT_PRESETS.map((preset) => {
                const selected = settings.accent === preset;
                const swatchColor =
                  settings.theme === "dark"
                    ? ACCENT_SWATCH_COLOR_DARK[preset]
                    : ACCENT_SWATCH_COLOR_LIGHT[preset];
                return (
                  <ArcButton
                    key={preset}
                    type="button"
                    className="swatch"
                    aria-label={messages.appearance.accents[preset]}
                    aria-pressed={selected}
                    title={messages.appearance.accents[preset]}
                    style={{
                      background: swatchColor,
                      color: settings.theme === "dark" ? "#111111" : "#ffffff",
                    }}
                    onClick={() => onUpdateSettings({ accent: preset })}
                  >
                    {selected ? <CheckIcon /> : null}
                  </ArcButton>
                );
              })}
            </div>
          </div>

          <div>
            <SegmentedGroup
              label={messages.appearance.codeSizeLabel}
              groupLabel={messages.appearance.codeSizeGroupLabel}
              options={sizeOptions}
              value={
                CODE_FONT_SIZE_PRESETS.find(
                  (value) => Math.abs(settings.codeFontSize - value) < 0.01
                ) ?? CODE_FONT_SIZE_PRESETS[1]
              }
              onSelect={(codeFontSize) => onUpdateSettings({ codeFontSize })}
            />
            <pre
              className="code-preview"
              aria-label={messages.appearance.codePreviewLabel}
            >
              <code>{`func main() {\n  http.ListenAndServe(":8080", mux)\n}`}</code>
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
