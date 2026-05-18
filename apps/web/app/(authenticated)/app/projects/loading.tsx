export default function ProjectsLoading() {
  return (
    <div className="animate-pulse space-y-6 p-6 md:p-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-3">
          <div className="h-3 w-20 rounded-full bg-glass-fill" />
          <div className="h-8 w-72 max-w-full rounded-lg bg-surface-elevated" />
          <div className="h-4 w-[28rem] max-w-full rounded bg-glass-fill" />
        </div>
        <div className="h-11 w-32 rounded-input bg-surface-elevated" />
      </div>

      <div className="flex gap-2 overflow-hidden">
        {[120, 150, 120, 145, 90].map((width, i) => (
          <div
            key={i}
            className="h-8 shrink-0 rounded-full border border-glass-border bg-glass-fill"
            style={{ width }}
          />
        ))}
      </div>

      <div className="overflow-hidden rounded-card border border-glass-border bg-background">
        {[0, 1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="grid gap-4 border-b border-glass-border p-4 last:border-b-0 md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
          >
            <div className="min-w-0 space-y-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-input bg-surface-elevated" />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="h-4 w-56 max-w-full rounded bg-surface-elevated" />
                  <div className="h-3 w-[34rem] max-w-full rounded bg-glass-fill" />
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pl-0 md:pl-[52px]">
                <div className="h-6 w-24 rounded-full bg-glass-fill" />
                <div className="h-6 w-28 rounded-full bg-glass-fill" />
                <div className="h-6 w-20 rounded-full bg-glass-fill" />
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 md:justify-end">
              <div className="h-4 w-28 rounded bg-glass-fill" />
              <div className="h-8 w-8 rounded-input bg-surface-elevated" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
