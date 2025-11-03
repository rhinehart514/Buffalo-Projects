import { Skeleton } from "@/components/ui/Skeleton";

export default function WorkspaceLoading() {
  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col gap-4 rounded-3xl border border-white/10 bg-white/5 p-6">
          <Skeleton className="h-6 w-48 rounded bg-white/10" />
          <Skeleton className="h-4 w-64 rounded bg-white/10" />
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton
                key={`tab-${index}`}
                className="h-9 w-24 rounded-full bg-white/10"
              />
            ))}
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton
              key={`canvas-${index}`}
              className="h-56 w-full rounded-3xl bg-white/5"
            />
          ))}
        </div>
      </div>
    </div>
  );
}

