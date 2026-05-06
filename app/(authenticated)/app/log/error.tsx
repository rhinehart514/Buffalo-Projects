"use client";

import { ErrorState } from "@/components/status/ErrorState";

interface LogErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function LogError({ error, reset }: LogErrorProps) {
  return (
    <ErrorState
      error={error}
      onRetry={reset}
      title="Couldn't load log"
      description="Something went wrong loading the work log."
    />
  );
}
