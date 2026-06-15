/**
 * FullPageLoader — the loading half of the async-state triad
 * (EmptyState / FullPageLoader+Skeleton / ErrorState).
 *
 * Tied to genuine blocking work only: a single deterministic spinner (`spin`
 * is reserved for real blocking loads — DESIGN.md / animations.ts), never a
 * decorative loop. Under prefers-reduced-motion the spinner holds static — the
 * global reduced-motion rule freezes the rotation, and we drop the ambiguity
 * by relying on it rather than an authored loop. Shares the triad's calm
 * typography: plain secondary body copy, not uppercase tracking.
 */

import { Loader2 } from "@/icons";

interface FullPageLoaderProps {
  message?: string;
  fullHeight?: boolean;
}

export function FullPageLoader({
  message = "Loading Buffalo Projects",
  fullHeight = true,
}: FullPageLoaderProps) {
  const containerClass = fullHeight ? "min-h-screen" : "min-h-[50vh]";

  return (
    <div
      className={`flex ${containerClass} flex-col items-center justify-center gap-3 bg-background px-4 text-foreground-secondary`}
      role="status"
      aria-live="polite"
    >
      <Loader2
        className="size-6 animate-spin text-foreground-secondary motion-reduce:animate-none"
        aria-hidden
      />
      <span className="text-[13px] leading-relaxed text-foreground-secondary">
        {message}
      </span>
    </div>
  );
}
