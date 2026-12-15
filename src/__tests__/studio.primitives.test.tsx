import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Landscape } from "../components/studio/Landscape";
import { LanguageMark, StudioBrand } from "../components/studio/StudioMarks";
import { ProgressTrack } from "../components/studio/ProgressTrack";
import { runSurfaceViewTransition } from "../components/studio/viewTransition";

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
});
