import "server-only";

import { jobStanding } from "./jobStanding";
import { listingAt } from "./kinds";
import type { MissingListing } from "./missing";
import { staysOut } from "./optOut";

import type { EventReadContext } from "@/events/readContext";
import { getOpenFunding } from "@/funding/catalog";
import type { JobsSnapshot } from "@/jobs/organizationRecord";
import { todayIso } from "@/time/buffaloDate";

/** What a person kept of a listing: a save, something added, an application. */
export interface KeptListing {
  /** Its page here; null for a hiring organization, which only the map lists. */
  readonly path: string | null;
  readonly title: string;
  readonly organization: string;
  readonly keptAt: string;
  /** The day it happens or closes, when what was kept has one. */
  readonly date?: string | null | undefined;
  /** The postings it stands for, when what was kept names them. */
  readonly jobIds?: readonly string[] | undefined;
}

/** The published jobs and events a kept listing is read against. */
export interface ListingReads {
  readonly jobs: JobsSnapshot;
  readonly events: EventReadContext;
}

/** A kept listing as it is now, or what we can say when it isn't there. */
export type KeptNow<Current> =
  | { readonly now: Current; readonly missing: null }
  | { readonly now: null; readonly missing: MissingListing };

/**
 * Every kept listing is read through here, so each answers the same way: one
 * whose organization asked to be left out is not there at all, and one no
 * longer on the site is closed only when its source showed that.
 */
export function readKept<Row, Current extends object>(
  rows: readonly Row[],
  keptOf: (row: Row) => KeptListing,
  currentOf: (row: Row) => Current | null,
  at: Date,
  published: ListingReads,
): Array<{ readonly row: Row } & KeptNow<Current>> {
  return rows.flatMap(
    (row): Array<{ readonly row: Row } & KeptNow<Current>> => {
      const kept = keptOf(row);
      if (staysOut(kept)) {
        return [];
      }
      const now = currentOf(row);
      return now === null
        ? [{ row, now, missing: missingListing(kept, at, published) }]
        : [{ row, now, missing: null }];
    },
  );
}

function missingListing(
  kept: KeptListing,
  at: Date,
  { jobs, events }: ListingReads,
): MissingListing {
  // Its own day has passed, as its source gave it.
  if (kept.date && kept.date < todayIso(at)) {
    return { state: "closed", at: null };
  }
  const listing = kept.path === null ? null : listingAt(kept.path);
  const { kind = null, id = null } = listing ?? {};
  const day = new Date(kept.keptAt);
  const keptAt = Number.isNaN(day.getTime()) ? at : day;
  if (kept.jobIds?.length || kind === "job") {
    return jobStanding(
      { slug: kind === "job" ? id : null, ids: kept.jobIds },
      keptAt,
      at,
      jobs,
    );
  }
  if (kind === "event" && id !== null) {
    const closed = events.closed.get(id);
    if (closed) {
      return { state: "closed", at: closed.closedAt };
    }
  }
  // Open the day it was kept and not today: the deadline its page states passed.
  if (
    kind === "funding" &&
    id !== null &&
    getOpenFunding(id, todayIso(keptAt))
  ) {
    return { state: "closed", at: null };
  }
  return { state: "unchecked", seenAt: null };
}
