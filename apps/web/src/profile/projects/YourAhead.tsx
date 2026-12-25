"use client";

import { useEffect, useMemo } from "react";

import { useAddedAcross } from "./addedClient";
import { standingOf } from "./ProjectAhead";
import styles from "./ProjectAhead.module.css";
import { type AheadItem, WeekAhead } from "./WeekAhead";

import { SectionHead } from "@/components/patterns/PageHead";
import { Skeleton } from "@/components/ui/Skeleton";
import { aheadDay } from "@/listings/item";
import type { AddedItem } from "@/projectRecord/added";

const WEEKS = 4;
const DATED = "bp.projects.dated";

export interface AheadProject {
  readonly id: string;
  readonly name: string;
}

/**
 * The dated things added to any of these projects, soonest first, each once
 * and naming every project it is on.
 */
export function datesAcross(
  projects: readonly AheadProject[],
  added: Readonly<Record<string, readonly AddedItem[]>>,
): AheadItem[] {
  const byPath = new Map<string, { item: AddedItem; names: string[] }>();
  for (const { id, name } of projects) {
    for (const item of added[id] ?? []) {
      const held = byPath.get(item.path);
      if (held) {
        held.names.push(name);
      } else if (aheadDay(item)) {
        byPath.set(item.path, { item, names: [name] });
      }
    }
  }
  return [...byPath.values()]
    .map(({ item, names }) => ({
      ...item,
      note: `For ${names.join(", ")}`,
      ...standingOf(item),
    }))
    .sort((a, b) => (aheadDay(a) ?? "").localeCompare(aheadDay(b) ?? ""));
}

/** Whether there were dates here the last time this browser looked. */
function hadDates(): boolean {
  try {
    return window.localStorage.getItem(DATED) === "1";
  } catch {
    return false;
  }
}

/**
 * Coming up, across every project: the events, deadlines and jobs added to
 * them, a column a week. Nothing dated, nothing drawn; while it reads it
 * holds its room only when there was something here last time.
 */
export function YourAhead({
  uid,
  projects,
  today,
}: {
  uid: string | null;
  /** Null while your projects are still being read. */
  projects: readonly AheadProject[] | null;
  today: string;
}) {
  const added = useAddedAcross(
    uid,
    useMemo(() => projects?.map((project) => project.id) ?? null, [projects]),
  );
  const items = projects && added ? datesAcross(projects, added) : null;
  const some = items === null ? null : items.length > 0;
  useEffect(() => {
    if (some !== null) {
      try {
        window.localStorage.setItem(DATED, some ? "1" : "0");
      } catch {
        // Blocked storage: the next visit holds no room for this.
      }
    }
  }, [some]);
  // Before anyone is known nothing is drawn, so the server and browser agree.
  if (some === false || (items === null && (!uid || !hadDates()))) {
    return null;
  }
  return (
    <section
      className={styles["ahead"]}
      data-across=""
      aria-labelledby="coming-up"
      aria-busy={items === null || undefined}
    >
      <SectionHead id="coming-up" title="Coming up" />
      {items ? (
        <WeekAhead
          label="What is coming up on your projects, by week"
          today={today}
          weeks={WEEKS}
          items={items}
        />
      ) : (
        <Skeleton variant="block" className="h-28" />
      )}
    </section>
  );
}
