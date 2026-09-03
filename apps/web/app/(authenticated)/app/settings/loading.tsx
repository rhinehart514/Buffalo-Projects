import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";

export default function SettingsLoading() {
  return (
    <div
      role="status"
      aria-label="Loading settings"
      className="mx-auto flex max-w-2xl flex-col gap-8 bg-background p-4 font-sans text-foreground sm:p-6 md:p-8"
    >
      <div className="flex flex-col gap-2">
        <Skeleton className="h-3 w-16 rounded-full" />
        <Skeleton variant="title" className="w-40" />
      </div>
      {[1, 2, 3].map((i) => (
        <Card key={i} padding="lg" className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-64 max-w-full" />
          </div>
          <div className="flex flex-col gap-3">
            <Skeleton className="h-10" />
            <Skeleton className="h-10" />
          </div>
        </Card>
      ))}
    </div>
  );
}
