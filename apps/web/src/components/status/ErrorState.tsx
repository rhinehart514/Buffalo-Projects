"use client";

import { useEffect } from "react";

import { Button } from "@/components/ui-next";
import { AlertTriangle, RotateCcw } from "@/icons";
import { logger } from "@/utils/logger";

interface ErrorStateProps {
  error?: Error & { digest?: string };
  onRetry?: () => void;
  title?: string;
  description?: string;
}

export function ErrorState({
  error,
  onRetry,
  title = "Something went wrong",
  description = "We couldn't load this experience. Please try again in a moment.",
}: ErrorStateProps) {
  useEffect(() => {
    if (error) {
      logger.error("Route error boundary captured error", error);
    }
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-4 text-center text-foreground-secondary">
      <div className="flex size-12 items-center justify-center rounded-full border border-destructive/30 bg-destructive/10 text-destructive">
        <AlertTriangle className="size-5" aria-hidden />
      </div>
      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold text-foreground">{title}</h2>
        <p className="max-w-md text-sm text-foreground-secondary">
          {description}
        </p>
        {error?.digest ? (
          <p className="text-xs text-foreground-secondary/70">
            Error reference: {error.digest}
          </p>
        ) : null}
      </div>
      {onRetry ? (
        <Button
          onClick={() => {
            onRetry();
          }}
          className="rounded-full px-4 text-xs uppercase tracking-[0.24em]"
        >
          <RotateCcw className="mr-2 size-4" aria-hidden />
          Try again
        </Button>
      ) : null}
    </div>
  );
}
