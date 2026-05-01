export default function SettingsLoading() {
  return (
    <div className="mx-auto max-w-2xl space-y-8 p-6 md:p-8 animate-pulse">
      <div className="h-8 w-32 rounded bg-glass-fill-elevated" />
      {[1, 2, 3].map((i) => (
        <div
          key={i}
          className="space-y-4 rounded-xl border border-glass-border bg-glass-fill p-6"
        >
          <div className="h-5 w-40 rounded bg-glass-fill-elevated" />
          <div className="space-y-3">
            <div className="h-10 w-full rounded-lg bg-glass-fill-elevated" />
            <div className="h-10 w-full rounded-lg bg-glass-fill-elevated" />
          </div>
        </div>
      ))}
    </div>
  );
}
