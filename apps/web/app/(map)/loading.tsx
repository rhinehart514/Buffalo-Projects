/** The Map keeps its winter field while route data and WebGL initialize. */
export default function MapLoading() {
  return (
    <div
      className="bp-system grid min-h-dvh overflow-hidden bg-[var(--bp-field-secondary)] text-[var(--bp-text)] md:grid-cols-[minmax(20rem,28rem)_1fr]"
      role="status"
      aria-live="polite"
      aria-label="Opening the Buffalo map"
    >
      <div className="border-r border-[var(--bp-border)] bg-[var(--bp-surface-translucent-strong)] p-4 md:p-5">
        <div data-bp-enter className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="grid size-8 place-items-center rounded-[10px] bg-[var(--bp-blue)] text-sm font-bold text-[var(--bp-on-signal)]"
          >
            BP
          </span>
          <span className="text-[12px] font-semibold tracking-[0.08em]">
            BUFFALO PROJECTS
          </span>
        </div>

        <div data-bp-enter className="mt-14 [--bp-enter-delay:60ms]">
          <div className="h-14 rounded-full border border-[var(--bp-border)] bg-[var(--bp-surface-raised)]" />
          <div className="mt-8 h-px bg-[var(--bp-border)]" />
          <p className="mt-7 text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--bp-signal-ink)]">
            Buffalo &amp; Western New York
          </p>
          <h1 className="mt-3 text-[26px] font-semibold tracking-[-0.035em]">
            Opening the local field.
          </h1>
          <p className="mt-2 max-w-[34ch] text-[13px] leading-6 text-[var(--bp-text-muted)]">
            Jobs, events, places, and the complete results list are settling
            into view.
          </p>
        </div>
      </div>

      <div className="relative hidden min-h-[28rem] place-items-center md:grid">
        <div
          data-bp-enter
          className="rounded-[1.25rem] border border-[var(--bp-border)] bg-[var(--bp-surface-translucent)] px-7 py-5 text-center shadow-[var(--bp-shadow-floating)] [--bp-enter-delay:120ms]"
        >
          <span
            aria-hidden="true"
            className="mx-auto block size-2 rounded-full bg-[var(--bp-blue)]"
          />
          <p className="mt-3 text-[12px] font-medium">Preparing the Map</p>
        </div>
      </div>
    </div>
  );
}
