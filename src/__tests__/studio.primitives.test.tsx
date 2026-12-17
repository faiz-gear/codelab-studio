import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Landscape } from "../components/studio/Landscape";
import { LanguageMark, StudioBrand } from "../components/studio/StudioMarks";
import { ProgressTrack } from "../components/studio/ProgressTrack";
import { ShortcutsModal } from "../components/studio/ShortcutsModal";
import { runSurfaceViewTransition } from "../components/studio/viewTransition";
import { getMessages } from "../i18n";

describe("studio shared primitives", () => {
  it("renders Landscape canvas safely in jsdom without ResizeObserver or 2D context errors", () => {
    const { rerender } = render(<Landscape dark={false} />);
    const canvas = document.querySelector("canvas.lab-valley");
    expect(canvas).toBeInTheDocument();
    expect(canvas).toHaveAttribute("aria-hidden", "true");
    expect(canvas).toHaveAttribute("data-theme-mode", "light");

    rerender(<Landscape dark={true} />);
    expect(canvas).toHaveAttribute("data-theme-mode", "dark");
  });

  it("renders LanguageMark for all 4 course languages and null fallback plus StudioBrand", () => {
    const { container } = render(
      <div>
        <StudioBrand title="CodeLab Studio" />
        <LanguageMark language="Go" />
        <LanguageMark language="JS/TS" />
        <LanguageMark language="Python" />
        <LanguageMark language="Java" />
        <LanguageMark language={null} />
      </div>
    );

    expect(screen.getByText("CodeLab Studio")).toBeInTheDocument();
    expect(container.querySelector('[data-type="go"]')).toBeInTheDocument();
    expect(container.querySelector('[data-type="ts"]')).toBeInTheDocument();
    expect(container.querySelector('[data-type="python"]')).toBeInTheDocument();
    expect(container.querySelector('[data-type="java"]')).toBeInTheDocument();
    expect(container.querySelector('[data-type="generic"]')).toBeInTheDocument();
  });

  it("renders clickable ProgressTrack segments and reports selected segment index", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();

    render(
      <ProgressTrack
        ariaLabel="Course progress"
        completedCount={1}
        totalCount={3}
        segments={[
          { id: "ex-1", label: "Exercise 1", completed: true },
          { id: "ex-2", label: "Exercise 2", completed: false, current: true },
          { id: "ex-3", label: "Exercise 3", completed: false },
        ]}
        onSelectSegment={onSelect}
      />
    );

    expect(screen.getByText("1 / 3")).toBeInTheDocument();
    const seg1 = screen.getByRole("button", { name: "Exercise 1" });
    const seg2 = screen.getByRole("button", { name: "Exercise 2" });
    expect(seg1).toHaveAttribute("data-filled", "true");
    expect(seg2).toHaveAttribute("data-filled", "false");
    expect(seg2).toHaveAttribute("data-current", "true");

    await user.click(seg2);
    expect(onSelect).toHaveBeenCalledWith("ex-2", 1);
  });

  it("executes runSurfaceViewTransition immediately when surface did not change or View Transitions API is unavailable", () => {
    const update = vi.fn();
    runSurfaceViewTransition(false, update);
    runSurfaceViewTransition(true, update);
    expect(update).toHaveBeenCalledTimes(2);
  });

  it("focuses ShortcutsModal close button only on initial mount and keeps latest onClose without stealing focus on re-render", async () => {
    const user = userEvent.setup();
    const firstClose = vi.fn();
    const secondClose = vi.fn();
    const messages = getMessages("en-US");

    const { rerender } = render(
      <div>
        <button type="button">Outside trigger</button>
        <ShortcutsModal messages={messages} onClose={firstClose} />
      </div>
    );

    const closeBtn = screen.getByRole("button", { name: messages.shortcutsModal.close });
    expect(closeBtn).toHaveFocus();

    // Move focus away from close button, then re-render with a new onClose identity
    const outsideBtn = screen.getByRole("button", { name: "Outside trigger" });
    outsideBtn.focus();
    expect(outsideBtn).toHaveFocus();

    rerender(
      <div>
        <button type="button">Outside trigger</button>
        <ShortcutsModal messages={messages} onClose={secondClose} />
      </div>
    );

    // Must NOT steal focus back to close button on parent re-render
    expect(outsideBtn).toHaveFocus();

    // Pressing Escape must invoke the latest onClose callback
    await user.keyboard("{Escape}");
    expect(firstClose).not.toHaveBeenCalled();
    expect(secondClose).toHaveBeenCalledTimes(1);
  });
});
