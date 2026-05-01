export default function LogLoading() {
  return (
    <div className="mx-auto max-w-2xl space-y-6 p-6 md:p-8 animate-pulse">
      <div className="h-8 w-40 rounded bg-glass-fill-elevated" />

      <div className="rounded-xl border border-glass-border bg-glass-fill p-6 space-y-4">
        <div className="h-5 w-24 rounded bg-glass-fill-elevated" />
        <div className="h-10 w-full rounded-lg bg-glass-fill-elevated" />

        <div className="h-5 w-32 rounded bg-glass-fill-elevated" />
        <div className="h-24 w-full rounded-lg bg-glass-fill-elevated" />

        <div className="h-5 w-28 rounded bg-glass-fill-elevated" />
        <div className="h-10 w-full rounded-lg bg-glass-fill-elevated" />
      </div>

      <div className="h-11 w-full rounded-xl bg-glass-fill-elevated" />
    </div>
  );
}
