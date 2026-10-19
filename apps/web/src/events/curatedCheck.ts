import { eventDateRange, eventOccurrenceDates } from "./eventTiming";
import type { EventFeed } from "./feeds";
import { isMeetupFeed, localDate } from "./ics";
import { pageFactsVenue } from "./jsonLd";
import { eventUrlKey, type FeedRun } from "./merge";
import type { EventSourceRecord } from "./schema";
import { matchPageEvent, type SourcePageRead } from "./sourcePage";
import { isVenueUnknown } from "./venues";

/**
 * Hand-curated rows (no feed) are re-read on every refresh: the cited page is
 * fetched, and what it says is compared with the row. Only evidence that the
 * occurrence is gone hides a row; everything else is a flag for a person in
 * the triage output. A row is never edited automatically.
 *
 * Gone means one of:
 * - the cited page answers HTTP 404 or 410;
 * - the page's own event data says the event is cancelled;
 * - the row cites a Meetup group whose calendar we read successfully this
 *   run, the row's date falls inside that calendar's horizon, and the group
 *   no longer lists that event.
 *
 * A timeout, a 5xx, a 403, or any other failed read changes nothing: the row
 * keeps showing, flagged. Like a feed's suspicious drop, if too many rows on
 * one host look gone in one run, none are hidden: that is the host failing,
 * not every event being removed.
 */

export type CuratedCheckFlagKind =
  | "gone"
  | "cancelled"
  | "unlisted"
  | "date-mismatch"
  | "date-not-found"
  | "venue-mismatch"
  | "fetch-failed";

export interface CuratedCheckFlag {
  kind: CuratedCheckFlagKind;
  /** Plain words a person can check against the source. */
  detail: string;
}

export interface CuratedCheck {
  id: string;
  name: string;
  sourceUrl: string;
  startDate: string | null;
  outcome: SourcePageRead["outcome"];
  httpStatus: number | null;
  flags: CuratedCheckFlag[];
  /** "hidden": shown no more as upcoming; "kept": published unchanged. */
  action: "hidden" | "kept";
  /** Why a removal signal did not hide the row, when it did not. */
  heldBack: string | null;
  /** Set only when the source page answered. */
  checkedAt: string | null;
}

/** What a group's calendar said this run, for the "no longer listed" check. */
export interface GroupListing {
  feedId: string;
  /** Lowercase "/slug/events/" path prefix the group's event URLs share. */
  pathPrefix: string;
  /** URL keys (see eventUrlKey) of every event the calendar listed. */
  urls: ReadonlySet<string>;
  /** Latest start date the calendar listed; later rows are out of its view. */
  horizon: string;
}

const REMOVAL_KINDS = new Set<CuratedCheckFlagKind>([
  "gone",
  "cancelled",
  "unlisted",
]);

/** Rows that look gone on one host above this share are held back. */
export const MAX_HOST_REMOVAL_SHARE = 0.3;
/** ...unless there are at most this many, which is normal churn. */
export const MIN_HOST_REMOVALS_HELD = 2;

/** A dated row whose occurrence (or range) is today or later. */
export function isUpcomingCurated(
  record: EventSourceRecord,
  today: string,
): boolean {
  const end = eventDateRange(record.dateOrCadence)?.endDate;
  return (
    eventOccurrenceDates(record.dateOrCadence).some((date) => date >= today) ||
    Boolean(end && end >= today)
  );
}

/** Calendars of Meetup groups that published a fresh, complete read. */
export function groupListings(
  feeds: readonly EventFeed[],
  runs: readonly FeedRun[],
  recordsByFeed: ReadonlyMap<string, readonly EventSourceRecord[]>,
): GroupListing[] {
  const listings: GroupListing[] = [];
  for (const feed of feeds) {
    const run = runs.find((candidate) => candidate.feedId === feed.id);
    const records = recordsByFeed.get(feed.id) ?? [];
    if (!isMeetupFeed(feed) || run?.status !== "healthy" || !records.length) {
      continue;
    }
    const slug = new URL(feed.url).pathname.split("/").filter(Boolean)[0];
    if (!slug) {
      continue;
    }
    const dates = records
      .map((record) => record.startDate)
      .filter((date): date is string => date !== null)
      .sort();
    listings.push({
      feedId: feed.id,
      pathPrefix: `/${slug.toLowerCase()}/events/`,
      urls: new Set(records.map((record) => eventUrlKey(record.sourceUrl))),
      horizon: dates[dates.length - 1] ?? "",
    });
  }
  return listings;
}

function localDateOf(iso: string): string | null {
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    return iso;
  }
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : localDate(date);
}

const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

/** True when page text states the date in a common written form. */
export function textStatesDate(text: string, isoDate: string): boolean {
  const [year, month, day] = isoDate.split("-").map(Number);
  if (!year || !month || !day) {
    return false;
  }
  const lower = text.toLowerCase();
  const name = MONTHS[month - 1]!;
  const short = name.slice(0, 3);
  const patterns = [
    isoDate,
    `${month}/${day}/${year}`,
    `${String(month).padStart(2, "0")}/${String(day).padStart(2, "0")}/${year}`,
    `${month}/${day}`,
  ];
  if (patterns.some((pattern) => lower.includes(pattern))) {
    return true;
  }
  return new RegExp(
    `\\b(?:${name}|${short}\\.?)\\s+${day}(?:st|nd|rd|th)?\\b|\\b${day}(?:st|nd|rd|th)?\\s+(?:of\\s+)?(?:${name}|${short})\\b`,
    "i",
  ).test(lower);
}

const STOPWORDS = new Set([
  "buffalo",
  "ny",
  "new",
  "york",
  "the",
  "at",
  "and",
  "of",
  "usa",
  "us",
  "suite",
  "floor",
  "room",
]);

function placeWords(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((word) => word.length > 1 && !STOPWORDS.has(word)),
  );
}

const ONLINE = /\b(?:online|virtual|zoom|webinar|livestream)\b/i;

function venueFlag(
  ours: string,
  stated: string | null,
): CuratedCheckFlag | null {
  if (!stated || isVenueUnknown(ours)) {
    return null;
  }
  const oursOnline = ONLINE.test(ours);
  const statedOnline = ONLINE.test(stated);
  const oursPlace = ours
    .split(/\s+and\s+/i)
    .filter((part) => !ONLINE.test(part))
    .join(" ");
  const statedPlace = stated
    .split(/\s+and\s+/i)
    .filter((part) => !ONLINE.test(part))
    .join(" ");
  if (statedOnline && !statedPlace && oursPlace && !oursOnline) {
    return {
      kind: "venue-mismatch",
      detail: `listed at "${ours}"; the source says it is online`,
    };
  }
  if (statedPlace && !oursPlace && oursOnline) {
    return {
      kind: "venue-mismatch",
      detail: `listed as online; the source gives "${stated}"`,
    };
  }
  if (statedPlace && oursPlace) {
    const theirs = placeWords(statedPlace);
    const shared = [...placeWords(oursPlace)].some((word) => theirs.has(word));
    if (!shared) {
      return {
        kind: "venue-mismatch",
        detail: `listed at "${ours}"; the source gives "${stated}"`,
      };
    }
  }
  return null;
}

/** Compares one curated row with its source page. Pure; no network. */
export function checkCuratedRecord(
  record: EventSourceRecord,
  read: SourcePageRead,
  context: { today: string; groups: readonly GroupListing[] },
): Omit<CuratedCheck, "action" | "heldBack"> {
  const flags: CuratedCheckFlag[] = [];
  const dated =
    record.startDate !== null && isUpcomingCurated(record, context.today);
  const base = {
    id: record.id,
    name: record.name,
    sourceUrl: record.sourceUrl,
    startDate: record.startDate,
    outcome: read.outcome,
    httpStatus: read.httpStatus,
  };

  if (read.outcome === "failed") {
    flags.push({
      kind: "fetch-failed",
      detail: `could not read the source: ${read.reason}`,
    });
  }
  if (read.outcome === "gone") {
    flags.push({
      kind: "gone",
      detail: `the source page answers HTTP ${read.httpStatus}`,
    });
  }

  let pageConfirmsDate = false;
  if (read.outcome === "read" && dated) {
    const facts = matchPageEvent(
      read.events,
      { ...record, today: context.today },
      localDateOf,
    );
    const pageDate = facts?.startDate ? localDateOf(facts.startDate) : null;
    pageConfirmsDate = pageDate === record.startDate;
    if (
      facts?.status === "cancelled" &&
      (pageConfirmsDate || read.events.length === 1)
    ) {
      flags.push({
        kind: "cancelled",
        detail: "the source's event data says the event is cancelled",
      });
    } else if (facts && pageDate && pageDate !== record.startDate) {
      flags.push({
        kind: "date-mismatch",
        detail: `listed for ${record.startDate}; the source says ${pageDate}`,
      });
    } else if (!facts && !textStatesDate(read.text, record.startDate!)) {
      flags.push({
        kind: "date-not-found",
        detail: `the source page does not state ${record.startDate}`,
      });
    }
    const venue =
      facts && pageConfirmsDate
        ? venueFlag(record.venue, pageFactsVenue(facts))
        : null;
    if (venue) {
      flags.push(venue);
    }
  }

  // A page that confirms the date outranks the group's calendar.
  if (dated && !pageConfirmsDate) {
    let path = "";
    try {
      const url = new URL(record.sourceUrl);
      path = /(^|\.)meetup\.com$/.test(url.hostname)
        ? url.pathname.toLowerCase()
        : "";
    } catch {
      // An unreadable URL has no group.
    }
    const group = path
      ? context.groups.find((candidate) =>
          path.startsWith(candidate.pathPrefix),
        )
      : undefined;
    if (
      group &&
      record.startDate! <= group.horizon &&
      !group.urls.has(eventUrlKey(record.sourceUrl))
    ) {
      flags.push({
        kind: "unlisted",
        detail: `the group's calendar (${group.feedId}) lists events through ${group.horizon} but not this one`,
      });
    }
  }

  return {
    ...base,
    flags,
    checkedAt: read.outcome === "read" ? read.readAt : null,
  };
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/**
 * Decides which removal signals hide a row. Only dated, upcoming rows are
 * hidden (an undated directory row with a dead link is flagged); and when a
 * host's share of removals is implausible, none on that host are hidden.
 */
export function decideCuratedActions(
  checks: readonly Omit<CuratedCheck, "action" | "heldBack">[],
): CuratedCheck[] {
  const perHost = new Map<string, { checked: number; removals: number }>();
  for (const check of checks) {
    const host = hostOf(check.sourceUrl);
    const entry = perHost.get(host) ?? { checked: 0, removals: 0 };
    entry.checked += 1;
    if (
      check.startDate &&
      check.flags.some((flag) => REMOVAL_KINDS.has(flag.kind))
    ) {
      entry.removals += 1;
    }
    perHost.set(host, entry);
  }
  return checks.map((check) => {
    const removal =
      check.startDate !== null &&
      check.flags.some((flag) => REMOVAL_KINDS.has(flag.kind));
    if (!removal) {
      return { ...check, action: "kept", heldBack: null };
    }
    const host = perHost.get(hostOf(check.sourceUrl))!;
    if (
      host.removals > MIN_HOST_REMOVALS_HELD &&
      host.removals > host.checked * MAX_HOST_REMOVAL_SHARE
    ) {
      return {
        ...check,
        action: "kept",
        heldBack: `${host.removals} of ${host.checked} rows on ${hostOf(check.sourceUrl)} looked removed in one run; treated as a host failure`,
      };
    }
    return { ...check, action: "hidden", heldBack: null };
  });
}

/**
 * Applies the decisions: a hidden row gets status "inactive" (the published
 * snapshot omits inactive records), and every row carries the time its
 * source last answered: this run's read, or the previous artifact's.
 */
export function applyCuratedChecks(
  records: readonly EventSourceRecord[],
  checks: readonly CuratedCheck[],
  previous: readonly EventSourceRecord[],
): EventSourceRecord[] {
  const byId = new Map(checks.map((check) => [check.id, check]));
  const previousById = new Map(previous.map((record) => [record.id, record]));
  return records.map((record) => {
    const check = byId.get(record.id);
    if (!check) {
      return record;
    }
    const sourceCheckedAt =
      check.checkedAt ?? previousById.get(record.id)?.sourceCheckedAt;
    const next: EventSourceRecord = { ...record };
    if (sourceCheckedAt) {
      next.sourceCheckedAt = sourceCheckedAt;
    }
    if (check.action === "hidden") {
      next.status = "inactive";
    }
    return next;
  });
}

/** The rows a refresh re-checks: curated, with an https source. */
export function curatedRowsToCheck(
  records: readonly EventSourceRecord[],
  today: string,
): EventSourceRecord[] {
  return records.filter(
    (record) =>
      record.feedId === null &&
      !/\b(?:archive|past|stale|inactive|closed)\b/i.test(record.status) &&
      (record.startDate === null
        ? record.isRecurring
        : isUpcomingCurated(record, today)),
  );
}
