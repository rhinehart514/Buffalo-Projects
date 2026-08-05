/**
 * FullPageLoader — the loading half of the async-state triad
 * (EmptyState / FullPageLoader+Skeleton / ErrorState).
 *
 * Loading is communicated with direct status copy and a static glyph, avoiding
 * a continuously repainting spinner. Shares the triad's calm typography:
 * plain secondary body copy, not uppercase tracking.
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
      <Loader2 className="size-6 text-foreground-secondary" aria-hidden />
      <span className="text-[13px] leading-relaxed text-foreground-secondary">
        {message}
      </span>
    </div>
  );
}
