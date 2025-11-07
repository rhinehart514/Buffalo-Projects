"use client";

import { ErrorState } from "@/components/status/ErrorState";

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  return (
    <html lang="en" className="bg-background">
      <body>
        <ErrorState
          error={error}
          onRetry={() => {
            reset();
          }}
          title="Something went wrong"
          description="Buffalo Projects ran into an unexpected issue. Let's try that again."
        />
      </body>
    </html>
  );
}
