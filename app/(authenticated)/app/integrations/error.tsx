"use client";

import { ErrorState } from "@/components/status/ErrorState";

interface IntegrationsErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function IntegrationsError({
  error,
  reset,
}: IntegrationsErrorProps) {
  return (
    <ErrorState
      error={error}
      onRetry={reset}
      title="Couldn't load integrations"
      description="Something went wrong loading your integrations."
    />
  );
}
