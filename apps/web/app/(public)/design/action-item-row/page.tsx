"use client";

import { Code2, Link2 } from "lucide-react";
import { useState } from "react";
import type { ReactNode } from "react";

import { ActionItemRow } from "@/components/ui/ActionItemRow";

interface FixtureItem {
  id: string;
  label: string;
  description: string;
  icon?: ReactNode;
  completed: boolean;
}

const INITIAL_ITEMS = [
  {
    id: "source",
    label: "Connect a source",
    description: "Add a repository or live project link.",
    icon: <Link2 aria-hidden className="size-5" />,
    completed: false,
  },
  {
    id: "project",
    label: "Describe what you built",
    description: "Write one specific sentence about the result.",
    icon: <Code2 aria-hidden className="size-5" />,
    completed: false,
  },
  {
    id: "share",
    label: "Share the project record",
    description: "The public link is ready to send.",
    completed: true,
  },
] as const satisfies readonly FixtureItem[];

type ItemId = (typeof INITIAL_ITEMS)[number]["id"];

export default function ActionItemRowPrototypePage() {
  const [completedItems, setCompletedItems] = useState<ReadonlySet<ItemId>>(
    () =>
      new Set(
        INITIAL_ITEMS.filter((item) => item.completed).map((item) => item.id),
      ),
  );

  const toggleItem = (id: ItemId) => {
    setCompletedItems((current) => {
      const next = new Set(current);

      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }

      return next;
    });
  };

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-2xl flex-col justify-center px-4 py-16 sm:px-6">
      <header className="mb-7 border-b border-border pb-5">
        <h1 className="text-2xl font-semibold text-foreground">
          ActionItemRow
        </h1>
        <p className="mt-2 max-w-lg text-sm leading-relaxed text-foreground-secondary">
          Select a row to change its completion state. Select it again to reopen
          it.
        </p>
      </header>

      <section aria-label="Action item fixture">
        <p
          id="fixture-status"
          aria-live="polite"
          className="mb-3 text-xs font-medium text-foreground-secondary"
        >
          {completedItems.size} of {INITIAL_ITEMS.length} complete
        </p>
        <div className="divide-y divide-border overflow-hidden rounded-card border border-border bg-surface-solid">
          {INITIAL_ITEMS.map((item) => {
            const completed = completedItems.has(item.id);

            return (
              <ActionItemRow
                key={item.id}
                label={item.label}
                description={item.description}
                icon={"icon" in item ? item.icon : undefined}
                completed={completed}
                aria-pressed={completed}
                onClick={() => toggleItem(item.id)}
                className="rounded-none focus-visible:relative focus-visible:z-10"
              />
            );
          })}
        </div>
      </section>
    </div>
  );
}
