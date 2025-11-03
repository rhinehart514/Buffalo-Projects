"use client";

import { ErrorState } from "@/components/status/ErrorState";

interface MentorErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function MentorError({ error, reset }: MentorErrorProps) {
  return (
    <ErrorState
      error={error}
      onRetry={reset}
      title="Mentor feed unavailable"
      description="We couldn't load the mentor feed right now. Please refresh."
    />
  );
}

