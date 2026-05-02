export default function OpportunitiesLoading() {
  return (
    <div className="space-y-6 p-6 md:p-8 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="h-7 w-48 rounded bg-glass-fill-elevated" />
        <div className="h-9 w-32 rounded-full bg-glass-fill-elevated" />
      </div>
      <div className="flex gap-2">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-8 w-20 rounded-full bg-glass-fill-elevated"
          />
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div
            key={i}
            className="rounded-xl border border-glass-border bg-glass-fill p-5 space-y-3"
          >
            <div className="h-4 w-3/4 rounded bg-glass-fill-elevated" />
            <div className="h-3 w-1/2 rounded bg-glass-fill-elevated" />
            <div className="flex gap-2 pt-2">
              <div className="h-6 w-16 rounded-full bg-glass-fill-elevated" />
              <div className="h-6 w-16 rounded-full bg-glass-fill-elevated" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
