import { Skeleton } from "@/components/ui/Skeleton";

const ROWS = 5;

/**
 * Public pages differ, so the wait is a quiet page shape under the nav the
 * layout already shows: a heading, a lead and one plate of rows. It holds a
 * full screen, so the footer never shows mid-page and then drops away.
 */
export default function Loading() {
  return (
    <div
      aria-busy="true"
      className="flex min-h-svh flex-col gap-6 px-4 py-10 md:px-10 lg:px-16"
    >
      <p className="sr-only" role="status">
        Loading Buffalo Projects
      </p>
      <Skeleton className="h-4 w-32" />
      <Skeleton variant="title" className="h-10 w-[min(100%,28rem)]" />
      <Skeleton className="h-4 w-[min(100%,36rem)]" />
      <div className="mt-4 flex flex-col gap-2 rounded-menu bg-card p-2 shadow-[0 0 transparent]">
        {Array.from({ length: ROWS }, (_, index) => (
          <Skeleton key={index} variant="row" />
        ))}
      </div>
    </div>
  );
}
