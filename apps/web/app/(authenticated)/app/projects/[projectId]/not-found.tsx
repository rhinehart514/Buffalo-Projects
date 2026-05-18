import Link from "next/link";

import { Button, Surface } from "@/components/ui-next";

export default function AppProjectNotFound() {
  return (
    <main className="mx-auto flex min-h-[70dvh] w-full max-w-[760px] items-center px-5 py-16">
      <Surface as="section" variant="raised" radius="xl" padding="xl">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-foreground-secondary">
          Project proof unavailable
        </p>
        <h1 className="mt-4 text-xl font-semibold text-foreground">
          This project is not available.
        </h1>
        <p className="mt-2 text-sm leading-6 text-foreground-secondary">
          It may have been deleted, moved, or made private. Return to your
          project list to choose another proof workspace.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button asChild>
            <Link href="/app/projects">Back to projects</Link>
          </Button>
          <Button asChild variant="secondary">
            <Link href="/app">Open workspace</Link>
          </Button>
        </div>
      </Surface>
    </main>
  );
}
