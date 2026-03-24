export default function SettingsLoading() {
  return (
    <div className="mx-auto max-w-2xl space-y-8 p-6 md:p-8 animate-pulse">
      <div className="h-8 w-32 rounded bg-muted" />
      {[1, 2, 3].map((i) => (
        <div
          key={i}
          className="space-y-4 rounded-xl border border-border bg-card p-6"
        >
          <div className="h-5 w-40 rounded bg-muted" />
          <div className="space-y-3">
            <div className="h-10 w-full rounded-lg bg-muted" />
            <div className="h-10 w-full rounded-lg bg-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}
