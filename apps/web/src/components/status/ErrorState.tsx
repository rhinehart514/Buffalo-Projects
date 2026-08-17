/**
 * ErrorState — full-page route error boundary surface.
 *
 * Part of the async-state triad (EmptyState / Skeleton+FullPageLoader /
 * ErrorState). Shares the triad's rhythm: the authored `enter` motion arrives
 * once and settles (opacity-only under reduced motion), the same destructive
 * icon-circle treatment as `EmptyState`'s error variant, and a real retry path
 * rendered with the canonical destructive Button — no custom pill styling.
 */

"use client";

import { m, useReducedMotion } from "framer-motion";
import { useEffect } from "react";

import { Button } from "@/components/ui/Button";
import { AlertTriangle, RotateCcw } from "@/icons";
import { enter } from "@/lib/animations";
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
  description = "We couldn't load this. Try again in a moment.",
}: ErrorStateProps) {
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    if (error) {
      logger.error("Route error boundary captured error", error);
    }
  }, [error]);

  return (
    <m.div
      className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-4 text-center"
      role="alert"
      variants={enter.resolve(prefersReduced ?? false)}
      initial="initial"
      animate="animate"
    >
      <div className="flex size-11 items-center justify-center rounded-full border border-destructive/30 bg-background text-destructive">
        <AlertTriangle className="size-5" aria-hidden />
      </div>
      <div className="flex flex-col gap-1.5">
        <h2 className="text-[15px] font-semibold text-foreground">{title}</h2>
        <p className="max-w-md text-[13px] leading-relaxed text-foreground-secondary">
          {description}
        </p>
        {error?.digest ? (
          <p className="mt-1 text-xs text-foreground-secondary/70">
            Error reference: {error.digest}
          </p>
        ) : null}
      </div>
      {onRetry ? (
        <Button
          variant="destructive"
          size="sm"
          onClick={() => {
            onRetry();
          }}
          leftIcon={<RotateCcw aria-hidden />}
        >
          Try again
        </Button>
      ) : null}
    </m.div>
  );
}
