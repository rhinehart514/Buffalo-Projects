"use client";

import { ErrorState } from "@/components/status/ErrorState";

interface OpportunitiesErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function OpportunitiesError({
  error,
  reset,
}: OpportunitiesErrorProps) {
  return (
    <ErrorState
      error={error}
      onRetry={reset}
      title="Couldn't load opportunities"
      description="Something went wrong loading your opportunities."
    />
  );
}
