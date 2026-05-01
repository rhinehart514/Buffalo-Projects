"use client";

import { AlertCircle } from "lucide-react";
import { useEffect } from "react";

import { logger } from "@/utils/logger";

interface RootErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/**
 * Root Error Boundary for App Router.
 *
 * Spec: PAGES.md §3.9 — FocusShell, default microcopy variant.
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
      className="relative flex min-h-screen items-center justify-center overflow-hidden bg-glass-fill px-5 py-12"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 h-[500px] w-[500px] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(59,130,246,0.18) 0%, transparent 70%)",
          opacity: 0.35,
        }}
      />

      <div className="relative w-full max-w-[440px]">
        <div className="rounded-[20px] border border-glass-border bg-glass-fill p-8 text-center shadow-[0_8px_40px_rgba(0,0,0,0.2),inset_0_1px_0_rgba(255,255,255,0.03)] backdrop-blur-surface">
          <AlertCircle
            aria-hidden
            className="mx-auto h-6 w-6 text-destructive"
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
            <button
              type="button"
              onClick={() => {
                logger.info("User retrying after error", {
                  errorMessage: error.message,
                  digest: error.digest,
                });
                reset();
              }}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-glass-border bg-glass-fill-elevated px-5 text-sm font-medium text-foreground transition-colors hover:bg-glass-fill-strong"
            >
              Retry
            </button>
            <a
              href="mailto:rhinehart514@gmail.com?subject=Error+Report"
              className="inline-flex h-10 items-center justify-center rounded-xl text-sm font-medium text-foreground-secondary transition-colors hover:text-foreground"
            >
              Report this
            </a>
          </div>
        </div>

        <p className="mt-4 text-center text-xs text-foreground-secondary">
          Buffalo Projects
        </p>
      </div>
    </main>
  );
}
