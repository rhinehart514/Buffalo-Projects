"use client";

import { Empty } from "@/components/patterns/Empty";

export default function ProfileError({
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
      title="Couldn’t load this page"
      description="Nothing was lost. Try again, or come back in a minute."
    />
  );
}
