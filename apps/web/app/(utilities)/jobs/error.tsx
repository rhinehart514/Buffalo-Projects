"use client";

import { Empty } from "@/components/patterns/Empty";

export default function JobsError({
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
      title="Couldn’t load these jobs"
      description="The listings are still there. Try again, or come back in a minute."
    />
  );
}
