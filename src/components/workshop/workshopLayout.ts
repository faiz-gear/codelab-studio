import {
  clamp,
  computeBottomBounds,
  DEFAULT_TERMINAL_HEIGHT_PX,
  DEFAULT_VERIFICATION_HEIGHT_PX,
  MIN_BOTTOM_HEIGHT_PX,
  type PaneBounds,
} from "../workbenchLayout";

export const DEFAULT_WORKSHOP_LEFT_WIDTH_PX = 252;
export const MIN_WORKSHOP_LEFT_WIDTH_PX = 200;
export const MAX_WORKSHOP_LEFT_WIDTH_PX = 360;

export const DEFAULT_WORKSHOP_RIGHT_WIDTH_PX = 364;
export const MIN_WORKSHOP_RIGHT_WIDTH_PX = 260;
export const MAX_WORKSHOP_RIGHT_WIDTH_PX = 520;

export const WORKSHOP_SPLITTER_STEP_PX = 24;
export const WORKSHOP_SPLITTER_ALLOWANCE_PX = 4;

export {
  clamp,
  DEFAULT_TERMINAL_HEIGHT_PX,
  DEFAULT_VERIFICATION_HEIGHT_PX,
  MIN_BOTTOM_HEIGHT_PX,
  type PaneBounds,
};

export function workshopEditorMinWidthFloor(containerWidth: number): number {
  if (containerWidth >= 1440) return 560;
  if (containerWidth >= 1280) return 520;
  if (containerWidth >= 1024) return 420;
  return 360;
}

export function computeDefaultWorkshopLeftWidthPx(containerWidth: number): number {
  if (containerWidth <= 1130) return 206;
  return clamp(
    Math.round(containerWidth * 0.19),
    228,
    300
  );
}

export function computeDefaultWorkshopRightWidthPx(containerWidth: number): number {
  if (containerWidth <= 1130) return 294;
  return clamp(
    Math.round(containerWidth * 0.26),
    310,
    420
  );
}

export function computeWorkshopLeftBounds(
  containerWidth: number,
  reservedRightWidthPx: number
): PaneBounds {
  const floor = workshopEditorMinWidthFloor(containerWidth);
  const maxByContainer = Math.floor(
    containerWidth - floor - WORKSHOP_SPLITTER_ALLOWANCE_PX - reservedRightWidthPx
  );
  const maxPx = Math.max(
    MIN_WORKSHOP_LEFT_WIDTH_PX,
    Math.min(MAX_WORKSHOP_LEFT_WIDTH_PX, maxByContainer)
  );
  return { minPx: MIN_WORKSHOP_LEFT_WIDTH_PX, maxPx };
}

export function computeWorkshopRightBounds(
  containerWidth: number,
  reservedLeftWidthPx: number
): PaneBounds {
  const floor = workshopEditorMinWidthFloor(containerWidth);
  const maxByContainer = Math.floor(
    containerWidth - floor - WORKSHOP_SPLITTER_ALLOWANCE_PX - reservedLeftWidthPx
  );
  const maxPx = Math.max(
    MIN_WORKSHOP_RIGHT_WIDTH_PX,
    Math.min(MAX_WORKSHOP_RIGHT_WIDTH_PX, maxByContainer)
  );
  return { minPx: MIN_WORKSHOP_RIGHT_WIDTH_PX, maxPx };
}

export interface WorkshopHorizontalLayout {
  effectiveLeftWidthPx: number | null;
  effectiveRightWidthPx: number | null;
  displayLeftWidthPx: number;
  displayRightWidthPx: number;
  centerWidthPx: number;
  leftBounds: PaneBounds;
  rightBounds: PaneBounds;
}

export function resolveWorkshopHorizontalWidths({
  containerWidth,
  focusMode,
  leftWidthPx,
  rightWidthPx,
}: {
  containerWidth: number;
  focusMode: boolean;
  leftWidthPx: number | null;
  rightWidthPx: number | null;
}): WorkshopHorizontalLayout {
  const safeWidth = Math.max(containerWidth, 640);
  if (focusMode) {
    return {
      effectiveLeftWidthPx: 0,
      effectiveRightWidthPx: 0,
      displayLeftWidthPx: 0,
      displayRightWidthPx: 0,
      centerWidthPx: safeWidth,
      leftBounds: { minPx: MIN_WORKSHOP_LEFT_WIDTH_PX, maxPx: MAX_WORKSHOP_LEFT_WIDTH_PX },
      rightBounds: { minPx: MIN_WORKSHOP_RIGHT_WIDTH_PX, maxPx: MAX_WORKSHOP_RIGHT_WIDTH_PX },
    };
  }

  const floor = workshopEditorMinWidthFloor(safeWidth);
  const availableForSides = Math.max(
    MIN_WORKSHOP_LEFT_WIDTH_PX + MIN_WORKSHOP_RIGHT_WIDTH_PX,
    safeWidth - floor - WORKSHOP_SPLITTER_ALLOWANCE_PX
  );

  const desiredLeft = leftWidthPx ?? computeDefaultWorkshopLeftWidthPx(safeWidth);
  const desiredRight = rightWidthPx ?? computeDefaultWorkshopRightWidthPx(safeWidth);

  const rightHardMax = Math.max(
    MIN_WORKSHOP_RIGHT_WIDTH_PX,
    Math.min(MAX_WORKSHOP_RIGHT_WIDTH_PX, availableForSides - MIN_WORKSHOP_LEFT_WIDTH_PX)
  );
  let clampedRight = clamp(desiredRight, MIN_WORKSHOP_RIGHT_WIDTH_PX, rightHardMax);

  const leftHardMax = Math.max(
    MIN_WORKSHOP_LEFT_WIDTH_PX,
    Math.min(MAX_WORKSHOP_LEFT_WIDTH_PX, availableForSides - clampedRight)
  );
  const clampedLeft = clamp(desiredLeft, MIN_WORKSHOP_LEFT_WIDTH_PX, leftHardMax);

  // Re-clamp right against the resolved left so total never exceeds availableForSides
  clampedRight = clamp(
    clampedRight,
    MIN_WORKSHOP_RIGHT_WIDTH_PX,
    Math.max(
      MIN_WORKSHOP_RIGHT_WIDTH_PX,
      Math.min(MAX_WORKSHOP_RIGHT_WIDTH_PX, availableForSides - clampedLeft)
    )
  );

  const leftBounds = computeWorkshopLeftBounds(safeWidth, clampedRight);
  const rightBounds = computeWorkshopRightBounds(safeWidth, clampedLeft);
  const centerWidthPx = Math.max(0, safeWidth - clampedLeft - clampedRight);

  return {
    effectiveLeftWidthPx: leftWidthPx !== null ? clampedLeft : null,
    effectiveRightWidthPx: rightWidthPx !== null ? clampedRight : null,
    displayLeftWidthPx: clampedLeft,
    displayRightWidthPx: clampedRight,
    centerWidthPx,
    leftBounds,
    rightBounds,
  };
}

export function computeWorkshopBottomBounds(
  paneCenterHeight: number,
  stripHeight = 38
): PaneBounds & { maximizedPx: number } {
  return computeBottomBounds(paneCenterHeight, stripHeight);
}
