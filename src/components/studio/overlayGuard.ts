export const BLOCKING_MODAL_OVERLAY_SELECTOR =
  'dialog[open], .modal-scrim, .studio-modal-backdrop, [role="dialog"][aria-modal="true"]';

export const BLOCKING_OVERLAY_OR_POPOVER_SELECTOR = `${BLOCKING_MODAL_OVERLAY_SELECTOR}, .preflight-popover`;

export const BLOCKING_OVERLAY_OR_LISTBOX_SELECTOR = `${BLOCKING_OVERLAY_OR_POPOVER_SELECTOR}, [role="listbox"]`;

const MONACO_VISIBLE_WIDGET_SELECTOR =
  ".monaco-editor .suggest-widget.visible, .monaco-editor .find-widget.visible, .monaco-editor .parameter-hints-widget.visible";

const FOCUS_MODE_ESCAPE_BLOCKER_SELECTOR = `${BLOCKING_OVERLAY_OR_LISTBOX_SELECTOR}, [data-testid="selection-ask-pill"], [data-testid="inline-diff-view"], ${MONACO_VISIBLE_WIDGET_SELECTOR}`;

export function hasBlockingModalOverlay(root: ParentNode = document): boolean {
  return root.querySelector(BLOCKING_MODAL_OVERLAY_SELECTOR) !== null;
}

export function hasBlockingOverlayOrPopover(root: ParentNode = document): boolean {
  return root.querySelector(BLOCKING_OVERLAY_OR_POPOVER_SELECTOR) !== null;
}

export function hasBlockingOverlayOrListbox(root: ParentNode = document): boolean {
  return root.querySelector(BLOCKING_OVERLAY_OR_LISTBOX_SELECTOR) !== null;
}

export function hasFocusModeEscapeBlocker(root: ParentNode = document): boolean {
  return root.querySelector(FOCUS_MODE_ESCAPE_BLOCKER_SELECTOR) !== null;
}

export function isCodeEditorInput(element: Element | null): boolean {
  if (!(element instanceof HTMLTextAreaElement)) return false;
  return (
    element.matches("textarea.workspace-fallback, textarea.code-fallback") ||
    (element.classList.contains("inputarea") && element.closest(".monaco-editor") !== null)
  );
}
