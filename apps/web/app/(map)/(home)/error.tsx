"use client";

import { Empty } from "@/components/patterns/Empty";

export default function HomeError({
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
      title="Couldn’t load Buffalo this week"
      description="Try again, or come back in a minute."
    />
  );
}
