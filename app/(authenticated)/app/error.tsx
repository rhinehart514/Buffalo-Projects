"use client";

import { ErrorState } from "@/components/status/ErrorState";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ErrorState
      error={error}
      onRetry={reset}
      title="Something went wrong"
      description={
        error.message || "The dashboard couldn't load. Please try again."
      }
    />
  );
}
