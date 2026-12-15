import { flushSync } from "react-dom";

export function runSurfaceViewTransition(
  surfaceChanged: boolean,
  update: () => void
): void {
  if (
    !surfaceChanged ||
    typeof document === "undefined" ||
    typeof window === "undefined"
  ) {
    update();
    return;
  }

  const reducedMotion =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (typeof document.startViewTransition === "function" && !reducedMotion) {
    try {
      document.startViewTransition(() => {
        flushSync(update);
      });
      return;
    } catch {
      // Fallback to synchronous update if transition is interrupted or unsupported.
    }
  }

  update();
}
