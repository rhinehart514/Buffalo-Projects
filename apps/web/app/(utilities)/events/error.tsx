"use client";

import { Empty } from "@/components/patterns/Empty";

export default function EventsError({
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
      title="Couldn’t load these events"
      description="The events are still there. Try again, or come back in a minute."
    />
  );
}
