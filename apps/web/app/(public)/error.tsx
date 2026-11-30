"use client";

import { Button } from "@/components/ui/Button";
import { Plate } from "@/components/ui/Plate";

interface PublicErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function PublicError({
  error: _error,
  reset,
}: PublicErrorProps) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-canvas px-6 py-12 md:px-12 lg:px-20">
      <Plate variant="raised" radius="lg" padding="lg" className="max-w-lg">
        <p className="eyebrow">Error</p>
        <h1 className="mt-4 text-page md:text-page font-medium tracking-display text-ink">
          We couldn&rsquo;t load this page.
        </h1>
        <p className="mt-4 text-body leading-body text-ink-2">
          Try again, or refresh later.
        </p>
        <Button
          type="button"
          variant="primary"
          size="lg"
          onClick={reset}
          className="mt-8"
        >
          Try again
        </Button>
      </Plate>
    </div>
  );
}
