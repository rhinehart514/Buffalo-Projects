"use client";

import { ErrorState } from "@/components/status/ErrorState";

interface GroupsErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function GroupsError({ error, reset }: GroupsErrorProps) {
  return (
    <ErrorState
      error={error}
      onRetry={reset}
      title="Groups failed to load"
      description="We couldn't retrieve your group data. Please try again."
    />
  );
}

