import { Skeleton } from "@/components/ui/Skeleton";

const ROWS = 6;

/**
 * The map's shape while it loads, beside the site's sidebar: the list panel
 * on the leading side and the quiet field where the map draws. No spinner.
 */
export default function Loading() {
  return (
    <div
      aria-busy="true"
      className="relative h-[calc(100dvh-var(--layout-nav-offset))] bg-canvas text-ink"
    >
      <p className="sr-only" role="status">
        Opening the Buffalo map
      </p>
      <div className="flex h-full flex-col gap-4 bg-card p-4 md:absolute md:inset-y-4 md:left-4 md:h-auto md:w-[min(560px,40vw)] md:rounded-menu md:p-6">
        <Skeleton className="h-10 w-full" />
        <Skeleton variant="title" className="h-9 w-56" />
        <Skeleton className="h-4 w-64" />
        <Skeleton className="h-12 w-full" />
        <div className="flex flex-col gap-2">
          {Array.from({ length: ROWS }, (_, index) => (
            <Skeleton key={index} variant="row" className="h-16" />
          ))}
        </div>
      </div>
    </div>
  );
}
