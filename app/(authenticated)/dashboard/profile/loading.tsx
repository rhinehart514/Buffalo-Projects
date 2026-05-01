export default function ProfileLoading() {
  return (
    <div className="mx-auto max-w-2xl space-y-8 p-6 md:p-8 animate-pulse">
      <div className="flex items-center gap-4">
        <div className="h-20 w-20 rounded-full bg-glass-fill-elevated" />
        <div className="space-y-2">
          <div className="h-6 w-40 rounded bg-glass-fill-elevated" />
          <div className="h-4 w-24 rounded bg-glass-fill-elevated" />
        </div>
      </div>

      {[1, 2].map((i) => (
        <div
          key={i}
          className="space-y-4 rounded-xl border border-glass-border bg-glass-fill p-6"
        >
          <div className="h-5 w-32 rounded bg-glass-fill-elevated" />
          <div className="space-y-3">
            <div className="h-10 w-full rounded-lg bg-glass-fill-elevated" />
            <div className="h-10 w-full rounded-lg bg-glass-fill-elevated" />
          </div>
        </div>
      ))}
    </div>
  );
}
