"use client";

import { useState } from "react";

import ErrorBoundary from "@/components/ErrorBoundary";
import { Button } from "@/components/ui/Button";
import { Surface } from "@/components/ui/Surface";

function DemoCrash({ armed }: { armed: boolean }) {
  if (armed) {
    throw new Error("Design route crash probe");
  }

  return (
    <Surface
      variant="raised"
      radius="lg"
      padding="lg"
      className="space-y-4 border border-border"
    >
      <div className="space-y-2">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-foreground-secondary">
          Live state
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          ErrorBoundary default fallback
        </h1>
        <p className="max-w-[62ch] text-sm leading-relaxed text-foreground-secondary">
          Trigger a render crash to verify the real boundary UI, logging path,
          and recovery behavior inside the app shell.
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          variant="primary"
          size="lg"
          onClick={() => {
            throw new Error("Button event crash probe");
          }}
        >
          Throw event error
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="lg"
          onClick={() => window.location.reload()}
        >
          Reload page
        </Button>
      </div>

      <p className="text-xs leading-relaxed text-foreground-secondary">
        Event handler errors are not caught by React error boundaries. Use the
        crash control below to exercise the boundary itself.
      </p>
    </Surface>
  );
}

export default function ErrorBoundaryDesignPage() {
  const [instanceId, setInstanceId] = useState(0);
  const [armed, setArmed] = useState(false);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-8 px-4 py-14 sm:px-6">
      <header className="space-y-3 border-b border-border pb-6">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-foreground-secondary">
          Design lab
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          ErrorBoundary
        </h1>
        <p className="max-w-[68ch] text-sm leading-relaxed text-foreground-secondary">
          This route isolates the shared `ErrorBoundary` component as running
          application code. Trigger the render fault to swap the page into the
          boundary&apos;s default fallback, then reset the instance locally.
        </p>
      </header>

      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          variant="primary"
          size="lg"
          onClick={() => setArmed(true)}
        >
          Trigger render error
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="lg"
          onClick={() => {
            setInstanceId((value) => value + 1);
            setArmed(false);
          }}
        >
          Reset boundary instance
        </Button>
      </div>

      <ErrorBoundary key={instanceId}>
        <DemoCrash armed={armed} />
      </ErrorBoundary>
    </main>
  );
}
