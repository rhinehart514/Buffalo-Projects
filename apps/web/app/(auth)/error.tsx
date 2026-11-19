"use client";

import { Empty } from "@/components/patterns/Empty";

interface AuthErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function AuthError({ error, reset }: AuthErrorProps) {
  return (
    <Empty
      variant="error"
      page
      error={error}
      onRetry={reset}
      title="Sign-in service unavailable"
      description="Authentication hit a snag. Please refresh and try again."
    />
  );
}
