export default function ProgramLoading() {
  return (
    <div className="mx-auto max-w-4xl px-6 py-16 md:px-12 animate-pulse">
      <div className="space-y-4">
        <div className="h-10 w-64 rounded bg-muted" />
        <div className="h-4 w-96 rounded bg-muted" />
      </div>
      <div className="mt-8 flex gap-3">
        <div className="h-10 w-36 rounded-full bg-muted" />
        <div className="h-10 w-36 rounded-full bg-muted" />
      </div>
      <div className="mt-10 space-y-4">
        {[1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className="rounded-xl border border-border bg-card p-6 space-y-3"
          >
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 rounded-full bg-muted" />
              <div className="h-5 w-48 rounded bg-muted" />
            </div>
            <div className="h-4 w-full rounded bg-muted" />
            <div className="h-4 w-3/4 rounded bg-muted" />
          </div>
        ))}
      </div>
    </div>
  );
}
