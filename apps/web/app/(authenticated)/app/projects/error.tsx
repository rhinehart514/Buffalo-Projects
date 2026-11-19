"use client";

import { Empty } from "@/components/patterns/Empty";

interface ProjectsErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function ProjectsError({ error, reset }: ProjectsErrorProps) {
  return (
    <Empty
      variant="error"
      page
      error={error}
      onRetry={reset}
      title="Couldn't load projects"
      description="Something went wrong loading your projects."
    />
  );
}
