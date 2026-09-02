export default function PublicRoutesLoading() {
  return (
    <div
      className="flex min-h-screen items-center justify-center bg-background px-4"
      role="status"
      aria-live="polite"
      aria-label="Loading Buffalo Projects"
    >
      <div className="flex flex-col items-center gap-4">
        <div className="size-2 rounded-full bg-foreground-secondary" />
        <p className="eyebrow">Loading Buffalo Projects</p>
      </div>
    </div>
  );
}
