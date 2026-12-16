import { describe, expect, it } from "vitest";
import {
  computeWorkshopBottomBounds,
  DEFAULT_WORKSHOP_LEFT_WIDTH_PX,
  DEFAULT_WORKSHOP_RIGHT_WIDTH_PX,
  MIN_WORKSHOP_LEFT_WIDTH_PX,
  MIN_WORKSHOP_RIGHT_WIDTH_PX,
  resolveWorkshopHorizontalWidths,
  workshopEditorMinWidthFloor,
} from "../components/workshop/workshopLayout";

describe("Workshop 3-column layout geometry", () => {
  it("computes non-overflowing 3-column defaults across 1440x900, 1280x800, and 1024x720 while protecting the center editor floor", () => {
    for (const width of [1440, 1280, 1024]) {
      const floor = workshopEditorMinWidthFloor(width);
      const resolved = resolveWorkshopHorizontalWidths({
        containerWidth: width,
        focusMode: false,
        leftWidthPx: null,
        rightWidthPx: null,
      });

      expect(resolved.displayLeftWidthPx).toBeGreaterThanOrEqual(MIN_WORKSHOP_LEFT_WIDTH_PX);
      expect(resolved.displayRightWidthPx).toBeGreaterThanOrEqual(MIN_WORKSHOP_RIGHT_WIDTH_PX);
      expect(resolved.centerWidthPx).toBeGreaterThanOrEqual(floor);
      expect(
        resolved.displayLeftWidthPx + resolved.displayRightWidthPx + resolved.centerWidthPx
      ).toBeLessThanOrEqual(width);
    }

    expect(workshopEditorMinWidthFloor(1440)).toBe(560);
    expect(workshopEditorMinWidthFloor(1280)).toBe(520);
    expect(workshopEditorMinWidthFloor(1024)).toBe(420);
  });

  it("clamps oversized left and right drag widths so center editor never drops below its minimum floor", () => {
    const wide = resolveWorkshopHorizontalWidths({
      containerWidth: 1440,
      focusMode: false,
      leftWidthPx: 500,
      rightWidthPx: 600,
    });
    expect(wide.centerWidthPx).toBeGreaterThanOrEqual(560);
    expect(wide.leftBounds.minPx).toBe(MIN_WORKSHOP_LEFT_WIDTH_PX);
    expect(wide.rightBounds.minPx).toBe(MIN_WORKSHOP_RIGHT_WIDTH_PX);

    const compact = resolveWorkshopHorizontalWidths({
      containerWidth: 1024,
      focusMode: false,
      leftWidthPx: 360,
      rightWidthPx: 480,
    });
    expect(compact.centerWidthPx).toBeGreaterThanOrEqual(420);
    expect(compact.effectiveLeftWidthPx).not.toBeNull();
    expect(compact.effectiveRightWidthPx).not.toBeNull();
  });

  it("collapses both left and right columns simultaneously in focus mode", () => {
    const focused = resolveWorkshopHorizontalWidths({
      containerWidth: 1440,
      focusMode: true,
      leftWidthPx: 280,
      rightWidthPx: 400,
    });

    expect(focused.effectiveLeftWidthPx).toBe(0);
    expect(focused.effectiveRightWidthPx).toBe(0);
    expect(focused.centerWidthPx).toBe(1440);
  });

  it("exposes sensible defaults and computes bottom panel resize bounds at 1024x720 and 1440x900", () => {
    expect(DEFAULT_WORKSHOP_LEFT_WIDTH_PX).toBeGreaterThanOrEqual(220);
    expect(DEFAULT_WORKSHOP_RIGHT_WIDTH_PX).toBeGreaterThanOrEqual(320);

    const small = computeWorkshopBottomBounds(668, 38);
    expect(small.minPx).toBe(120);
    expect(small.maxPx).toBe(490);
    expect(small.maximizedPx).toBeGreaterThan(400);

    const large = computeWorkshopBottomBounds(848, 38);
    expect(large.maxPx).toBe(670);
    expect(large.maximizedPx).toBeGreaterThan(550);
  });
});
