/**
 * Same-document view transitions for client-side state changes (theme
 * switches, view toggles). Page-to-page navigation transitions live in
 * next-view-transitions' Link/router — this helper is for in-place DOM
 * swaps that deserve a crossfade instead of a hard repaint.
 *
 * The DOM mutation must happen inside `update` for the browser to capture
 * old/new snapshots. With React state, wrap the setState in `flushSync`
 * at the call site so the DOM actually changes within the callback.
 *
 * Falls back to running `update` directly when the API is missing or the
 * user prefers reduced motion.
 */
export function withViewTransition(update: () => void): void {
  if (typeof document === "undefined") {
    update();
    return;
  }

  const reducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const doc = document as Document & {
    startViewTransition?: (callback: () => void) => unknown;
  };

  if (reducedMotion || typeof doc.startViewTransition !== "function") {
    update();
    return;
  }

  doc.startViewTransition(update);
}
