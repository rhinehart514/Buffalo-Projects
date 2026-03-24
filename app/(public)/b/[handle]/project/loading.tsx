export default function ProjectLoading() {
  return (
    <div className="mx-auto px-6 md:px-12 lg:px-20 py-16 md:py-24 max-w-3xl space-y-10">
      {/* Back link */}
      <div className="h-4 w-52 rounded bg-muted animate-pulse" />

      {/* ── Project header ───────────────────────────────────────── */}
      <div className="space-y-4">
        {/* Title */}
        <div className="h-7 w-64 rounded bg-muted animate-pulse" />

        {/* Description */}
        <div className="space-y-2">
          <div className="h-4 w-full rounded bg-muted animate-pulse" />
          <div className="h-4 w-3/4 rounded bg-muted animate-pulse" />
        </div>

        {/* Tags */}
        <div className="flex flex-wrap gap-2">
          <div className="h-6 w-16 rounded-full bg-muted animate-pulse" />
          <div className="h-6 w-20 rounded-full bg-muted animate-pulse" />
          <div className="h-6 w-14 rounded-full bg-muted animate-pulse" />
          <div className="h-6 w-18 rounded-full bg-muted animate-pulse" />
        </div>
      </div>

      {/* ── Live site section skeleton ────────────────────────────── */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="aspect-video bg-muted animate-pulse" />
        <div className="p-5 space-y-3">
          <div className="flex items-center gap-2">
            <div className="h-4 w-4 rounded-full bg-muted animate-pulse" />
            <div className="h-3 w-12 rounded bg-muted animate-pulse" />
          </div>
          <div className="flex items-center gap-4">
            <div className="h-4 w-20 rounded bg-muted animate-pulse" />
            <div className="h-4 w-28 rounded bg-muted animate-pulse" />
          </div>
        </div>
      </div>

      {/* ── Full story skeleton ───────────────────────────────────── */}
      <div className="space-y-5">
        <div className="h-3 w-24 rounded bg-muted animate-pulse" />

        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="rounded-xl border border-border bg-card p-5 space-y-4"
          >
            <div className="space-y-1">
              <div className="h-3 w-28 rounded bg-muted animate-pulse" />
              <div className="h-2 w-20 rounded bg-muted animate-pulse" />
            </div>
            <div className="space-y-1">
              <div className="h-2 w-12 rounded bg-muted animate-pulse" />
              <div className="h-4 w-full rounded bg-muted animate-pulse" />
            </div>
            <div className="space-y-1">
              <div className="h-2 w-12 rounded bg-muted animate-pulse" />
              <div className="h-4 w-3/4 rounded bg-muted animate-pulse" />
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <div className="h-2 w-16 rounded bg-muted animate-pulse" />
              <div className="h-5 w-24 rounded-full bg-muted animate-pulse" />
            </div>
          </div>
        ))}
      </div>

      {/* ── Built by skeleton ─────────────────────────────────────── */}
      <div className="space-y-3">
        <div className="h-3 w-16 rounded bg-muted animate-pulse" />
        <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-4">
          <div className="h-12 w-12 rounded-full bg-muted animate-pulse" />
          <div className="space-y-1">
            <div className="h-4 w-32 rounded bg-muted animate-pulse" />
            <div className="h-3 w-48 rounded bg-muted animate-pulse" />
          </div>
        </div>
      </div>
    </div>
  );
}
