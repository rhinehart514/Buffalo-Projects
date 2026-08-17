import { Skeleton } from "@/components/ui/Skeleton";

/**
 * Loading skeleton for the public record. Mirrors the real bento topology
 * (max-w-[1100px], identity row + a span-4 featured tile + a couple of square
 * tiles + the toggle) so the WOW surface morphs into place instead of
 * hard-cutting width and layout on first paint.
 */
export default function BuilderProofLoading() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading record"
      className="mx-auto flex max-w-[1100px] flex-col gap-10 px-6 pb-14 pt-6 sm:pb-20 sm:pt-8 md:gap-12 md:px-8 md:pt-10"
    >
      {/* Record / Agent-view toggle placeholder (top-right). */}
      <div className="flex justify-end">
        <Skeleton className="h-11 w-44 rounded-full" />
      </div>

      {/* Identity row — avatar + display-scale name. */}
      <div className="flex items-start gap-4 sm:gap-5">
        <Skeleton variant="avatar" className="size-16" />
        <div className="flex flex-1 flex-col gap-3">
          <Skeleton className="h-8 w-64 max-w-full" />
          <Skeleton className="h-4 w-80 max-w-full" />
          <div className="flex gap-1.5">
            <Skeleton className="h-5 w-16 rounded-full" />
            <Skeleton className="h-5 w-20 rounded-full" />
            <Skeleton className="h-5 w-14 rounded-full" />
          </div>
        </div>
      </div>

      {/* The monumental focal — a span-4 tall tile placeholder. */}
      <Skeleton className="h-[22rem] rounded-[1.25rem]" />

      {/* The quiet wall — bento of square + wide tiles. */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-5">
        <Skeleton className="col-span-2 h-[10.5rem] rounded-[1.25rem]" />
        <Skeleton className="h-[10.5rem] rounded-[1.25rem]" />
        <Skeleton className="h-[10.5rem] rounded-[1.25rem]" />
        <Skeleton className="col-span-2 h-[10.5rem] rounded-[1.25rem]" />
      </div>

      <span className="sr-only">Loading the record…</span>
    </div>
  );
}
