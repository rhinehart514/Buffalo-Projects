"use client";

import { Loader2, WifiOff } from "lucide-react";
import { useCallback, useState } from "react";

import { Button, Surface } from "@/components/ui-next";

/**
 * Offline fallback page. Served by the service worker when network is
 * unavailable and no cache exists.
 *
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
      className="relative flex min-h-screen items-center justify-center bg-background px-5 py-12"
    >
      <div className="relative w-full max-w-[440px]">
        <Surface variant="raised" radius="lg" padding="lg">
          <WifiOff
            aria-hidden
            className="mx-auto size-8 text-foreground-secondary"
            strokeWidth={1.5}
          />
          <h1 className="mt-5 text-center text-lg font-semibold text-foreground">
            You&apos;re offline.
          </h1>
          <p className="mt-2 text-center text-sm text-foreground-secondary">
            Buffalo Projects needs a connection. We&apos;ll pick up where you
            left off.
          </p>

          <Button
            type="button"
            variant="secondary"
            size="lg"
            onClick={handleRetry}
            disabled={retrying}
            aria-label="Try again"
            block
            className="mt-6"
            leftIcon={
              retrying ? (
                <Loader2 className="animate-spin" strokeWidth={1.5} />
              ) : undefined
            }
          >
            Try again
          </Button>
        </Surface>

        <p className="mt-4 text-center text-xs text-foreground-secondary">
          Buffalo Projects
        </p>
      </div>
    </main>
  );
}
