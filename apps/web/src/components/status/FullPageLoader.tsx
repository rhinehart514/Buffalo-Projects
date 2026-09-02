/**
 * FullPageLoader — the loading half of the async-state triad
 * (EmptyState / FullPageLoader+Skeleton / ErrorState).
 *
 * Loading is communicated with direct status copy and a static glyph, avoiding
 * a continuously repainting spinner. Shares the triad's calm typography:
 * plain secondary body copy, not uppercase tracking.
 */

import { CircleDashed } from "@/icons";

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
      data-slot="full-page-loader"
      data-size={fullHeight ? "full" : "section"}
      className={`flex ${containerClass} items-center justify-center bg-background px-5 text-foreground-secondary`}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="flex w-full max-w-sm items-center gap-3 border-t border-border pt-4">
        <CircleDashed
          className="size-4 shrink-0 text-foreground-tertiary"
          aria-hidden
        />
        <span className="text-[13px] leading-relaxed">{message}</span>
      </div>
    </div>
  );
}
