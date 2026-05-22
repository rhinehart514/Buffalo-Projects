import { Card, Skeleton } from "@/components/ui-next";

export default function BuilderProofLoading() {
  return (
    <div
      role="status"
      aria-label="Loading proof page"
      className="mx-auto flex max-w-3xl flex-col gap-10 px-6 py-16 md:px-12 md:py-24 lg:px-20"
    >
      <Skeleton className="h-4 w-20" />

      <div className="flex flex-col gap-4">
        <Skeleton variant="avatar" className="size-20" />
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-64" />

        <div className="flex flex-wrap items-center gap-2">
          <Skeleton className="h-5 w-32 rounded-full" />
          <Skeleton className="h-5 w-16 rounded-full" />
          <Skeleton className="h-3 w-20" />
        </div>

        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-6 w-16 rounded-full" />
          <Skeleton className="h-6 w-20 rounded-full" />
          <Skeleton className="h-6 w-14 rounded-full" />
        </div>

        <div className="flex items-center gap-3">
          <Skeleton className="h-10 w-40 rounded-full" />
          <Skeleton variant="avatar" />
          <Skeleton variant="avatar" />
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between mb-4">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-3 w-28" />
        </div>

        <Skeleton className="h-24 rounded-card" />

        {[1, 2, 3].map((i) => (
          <Card
            key={i}
            variant="minimal"
            padding="sm"
            radius="lg"
            className="mb-3 flex flex-col gap-3 bg-background"
          >
            <div className="flex flex-col gap-1">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-2 w-24" />
            </div>
            <div className="flex flex-col gap-1">
              <Skeleton className="h-2 w-12" />
              <Skeleton className="h-4" />
            </div>
            <div className="flex flex-col gap-1">
              <Skeleton className="h-2 w-12" />
              <Skeleton className="h-4 w-3/4" />
            </div>
          </Card>
        ))}
      </div>

      <div className="flex flex-col gap-3">
        <Skeleton className="h-3 w-16" />
        <Card
          variant="minimal"
          padding="sm"
          radius="lg"
          className="flex flex-col gap-2 bg-background"
        >
          <Skeleton className="h-4" />
          <Skeleton className="h-3 w-32" />
        </Card>
      </div>

      <div className="flex flex-col gap-3">
        <Skeleton className="h-3 w-36" />
        <Card
          variant="minimal"
          padding="sm"
          radius="lg"
          className="bg-background"
        >
          <Skeleton className="h-4 w-48" />
          <Skeleton className="mt-1 h-3 w-24" />
        </Card>
      </div>
    </div>
  );
}
