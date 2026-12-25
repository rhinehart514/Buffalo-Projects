import type { EventSourceRecord, PublishedEvent } from "./schema";

import { canonicalIdentityKey } from "@/publicData/identity";

/** Published ids and addresses carry these slugs: never change a rule. */
function slugOf(
  value: string,
  {
    limit,
    foldAccents = true,
    spellOutAnd = false,
  }: { limit: number; foldAccents?: boolean; spellOutAnd?: boolean },
): string {
  const folded = foldAccents
    ? value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    : value;
  const lower = folded.toLowerCase();
  return (spellOutAnd ? lower.replace(/&/g, " and ") : lower)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, limit)
    .replace(/-+$/g, "");
}

/** The name part of an event id. */
export function slug(value: string): string {
  return slugOf(value, { limit: 60 });
}

/** Ids of events read from plain pages, first published without folding. */
function pageSlug(value: string): string {
  return slugOf(value, { limit: 60, foldAccents: false });
}

/** The name part of a series or venue page's address. */
export function seriesSlug(value: string): string {
  return slugOf(value, { limit: 72, spellOutAnd: true });
}

/** Series whose dates are one event, though each is named or placed differently. */
const ONE_EVENT_SERIES: readonly {
  readonly id: string;
  readonly includes: (record: EventSourceRecord) => boolean;
}[] = [
  {
    id: "wnyva-company-presentation-forum",
    includes: ({ eventFamily, name }) =>
      eventFamily === "WNY Venture Association" &&
      /company presentation forums?/i.test(name),
  },
  {
    id: "infosec-716-meetup",
    includes: ({ eventFamily, name }) =>
      eventFamily === "Infosec 716" && /\bmeetup\b/i.test(name),
  },
  {
    id: "bnmc-campus-connect-happy-hour",
    includes: ({ name }) => /campus connect happy hour/i.test(name),
  },
];

export function eventSeriesId(record: EventSourceRecord): string {
  return (
    ONE_EVENT_SERIES.find((series) => series.includes(record))?.id ??
    (canonicalIdentityKey(record.eventFamily || record.name).replace(
      /\s+/g,
      "-",
    ) ||
      record.id)
  );
}

/**
 * One event across its dates, wherever events are listed or counted once. A
 * series id can be a venue's whole calendar, and a library runs the same club
 * at many branches, so the name and the venue are part of it. Not the place
 * id: a source that gives each date its own page gives each its own place.
 */
export function recurringEventKey(
  event: Pick<PublishedEvent, "seriesId" | "name" | "venue">,
): string {
  return ONE_EVENT_SERIES.some(({ id }) => id === event.seriesId)
    ? event.seriesId
    : [
        event.seriesId,
        normalizedName(event.name),
        normalizedName(event.venue),
      ].join("|");
}

/** Existing adapters have different published collision suffixes. Keep them stable. */
export function occurrenceId(input: {
  name: string;
  feedId: string;
  startDate: string;
  ids?: ReadonlySet<string>;
  collision: "ics" | "squarespace" | "api" | "jsonld" | "page";
  uniqueKey?: string;
}): string {
  const name =
    input.collision === "page"
      ? pageSlug(input.name)
      : slug(input.name) || input.feedId;
  const base = `${name}-${input.startDate}`;
  const ids = input.ids ?? new Set<string>();
  if (input.collision === "page" || !ids.has(base)) {
    return base;
  }
  if (input.collision === "ics" || input.collision === "squarespace") {
    return `${base}-${slug(input.uniqueKey ?? "").slice(-8)}`;
  }
  let id =
    input.collision === "api"
      ? `${base}-${slug(input.uniqueKey ?? "").slice(-8) || "2"}`
      : base;
  for (let suffix = 2; ids.has(id); suffix += 1) {
    id = `${base}-${suffix}`;
  }
  return id;
}

export function normalizedName(name: string): string {
  return name
    .normalize("NFKC")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/** Host and name as the source wrote them; aliases stay distinct in raw-record matching. */
export function sourceKey(event: { host: string; name: string }): string {
  return `${event.host.trim().toLowerCase()}|${normalizedName(event.name)}`;
}

export function seriesKey(event: PublishedEvent): string {
  return `${event.organization.id}|${normalizedName(event.name)}`;
}

const VALID_DAY = (year: string, month: string, day: string) =>
  Number(month) >= 1 &&
  Number(month) <= 12 &&
  Number(day) >= 1 &&
  Number(day) <= 31 &&
  Number(year) >= 2000;

/**
 * Splits a feed event id into its readable base and the date it names.
 * Feed ids end in the date: "lego-club-2026-10-27", "bocc-20261027",
 * "six-2027-06-13-18-30", "lucy-darling-2026-11-14-3659b495". A year-only
 * suffix ("pitch10-2026") names no day.
 */
export function eventIdDate(id: string): {
  base: string;
  date: string | null;
} {
  const day = /^(.+?)-(\d{4})-(\d{2})-(\d{2})(?:-[a-z0-9-]+)?$/.exec(id);
  if (day && VALID_DAY(day[2]!, day[3]!, day[4]!)) {
    return { base: day[1]!, date: `${day[2]}-${day[3]}-${day[4]}` };
  }
  const compact = /^(.+)-(\d{4})(\d{2})(\d{2})$/.exec(id);
  if (compact && VALID_DAY(compact[2]!, compact[3]!, compact[4]!)) {
    return {
      base: compact[1]!,
      date: `${compact[2]}-${compact[3]}-${compact[4]}`,
    };
  }
  const year = /^(.+)-(20\d{2})$/.exec(id);
  if (year) {
    return { base: year[1]!, date: null };
  }
  return { base: id, date: null };
}

/** Indexing retains its raw host/title grouping so existing sitemap entries do not change. */
export function searchSeriesKey(event: { host: string; name: string }): string {
  return `${event.host.trim().toLowerCase()}|${event.name.trim().toLowerCase()}`;
}
