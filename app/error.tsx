"use client";

import { ErrorState } from "@/components/status/ErrorState";

interface RootErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function RootError({ error, reset }: RootErrorProps) {
  return (
    <ErrorState
      error={error}
      onRetry={() => {
        reset();
      }}
      title="We hit a snag"
      description="Buffalo Projects ran into an issue while loading. Let's try that again."
    />
  );
}
