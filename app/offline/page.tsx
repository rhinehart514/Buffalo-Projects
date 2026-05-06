"use client";

import { Loader2, WifiOff } from "lucide-react";
import { useCallback, useState } from "react";

/**
 * Offline fallback page. Served by the service worker when network is
 * unavailable and no cache exists.
 *
 * Spec: PAGES.md §3.9 — FocusShell, default microcopy variant.
 */
export default function OfflinePage() {
  const [retrying, setRetrying] = useState(false);

  const handleRetry = useCallback(() => {
    setRetrying(true);
    window.location.reload();
  }, []);

  return (
    <main
      role="main"
      className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-5 py-12"
    >
      {/* Ambient blue glow behind the card */}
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
        <div className="rounded-[20px] border border-glass-border bg-glass-fill p-8 shadow-[0_8px_40px_rgba(0,0,0,0.2),inset_0_1px_0_rgba(255,255,255,0.03)] backdrop-blur-surface">
          <WifiOff
            aria-hidden
            className="mx-auto h-8 w-8 text-foreground-secondary"
            strokeWidth={1.5}
          />
          <h1 className="mt-5 text-center text-lg font-semibold text-foreground">
            You&apos;re offline.
          </h1>
          <p className="mt-2 text-center text-sm text-foreground-secondary">
            Buffalo Projects needs a connection. We&apos;ll pick up where you
            left off.
          </p>

          <button
            type="button"
            onClick={handleRetry}
            disabled={retrying}
            aria-label="Try again"
            className="mt-6 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-glass-border bg-glass-fill-elevated text-sm font-medium text-foreground transition-colors hover:bg-glass-fill-strong disabled:opacity-60"
          >
            {retrying && (
              <Loader2
                className="h-4 w-4 animate-spin"
                strokeWidth={1.5}
                aria-hidden
              />
            )}
            Try again
          </button>
        </div>

        <p className="mt-4 text-center text-xs text-foreground-secondary">
          Buffalo Projects
        </p>
      </div>
    </main>
  );
}
