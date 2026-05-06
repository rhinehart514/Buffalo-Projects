"use client";

import { ErrorState } from "@/components/status/ErrorState";

interface CohortErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function CohortError({ error, reset }: CohortErrorProps) {
  return (
    <ErrorState
      error={error}
      onRetry={reset}
      title="Couldn't load cohort"
      description="Something went wrong loading your cohort data."
    />
  );
}
