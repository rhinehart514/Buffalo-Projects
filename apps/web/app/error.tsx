"use client";

import { useEffect } from "react";

import { Button, ButtonLink } from "@/components/ui/Button";
import { Surface } from "@/components/ui/Surface";
import { AlertCircle } from "@/icons";
import { logger } from "@/utils/logger";

interface RootErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/**
 * Root Error Boundary for App Router.
 *
 * Never surfaces stack traces or error codes.
 *
 * @see https://nextjs.org/docs/app/api-reference/file-conventions/error
 */
export default function RootError({ error, reset }: RootErrorProps) {
  useEffect(() => {
    logger.error("Application error caught by error boundary:", {
      message: error.message,
      digest: error.digest,
      stack: error.stack,
      timestamp: new Date().toISOString(),
    });
  }, [error]);

  return (
    <main
      role="alert"
      aria-live="assertive"
      className="relative flex min-h-screen items-center justify-center bg-background px-5 py-12"
    >
      <div className="relative w-full max-w-[440px]">
        <Surface
          variant="raised"
          radius="lg"
          padding="lg"
          className="text-center"
        >
          <AlertCircle
            aria-hidden
            className="mx-auto size-6 text-destructive"
            strokeWidth={1.5}
          />
          <h1 className="mt-4 text-lg font-semibold text-foreground">
            Something broke.
          </h1>
          <p className="mt-2 text-[13px] text-foreground-secondary">
            This wasn&apos;t supposed to happen. You can try again or report it
            if it keeps breaking.
          </p>

          <div className="mt-6 flex flex-col gap-3">
            <Button
              type="button"
              variant="secondary"
              size="lg"
              onClick={() => {
                logger.info("User retrying after error", {
                  errorMessage: error.message,
                  digest: error.digest,
                });
                reset();
              }}
              className="w-full"
            >
              Retry
            </Button>
            <ButtonLink
              href="mailto:hi@buffaloprojects.com?subject=Error+Report"
              variant="ghost"
              size="lg"
              className="w-full"
            >
              Report this
            </ButtonLink>
          </div>
        </Surface>

        <p className="mt-4 text-center text-xs text-foreground-secondary">
          Buffalo Projects
        </p>
      </div>
    </main>
  );
}
