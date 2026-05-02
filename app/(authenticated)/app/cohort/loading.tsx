export default function CohortLoading() {
  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6 md:p-8 animate-pulse">
      <div className="h-8 w-48 rounded bg-glass-fill-elevated" />
      <div className="h-4 w-64 rounded bg-glass-fill-elevated" />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="rounded-xl border border-glass-border bg-glass-fill p-5"
          >
            <div className="h-5 w-24 rounded bg-glass-fill-elevated" />
            <div className="mt-3 h-8 w-16 rounded bg-glass-fill-elevated" />
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-glass-border bg-glass-fill p-6">
        <div className="h-5 w-32 rounded bg-glass-fill-elevated" />
        <div className="mt-4 space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-glass-fill-elevated" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-32 rounded bg-glass-fill-elevated" />
                <div className="h-3 w-48 rounded bg-glass-fill-elevated" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
