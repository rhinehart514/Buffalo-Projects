"use client";

import { Button } from "@/components/ui/Button";
import { Surface } from "@/components/ui/Surface";

interface PublicErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function PublicError({
  error: _error,
  reset,
}: PublicErrorProps) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6 py-12 md:px-12 lg:px-20">
      <Surface variant="raised" radius="lg" padding="lg" className="max-w-lg">
        <p className="font-mono text-xs tracking-[0.3em] uppercase text-foreground-secondary">
          Error
        </p>
        <h1 className="mt-4 text-3xl md:text-4xl font-bold tracking-tight text-foreground">
          We couldn&rsquo;t load this page.
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-foreground-secondary">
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
      </Surface>
    </div>
  );
}
