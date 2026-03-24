export default function BuilderProofLoading() {
  return (
    <div className="mx-auto px-6 md:px-12 lg:px-20 py-16 md:py-24 max-w-3xl space-y-10">
      {/* Back link */}
      <div className="h-4 w-20 rounded bg-muted animate-pulse" />

      {/* ── Identity section ─────────────────────────────────────── */}
      <div className="space-y-4">
        {/* Avatar */}
        <div className="h-20 w-20 rounded-full bg-muted animate-pulse" />

        {/* Name */}
        <div className="h-7 w-48 rounded bg-muted animate-pulse" />

        {/* One-liner */}
        <div className="h-4 w-64 rounded bg-muted animate-pulse" />

        {/* Badges + activity */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="h-5 w-32 rounded-full bg-muted animate-pulse" />
          <div className="h-5 w-16 rounded-full bg-muted animate-pulse" />
          <div className="h-3 w-20 rounded bg-muted animate-pulse" />
        </div>

        {/* Tags */}
        <div className="flex flex-wrap gap-2">
          <div className="h-6 w-16 rounded-full bg-muted animate-pulse" />
          <div className="h-6 w-20 rounded-full bg-muted animate-pulse" />
          <div className="h-6 w-14 rounded-full bg-muted animate-pulse" />
        </div>

        {/* CTA + share buttons */}
        <div className="flex items-center gap-3">
          <div className="h-10 w-40 rounded-full bg-muted animate-pulse" />
          <div className="h-10 w-10 rounded-full bg-muted animate-pulse" />
          <div className="h-10 w-10 rounded-full bg-muted animate-pulse" />
        </div>
      </div>

      {/* ── Journey section ──────────────────────────────────────── */}
      <div className="space-y-4">
        <div className="flex items-center justify-between mb-4">
          <div className="h-3 w-24 rounded bg-muted animate-pulse" />
          <div className="h-3 w-28 rounded bg-muted animate-pulse" />
        </div>

        {/* Activity heatmap skeleton */}
        <div className="h-24 w-full rounded-lg bg-muted animate-pulse" />

        {/* Milestone cards (3 placeholders) */}
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="rounded-lg border border-border bg-card p-4 mb-3 space-y-3"
          >
            <div className="space-y-1">
              <div className="h-3 w-20 rounded bg-muted animate-pulse" />
              <div className="h-2 w-24 rounded bg-muted animate-pulse" />
            </div>
            <div className="space-y-1">
              <div className="h-2 w-12 rounded bg-muted animate-pulse" />
              <div className="h-4 w-full rounded bg-muted animate-pulse" />
            </div>
            <div className="space-y-1">
              <div className="h-2 w-12 rounded bg-muted animate-pulse" />
              <div className="h-4 w-3/4 rounded bg-muted animate-pulse" />
            </div>
          </div>
        ))}
      </div>

      {/* ── Vouches skeleton ─────────────────────────────────────── */}
      <div className="space-y-3">
        <div className="h-3 w-16 rounded bg-muted animate-pulse" />
        <div className="rounded-lg border border-border bg-card px-4 py-3 space-y-2">
          <div className="h-4 w-full rounded bg-muted animate-pulse" />
          <div className="h-3 w-32 rounded bg-muted animate-pulse" />
        </div>
      </div>

      {/* ── Matched opportunities skeleton ───────────────────────── */}
      <div className="space-y-3">
        <div className="h-3 w-36 rounded bg-muted animate-pulse" />
        <div className="rounded-lg border border-border bg-card px-4 py-3">
          <div className="h-4 w-48 rounded bg-muted animate-pulse" />
          <div className="mt-1 h-3 w-24 rounded bg-muted animate-pulse" />
        </div>
      </div>
    </div>
  );
}
