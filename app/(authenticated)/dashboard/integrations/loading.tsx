export default function IntegrationsLoading() {
  return (
    <div className="mx-auto max-w-2xl space-y-6 p-6 md:p-8 animate-pulse">
      <div className="h-8 w-40 rounded bg-glass-fill-elevated" />
      <div className="h-4 w-72 rounded bg-glass-fill-elevated" />

      <div className="space-y-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="flex items-center justify-between rounded-xl border border-glass-border bg-glass-fill p-5"
          >
            <div className="flex items-center gap-4">
              <div className="h-10 w-10 rounded-lg bg-glass-fill-elevated" />
              <div className="space-y-2">
                <div className="h-5 w-24 rounded bg-glass-fill-elevated" />
                <div className="h-3 w-40 rounded bg-glass-fill-elevated" />
              </div>
            </div>
            <div className="h-9 w-24 rounded-lg bg-glass-fill-elevated" />
          </div>
        ))}
      </div>
    </div>
  );
}
