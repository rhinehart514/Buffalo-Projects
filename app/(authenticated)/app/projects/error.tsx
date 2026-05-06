"use client";

import { ErrorState } from "@/components/status/ErrorState";

interface ProjectsErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function ProjectsError({ error, reset }: ProjectsErrorProps) {
  return (
    <ErrorState
      error={error}
      onRetry={reset}
      title="Couldn't load projects"
      description="Something went wrong loading your projects."
    />
  );
}
