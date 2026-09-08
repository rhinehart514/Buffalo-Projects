import type { ReactNode } from "react";

import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { AlertCircle, Inbox, Lock, RotateCcw, Search } from "@/icons";

function Direction({
  children,
  name,
  note,
}: {
  children: ReactNode;
  name: string;
  note: string;
}) {
  return (
    <section className="grid min-h-64 content-center rounded-control bg-[var(--bp-surface)] p-6 shadow-[var(--bp-shadow-floating)] sm:p-6">
      <p className="mb-8 text-xs font-medium text-[var(--bp-text-faint)]">
        {name} · {note}
      </p>
      {children}
    </section>
  );
}

function Comparison() {
  return (
    <main className="mx-auto grid max-w-5xl gap-8 py-6">
      <header className="max-w-3xl">
        <p className="eyebrow-strong">Absence and recovery</p>
        <h1 className="mt-4 text-4xl font-semibold leading-none tracking-[-0.04em] sm:text-5xl">
          Empty is a condition, not decoration.
        </h1>
        <p className="mt-4 text-sm leading-6 text-[var(--bp-text-muted)]">
          Compare the exact state before choosing its weight. Every specimen
          preserves the next legitimate action and refuses invented content.
        </p>
      </header>

      <div className="grid gap-6 md:grid-cols-2">
        <Direction name="A · First use" note="one constructive next move">
          <EmptyState
            icon={<Inbox />}
            title="Nothing saved yet"
            description="Save a Job or Event from the Map and it will remain available on this device."
            action={<Button size="sm">Explore the Map</Button>}
          />
        </Direction>
        <Direction name="B · No match" note="keep the person in the task">
          <EmptyState
            icon={<Search />}
            title="No records match these filters"
            description="The records are still here. Widen the location or clear one filter to see them."
            action={
              <Button size="sm" variant="secondary">
                Clear filters
              </Button>
            }
          />
        </Direction>
        <Direction
          name="C · Recoverable failure"
          note="name the failed boundary"
        >
          <EmptyState
            icon={<AlertCircle />}
            variant="error"
            title="The source could not be checked"
            description="The saved record is unchanged. Try the source again before acting on its timing."
            action={
              <Button size="sm" variant="secondary">
                <RotateCcw aria-hidden /> Try again
              </Button>
            }
          />
        </Direction>
        <Direction
          name="D · Permission boundary"
          note="explain authority without blame"
        >
          <EmptyState
            icon={<Lock />}
            variant="permission"
            title="This Project is private"
            description="Only its owners and invited collaborators can read it. Ask an owner to share access."
            action={
              <Button size="sm" variant="ghost">
                Return to your work
              </Button>
            }
          />
        </Direction>
      </div>

      <Direction
        name="E · Loading skeleton"
        note="reserve the final reading structure"
      >
        <div
          aria-label="Loading records"
          aria-busy="true"
          className="grid gap-6"
        >
          {["w-2/5", "w-3/5", "w-1/2"].map((titleWidth, index) => (
            <div
              key={titleWidth}
              className="grid gap-2 border-b border-[var(--bp-border)] pb-6 last:border-0"
            >
              <Skeleton className="w-28 bg-[var(--bp-field-secondary)]" />
              <Skeleton
                variant="title"
                className={`h-5 ${titleWidth} bg-[var(--bp-field-secondary)]`}
              />
              <Skeleton className="w-4/5 bg-[var(--bp-field-secondary)]" />
              <span className="sr-only">Loading record {index + 1}</span>
            </div>
          ))}
        </div>
      </Direction>
    </main>
  );
}

export default Comparison;
