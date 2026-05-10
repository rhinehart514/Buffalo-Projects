"use client";

import { ErrorState } from "@/components/status/ErrorState";

interface SourcesErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function SourcesError({ error, reset }: SourcesErrorProps) {
  return (
    <ErrorState
      error={error}
      onRetry={reset}
      title="Couldn't load sources"
      description="Something went wrong loading your work sources."
    />
  );
}
