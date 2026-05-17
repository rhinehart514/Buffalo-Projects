export default function ProjectsLoading() {
  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6 md:p-8 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="h-8 w-32 rounded bg-glass-fill-elevated" />
        <div className="h-10 w-32 rounded-xl bg-glass-fill-elevated" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div
            key={i}
            className="rounded-xl border border-glass-border bg-glass-fill p-5"
          >
            <div className="h-32 w-full rounded-lg bg-glass-fill-elevated" />
            <div className="mt-4 h-5 w-3/4 rounded bg-glass-fill-elevated" />
            <div className="mt-2 h-4 w-full rounded bg-glass-fill-elevated" />
            <div className="mt-4 flex gap-2">
              <div className="h-6 w-16 rounded-full bg-glass-fill-elevated" />
              <div className="h-6 w-16 rounded-full bg-glass-fill-elevated" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
