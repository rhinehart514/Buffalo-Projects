import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";

export default function ProjectsLoading() {
  return (
    <div
      role="status"
      aria-label="Loading projects"
      className="flex flex-col gap-6 bg-background p-4 font-sans text-foreground sm:p-6 md:p-8"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-3">
          <Skeleton className="h-3 w-20 rounded-full" />
          <Skeleton className="h-8 w-72 max-w-full rounded-card" />
          <Skeleton className="h-4 w-[28rem] max-w-full" />
        </div>
        <Skeleton className="h-11 w-32 rounded-input" />
      </div>

      <div className="flex gap-2 overflow-hidden">
        {[120, 150, 120, 145, 90].map((width, i) => (
          <Skeleton
            key={i}
            className="h-8 shrink-0 rounded-full border border-border"
            style={{ width }}
          />
        ))}
      </div>

      <Card padding="none" aria-busy="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="grid gap-4 border-b border-border p-4 last:border-b-0 md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
          >
            <div className="flex min-w-0 flex-col gap-3">
              <div className="flex items-center gap-3">
                <Skeleton className="size-10 rounded-input" />
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <Skeleton className="h-4 w-56 max-w-full" />
                  <Skeleton className="h-3 w-[34rem] max-w-full" />
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pl-0 md:pl-[52px]">
                <Skeleton className="h-6 w-24 rounded-full" />
                <Skeleton className="h-6 w-28 rounded-full" />
                <Skeleton className="h-6 w-20 rounded-full" />
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 md:justify-end">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="size-8 rounded-input" />
            </div>
          </div>
        ))}
      </Card>
    </div>
  );
}
