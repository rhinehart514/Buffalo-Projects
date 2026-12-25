import type { WeekRow, WeekSearch } from "./contracts";

import type { SavedSearch } from "@/alerts/contracts";
import type { FirstSeenLedger } from "@/changes/firstSeen";
import { listingSavedAs } from "@/listings/kinds";
import { roleKeyOf, roleTitle } from "@/queries/jobListingPresentation";
import { matchPublicSearch } from "@/search/searchMatching";
import { hitKey } from "@/search/searchResults";
import type { PublicMapItem } from "@/search/types";
import { dayNumber, todayIso } from "@/time/buffaloDate";
import { DAY_MS } from "@/time/duration";

/** The day strip's span: twelve weeks, a tick a day (Chart's CHART_DAYS). */
export const WEEK_DAYS = 84;
/** Rows a saved search shows: its fortnight, newest first. */
export const ROWS_PER_SEARCH = 12;
/** A search's rows reach back two weeks, as the digest's first email does. */
export const ROW_WINDOW_DAYS = 14;

/** The ledger time a map item's record was first published, or null. */
function firstSeenOf(
  ledger: FirstSeenLedger,
  item: PublicMapItem,
  jobId: string | null,
): string | null {
  if (jobId !== null) {
    return ledger.jobs[jobId]?.firstSeenAt ?? null;
  }
  const eventId = listingSavedAs(item.id)?.id ?? item.id;
  return ledger.events[eventId]?.firstSeenAt ?? null;
}

/**
 * Every saved search against what was first published in the last twelve
 * weeks: each search's rows from its fortnight (newest first, without the
 * rows the person hid), and one count a day of distinct new matches across
 * all of them for the day strip. One employer's same role at several stores
 * is one row and one match, as on /jobs; hiding it hides every store.
 * Search's own precise ranker decides a match,
 * the same typed filters the digest starts from; no judge runs on a read.
 */
export function weekMatches(input: {
  items: readonly PublicMapItem[];
  ledger: FirstSeenLedger;
  searches: readonly SavedSearch[];
  hidden: ReadonlySet<string>;
  asOf: Date;
  /** Rows each search keeps; the week's page shows its newest dozen. */
  rowsPerSearch?: number;
}): { searches: WeekSearch[]; days: number[] } {
  const today = dayNumber(todayIso(input.asOf));
  const rowFloor = input.asOf.getTime() - ROW_WINDOW_DAYS * DAY_MS;
  const rowsPerSearch = input.rowsPerSearch ?? ROWS_PER_SEARCH;
  const counted = new Map<string, number>();
  const searches = input.searches.map((search): WeekSearch => {
    const { catalog, precise } = matchPublicSearch(
      input.items,
      search.intent,
      search.layers,
      false,
    );
    // One employer's same role at many stores is one row, as on /jobs.
    const groups = new Map<string, { rows: WeekRow[]; hidden: boolean }>();
    for (const hit of precise) {
      const item = catalog.item(hit.itemId);
      if (!item) {
        continue;
      }
      const opening = catalog.opening(hit) ?? null;
      if (item.kind === "job" && !opening) {
        continue;
      }
      if (item.kind !== "job" && item.kind !== "event") {
        continue;
      }
      const jobId = opening?.id ?? null;
      const firstSeenAt = firstSeenOf(input.ledger, item, jobId);
      if (!firstSeenAt) {
        continue;
      }
      const key = hitKey(hit);
      const group = opening
        ? `role:${roleKeyOf(item.title, opening.title)}`
        : key;
      const day = dayNumber(todayIso(new Date(firstSeenAt)));
      const index = WEEK_DAYS - 1 - (today - day);
      if (index >= 0 && index < WEEK_DAYS) {
        counted.set(group, Math.max(counted.get(group) ?? -1, index));
      }
      if (Date.parse(firstSeenAt) < rowFloor) {
        continue;
      }
      const entry = groups.get(group) ?? { rows: [], hidden: false };
      groups.set(group, entry);
      entry.hidden ||= input.hidden.has(key);
      entry.rows.push(
        opening
          ? {
              key,
              kind: "job",
              itemId: item.id,
              jobId,
              title: opening.title,
              // A hiring item's title is the employer.
              organization: item.title,
              details: [
                opening.locationLabel,
                opening.compensation ?? "",
              ].filter(Boolean),
              path: opening.detailPath,
              firstSeenAt,
            }
          : {
              key,
              kind: "event",
              itemId: item.id,
              jobId: null,
              title: item.title,
              organization: item.organization,
              details: item.facts.filter(Boolean).slice(0, 2),
              path:
                item.detailPath ??
                `/events?item=${encodeURIComponent(item.id)}`,
              firstSeenAt,
            },
      );
    }
    const rows = [...groups.values()].flatMap(({ rows: members, hidden }) => {
      if (hidden) {
        return [];
      }
      members.sort((a, b) => b.firstSeenAt.localeCompare(a.firstSeenAt));
      const [newest] = members;
      if (!newest) {
        return [];
      }
      if (members.length === 1) {
        return [newest];
      }
      // A job row's first detail is where it is.
      const places = new Set(members.map((row) => row.details[0] ?? ""));
      const openings = `${members.length} openings`;
      return [
        {
          ...newest,
          title: roleTitle(newest.title),
          details:
            places.size > 1
              ? [`${places.size} places`, openings]
              : [newest.details[0] ?? "", openings].filter(Boolean),
        },
      ];
    });
    rows.sort((a, b) => b.firstSeenAt.localeCompare(a.firstSeenAt));
    return {
      id: search.id,
      query: search.query,
      rows: rows.slice(0, rowsPerSearch),
    };
  });
  const days = Array.from({ length: WEEK_DAYS }, () => 0);
  for (const index of counted.values()) {
    days[index] = (days[index] ?? 0) + 1;
  }
  return { searches, days };
}
