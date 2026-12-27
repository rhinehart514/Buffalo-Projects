import "server-only";

import { openingSavedAs } from "./openingSaves";

import type { OpeningKind, Standing } from "@/openings/contracts";
import { openingsByKey } from "@/openings/registry";
import { readOpeningSources } from "@/openings/sources";
import { todayIso } from "@/time/buffaloDate";

export interface SavedOpenings {
  /** The saved keys that are listed now. */
  readonly found: ReadonlyMap<string, Standing>;
  /** Saved keys we couldn't check: their source didn't answer. */
  readonly unanswered: ReadonlySet<string>;
}

/** Each saved opening key among `ids`, as its source has it now. */
export async function readSavedOpenings(
  ids: readonly string[],
  now: Date,
): Promise<SavedOpenings> {
  const byKind = new Map<OpeningKind, string[]>();
  for (const id of ids) {
    const kind = openingSavedAs(id);
    if (kind) {
      byKind.set(kind, [...(byKind.get(kind) ?? []), id]);
    }
  }
  const found = new Map<string, Standing>();
  const unanswered = new Set<string>();
  // A kind at a time, so one source failing leaves the others readable.
  await Promise.all(
    [...byKind].map(async ([kind, keys]) => {
      try {
        const sources = await readOpeningSources(now, [kind]);
        const listed = openingsByKey(keys, { today: todayIso(now), sources });
        listed.forEach((each, key) => found.set(key, each));
        if (sources.unanswered?.includes(kind)) {
          keys
            .filter((key) => !listed.has(key))
            .forEach((key) => unanswered.add(key));
        }
      } catch {
        keys.forEach((key) => unanswered.add(key));
      }
    }),
  );
  return { found, unanswered };
}
