"use client";

import { Empty } from "@/components/patterns/Empty";

export default function LinkError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <Empty
      variant="error"
      page
      error={error}
      onRetry={retry}
      title="Couldn’t open this link"
      description="The link may still work. Try again, or ask whoever sent it for a new one."
    />
  );
}
