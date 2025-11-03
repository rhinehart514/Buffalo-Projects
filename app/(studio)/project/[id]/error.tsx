"use client";

import { ErrorState } from "@/components/status/ErrorState";

interface WorkspaceErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function WorkspaceError({
  error,
  reset,
}: WorkspaceErrorProps) {
  return (
    <ErrorState
      error={error}
      onRetry={reset}
      title="Workspace unavailable"
      description="We couldn't load this workspace just yet. Give it another try."
    />
  );
}

