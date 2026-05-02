"use client";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex items-center justify-center px-6 py-32">
      <div className="max-w-md text-center">
        <p className="text-[10px] font-mono uppercase tracking-wider text-destructive/70 mb-3">
          Error
        </p>
        <h1 className="text-2xl font-bold text-foreground">
          Something went wrong
        </h1>
        <p className="mt-3 text-sm text-foreground-secondary">
          {error.message ||
            "The dashboard couldn\u2019t load. Please try again."}
        </p>
        <button
          onClick={reset}
          className="mt-6 inline-block rounded-full bg-primary px-6 py-3 text-sm font-medium text-foreground hover:bg-primary-hover transition-all"
        >
          Try again
        </button>
      </div>
    </div>
  );
}
