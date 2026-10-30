import type { FirstSeenEntries } from "./firstSeen";

/** Earliest known first-seen time per key, from one kind of evidence. */
export type FirstSeenEvidence = ReadonlyMap<string, string>;

export interface FirstSeenRepair {
  entries: FirstSeenEntries;
  /** Keys whose date moved earlier, with the evidence that moved it. */
  changes: Array<{
    key: string;
    before: string;
    after: string;
    evidence: string;
  }>;
}

/** Folds one ledger's entries into an evidence map, keeping the earliest. */
export function addEvidence(
  evidence: Map<string, string>,
  entries: Readonly<Record<string, { firstSeenAt: string }>>,
): Map<string, string> {
  for (const [key, entry] of Object.entries(entries)) {
    const known = evidence.get(key);
    if (!known || Date.parse(entry.firstSeenAt) < Date.parse(known)) {
      evidence.set(key, entry.firstSeenAt);
    }
  }
  return evidence;
}

/**
 * Moves each entry's first-seen date to the earliest date any evidence holds
 * for the same key. Only ever earlier: evidence later than the ledger is
 * ignored, and keys the ledger doesn't hold are not added. An employer's
 * posted date is not evidence; first seen is when we first listed it.
 */
export function repairFirstSeen(
  entries: FirstSeenEntries,
  sources: Readonly<Record<string, FirstSeenEvidence>>,
): FirstSeenRepair {
  const changes: FirstSeenRepair["changes"] = [];
  const repaired: FirstSeenEntries = {};
  for (const [key, entry] of Object.entries(entries)) {
    let firstSeenAt = entry.firstSeenAt;
    let because: string | null = null;
    for (const [name, evidence] of Object.entries(sources)) {
      const candidate = evidence.get(key);
      if (candidate && Date.parse(candidate) < Date.parse(firstSeenAt)) {
        firstSeenAt = candidate;
        because = name;
      }
    }
    repaired[key] = { ...entry, firstSeenAt };
    if (because !== null) {
      changes.push({
        key,
        before: entry.firstSeenAt,
        after: firstSeenAt,
        evidence: because,
      });
    }
  }
  return { entries: repaired, changes };
}
