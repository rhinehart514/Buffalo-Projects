"use client";

import { AlertCircle } from "lucide-react";
import { useEffect } from "react";

import { logger } from "@/utils/logger";

interface IntegrationsErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function IntegrationsError({
  error,
  reset,
}: IntegrationsErrorProps) {
  useEffect(() => {
    logger.error("Integrations error:", {
      message: error.message,
      digest: error.digest,
      stack: error.stack,
    });
  }, [error]);

  return (
    <div className="flex min-h-[50vh] items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-[20px] border border-glass-border bg-glass-fill p-8 text-center backdrop-blur-surface">
        <AlertCircle
          className="mx-auto h-6 w-6 text-destructive"
          strokeWidth={1.5}
        />
        <h2 className="mt-4 text-lg font-semibold text-foreground">
          Couldn&apos;t load integrations
        </h2>
        <p className="mt-2 text-[13px] text-foreground-secondary">
          Something went wrong loading your integrations.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-6 inline-flex h-10 w-full items-center justify-center rounded-xl border border-glass-border bg-glass-fill-elevated px-5 text-sm font-medium text-foreground transition-colors hover:bg-glass-fill-strong"
        >
          Retry
        </button>
      </div>
    </div>
  );
}
