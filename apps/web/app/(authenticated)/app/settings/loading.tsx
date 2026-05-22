import { Card, Skeleton } from "@/components/ui-next";

export default function SettingsLoading() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8 p-6 md:p-8">
      <Skeleton className="h-8 w-32" />
      {[1, 2, 3].map((i) => (
        <Card key={i} padding="lg" className="flex flex-col gap-4">
          <Skeleton className="h-5 w-40 bg-background" />
          <div className="flex flex-col gap-3">
            <Skeleton className="h-10 bg-background" />
            <Skeleton className="h-10 bg-background" />
          </div>
        </Card>
      ))}
    </div>
  );
}
