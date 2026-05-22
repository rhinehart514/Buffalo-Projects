export default function PublicRoutesLoading() {
  return (
    <div
      className="flex min-h-screen items-center justify-center bg-background px-4"
      role="status"
      aria-live="polite"
      aria-label="Loading Buffalo Projects"
    >
      <div className="flex flex-col items-center gap-4">
        <div className="size-6 animate-spin rounded-full border-2 border-border border-t-foreground" />
        <p className="font-mono text-xs tracking-[0.3em] uppercase text-foreground-secondary">
          Loading Buffalo Projects
        </p>
      </div>
    </div>
  );
}
