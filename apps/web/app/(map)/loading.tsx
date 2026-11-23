import { Skeleton } from "@/components/ui/Skeleton";

const ROWS = 6;

/**
 * The map's shape while it loads: the bar along the top, the list panel on
 * the leading side and the quiet field where the map draws. No spinner.
 */
export default function Loading() {
  return (
    <div
      aria-busy="true"
      className="flex h-dvh flex-col bg-[var(--bp-field)] text-[var(--bp-text)]"
    >
      <p className="sr-only" role="status">
        Opening the Buffalo map
      </p>
      <div className="flex h-24 flex-none items-start gap-6 pt-2 md:h-14 md:items-center md:pt-0 bg-[var(--bp-surface-raised)] px-4 md:px-6">
        <Skeleton className="size-8" />
        <Skeleton className="hidden h-4 w-72 md:block" />
        <Skeleton className="h-10 flex-1 md:mx-auto md:max-w-[560px]" />
        <Skeleton className="hidden h-4 w-32 md:block" />
      </div>
      <div className="relative min-h-0 flex-1">
        <div className="flex h-full flex-col gap-4 bg-[var(--bp-surface-raised)] p-4 md:absolute md:inset-y-4 md:left-4 md:h-auto md:w-[min(604px,44vw)] md:rounded-xl md:p-6 md:shadow-[var(--bp-shadow-control)]">
          <Skeleton className="h-4 w-44" />
          <Skeleton variant="title" className="h-9 w-56" />
          <Skeleton className="h-4 w-64" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-4 w-40" />
          <div className="flex flex-col gap-2">
            {Array.from({ length: ROWS }, (_, index) => (
              <Skeleton key={index} variant="row" className="h-16" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
