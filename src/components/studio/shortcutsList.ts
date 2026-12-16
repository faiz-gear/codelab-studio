import type { Messages } from "../../i18n";

export interface StudioShortcutItem {
  id: string;
  label: string;
  keys: string;
}

export function getStudioShortcuts(
  messages: Messages,
  variant: "modal" | "settings" = "modal"
): readonly StudioShortcutItem[] {
  const s = messages.shortcutsModal;
  const e = messages.settings.editor;
  return [
    { id: "quickFind", label: s.quickFind, keys: "⌘/Ctrl + K" },
    {
      id: "focusMode",
      label: variant === "settings" ? e.shortcutFocusMode : s.focusMode,
      keys: "⌘/Ctrl + B",
    },
    {
      id: "saveFile",
      label: variant === "settings" ? e.shortcutSaveFile : s.saveFile,
      keys: "⌘/Ctrl + S",
    },
    { id: "runChecks", label: s.runChecks, keys: "⌘/Ctrl + Enter" },
    {
      id: "closeOverlay",
      label: variant === "settings" ? e.shortcutCloseOverlay : s.closeOverlay,
      keys: "Esc",
    },
  ];
}
