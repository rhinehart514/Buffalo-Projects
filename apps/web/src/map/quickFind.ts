import type { PublicMapItem } from "./types";

import { fuzzyMatch } from "@/lib/fuzzyMatch";

/**
 * Type-ahead over the records the public Map already publishes: each job
 * opening, each event and each organization, by name. It reads the same
 * published projection as the Map, so employer opt-outs and closed records
 * are already out. Builders and asks are not here: they sit behind the
 * profile gates.
 */
export type QuickFindKind = "job" | "event" | "organization";

export interface QuickFindEntry {
  readonly kind: QuickFindKind;
  readonly title: string;
  /** One line under the title: who, where or when. */
  readonly detail: string;
  readonly href: string;
}

export interface QuickFindHit extends QuickFindEntry {
  /** Positions in `title` the query matched, for bold letters. */
  readonly indices: readonly number[];
}

export interface QuickFindResult {
  readonly jobs: readonly QuickFindHit[];
  readonly events: readonly QuickFindHit[];
  readonly organizations: readonly QuickFindHit[];
}

/** How many rows each noun shows. */
export const QUICK_FIND_LIMIT = 5;

function line(...parts: readonly (string | null | undefined)[]): string {
  return parts.filter((part) => part && part.trim()).join(" · ");
}

/** One row per record a person can open, deduplicated by its page. */
export function quickFindEntries(
  items: readonly PublicMapItem[],
): QuickFindEntry[] {
  const seen = new Set<string>();
  const entries: QuickFindEntry[] = [];
  const add = (entry: QuickFindEntry) => {
    if (!entry.href || seen.has(entry.href)) {
      return;
    }
    seen.add(entry.href);
    entries.push(entry);
  };
  for (const item of items) {
    if (item.kind === "event" && item.detailPath) {
      add({
        kind: "event",
        title: item.title,
        detail: line(item.organization, item.locationLabel),
        href: item.detailPath,
      });
      continue;
    }
    if (item.objectType !== "organization") {
      continue;
    }
    const href = item.organizationPath ?? item.detailPath;
    if (href) {
      add({
        kind: "organization",
        title: item.title,
        detail: line(item.locationLabel),
        href,
      });
    }
    for (const opening of item.openings ?? []) {
      add({
        kind: "job",
        title: opening.title,
        detail: line(item.title, opening.locationLabel),
        href: opening.detailPath,
      });
    }
  }
  return entries;
}

/** The best few of each noun whose name holds the query's letters in order. */
export function quickFind(
  entries: readonly QuickFindEntry[],
  query: string,
  limit = QUICK_FIND_LIMIT,
): QuickFindResult {
  const scored: { hit: QuickFindHit; score: number }[] = [];
  for (const entry of entries) {
    const match = fuzzyMatch(query, entry.title);
    if (match) {
      scored.push({
        hit: { ...entry, indices: match.indices },
        score: match.score,
      });
    }
  }
  scored.sort((a, b) => b.score - a.score);
  const top = (kind: QuickFindKind) =>
    scored
      .filter(({ hit }) => hit.kind === kind)
      .slice(0, limit)
      .map(({ hit }) => hit);
  return {
    jobs: top("job"),
    events: top("event"),
    organizations: top("organization"),
  };
}
