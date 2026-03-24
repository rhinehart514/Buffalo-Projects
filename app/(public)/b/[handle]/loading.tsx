export default function BuilderProofLoading() {
  return (
    <div className="mx-auto px-6 md:px-12 lg:px-20 py-16 md:py-24 max-w-3xl space-y-12 animate-pulse">
      {/* Header skeleton */}
      <div>
        <div className="flex items-center gap-3 mb-4">
          <div className="h-5 w-24 rounded-full bg-muted" />
          <div className="h-5 w-16 rounded-full bg-muted" />
        </div>
        <div className="flex items-center gap-4">
          <div className="h-14 w-14 rounded-full bg-muted" />
          <div className="h-10 w-48 rounded bg-muted" />
        </div>
        <div className="mt-3 h-5 w-64 rounded bg-muted" />
        <div className="mt-2 h-4 w-40 rounded bg-muted" />
      </div>

      {/* Journey skeleton */}
      <div className="space-y-4">
        <div className="h-4 w-24 rounded bg-muted" />
        <div className="flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="flex-1 h-2 rounded-full bg-muted" />
          ))}
        </div>
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="rounded-xl border border-border bg-card p-5 space-y-3"
            >
              <div className="h-3 w-20 rounded bg-muted" />
              <div className="h-4 w-full rounded bg-muted" />
              <div className="h-4 w-3/4 rounded bg-muted" />
            </div>
          ))}
        </div>
      </div>

      {/* Tags skeleton */}
      <div className="flex flex-wrap gap-2">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-7 w-20 rounded-full bg-muted" />
        ))}
      </div>
    </div>
  );
}
