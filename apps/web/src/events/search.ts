import type { PublishedEvent, PublishedEventsSnapshot } from "./pipeline";

/** A read projection of existing published Events, not another stored model. */
export type SearchableEvent = Pick<
  PublishedEvent,
  | "id"
  | "name"
  | "eventFamily"
  | "status"
  | "dateOrCadence"
  | "host"
  | "venue"
  | "audience"
  | "sourceUrl"
  | "checkedAt"
  | "occurrenceDates"
  | "isRecurring"
>;

export interface EventSearchCatalog {
  readonly generatedAt: PublishedEventsSnapshot["generatedAt"];
  readonly events: readonly SearchableEvent[];
  readonly sourceRuns: PublishedEventsSnapshot["sourceRuns"];
}

export interface EventSearchInput {
  readonly query?: string;
  readonly from?: string;
  readonly through?: string;
  readonly limit?: number;
}

export const EVENT_SEARCH_DEFAULT_LIMIT = 20;
export const EVENT_SEARCH_MAX_LIMIT = 50;
const SITE_URL = "https://buffaloprojects.com";
const EXCLUDED_STATUS =
  /\b(?:archived?|past|stale|inactive|closed|cancelled|canceled|postponed)\b/iu;

export function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    Number.isFinite(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

/** Calendar days in Buffalo, including the autumn daylight-saving transition. */
export function buffaloCalendarDate(now: Date): string {
  if (!Number.isFinite(now.getTime())) {
    throw new RangeError("now must be a valid date");
  }
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const value = (kind: string) => parts.find((part) => part.type === kind)?.value;
  return `${value("year")}-${value("month")}-${value("day")}`;
}

function isPublicSourceUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      (url.protocol === "https:" || url.protocol === "http:") &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

function searchWindow(input: EventSearchInput, now: Date) {
  const today = buffaloCalendarDate(now);
  for (const date of [input.from, input.through]) {
    if (date !== undefined && !isCalendarDate(date)) {
      throw new RangeError("Event dates must be real YYYY-MM-DD calendar dates");
    }
  }
  if (input.from && input.through && input.from > input.through) {
    throw new RangeError("through must not precede from");
  }
  const limit = input.limit ?? EVENT_SEARCH_DEFAULT_LIMIT;
  if (!Number.isInteger(limit) || limit < 1 || limit > EVENT_SEARCH_MAX_LIMIT) {
    throw new RangeError(`limit must be an integer from 1 to ${EVENT_SEARCH_MAX_LIMIT}`);
  }
  return {
    today,
    from: input.from && input.from > today ? input.from : today,
    through: input.through ?? null,
    limit,
  };
}

function eventCard(event: SearchableEvent, dates: readonly string[]) {
  // Deliberately enumerate public fields. Never spread a source or owner record.
  return {
    id: event.id,
    name: event.name,
    host: event.host,
    venue: event.venue,
    audience: event.audience,
    dates,
    dateOrCadence: event.dateOrCadence,
    isRecurring: event.isRecurring,
    detailsUrl: `${SITE_URL}/events/${encodeURIComponent(event.id)}`,
    source: {
      owner: event.host,
      url: event.sourceUrl,
      reviewedAt: event.checkedAt,
    },
  };
}

function selectEvents(
  catalog: EventSearchCatalog,
  input: EventSearchInput,
  now: Date,
) {
  const window = searchWindow(input, now);
  const words = (input.query ?? "").trim().toLowerCase().split(/\s+/u).filter(Boolean);
  const matches = catalog.events.flatMap((event) => {
    if (EXCLUDED_STATUS.test(event.status) || !isPublicSourceUrl(event.sourceUrl)) {
      return [];
    }
    const text = `${event.name} ${event.eventFamily} ${event.host} ${event.venue} ${event.audience}`.toLowerCase();
    if (!words.every((word) => text.includes(word))) {
      return [];
    }
    const dates = [...new Set(event.occurrenceDates)]
      .filter((date) => isCalendarDate(date) && date >= window.from &&
        (!window.through || date <= window.through))
      .sort();
    return dates.length > 0 ? [eventCard(event, dates)] : [];
  }).sort((left, right) =>
    (left.dates[0] ?? "").localeCompare(right.dates[0] ?? "") ||
    left.name.localeCompare(right.name) || left.id.localeCompare(right.id));
  return { window, matches };
}

function coverage(catalog: EventSearchCatalog, now: Date) {
  if (!Number.isFinite(Date.parse(catalog.generatedAt))) {
    throw new RangeError("The Events snapshot needs a valid review timestamp");
  }
  return {
    snapshotReviewedAt: catalog.generatedAt,
    queriedAt: now.toISOString(),
    acquisition: "curated-event-records" as const,
    liveRevalidated: false,
    snapshotEventCount: catalog.events.length,
    sourceCount: catalog.sourceRuns.length,
  };
}

const guidance = {
  freshness: "These are dated entries from the reviewed Events snapshot, not live confirmation. Recheck the credited source before travelling or registering.",
  recurrence: "Only explicitly recorded dates are returned. Recurring schedules are not expanded into invented occurrences; dates do not imply a confirmed start time.",
  authority: "The organizer controls registration, admission, cancellations, and availability. This tool does not register or contact anyone.",
  privacy: "Use non-identifying search criteria. Do not send personal profiles, contact details, private project context, or case notes.",
} as const;

export function searchPublicEvents(
  catalog: EventSearchCatalog,
  input: EventSearchInput,
  now = new Date(),
) {
  const { window, matches } = selectEvents(catalog, input, now);
  return {
    events: matches.slice(0, window.limit),
    dateWindow: { from: window.from, through: window.through, timeZone: "America/New_York" },
    pagination: {
      totalMatching: matches.length,
      returned: Math.min(matches.length, window.limit),
      limit: window.limit,
      truncated: matches.length > window.limit,
    },
    coverage: coverage(catalog, now),
    guidance,
  };
}

export function getPublicEvent(
  catalog: EventSearchCatalog,
  id: string,
  now = new Date(),
) {
  const { matches } = selectEvents(catalog, {}, now);
  return {
    event: matches.find((event) => event.id === id) ?? null,
    coverage: coverage(catalog, now),
    guidance,
  };
}

export function listPublicEventSources(catalog: EventSearchCatalog, now = new Date()) {
  return {
    sources: catalog.sourceRuns.map((source) => ({
      id: source.sourceId,
      organization: source.organization,
      collector: source.collector,
      status: source.status,
      attemptedAt: source.attemptedAt,
      lastSuccessfulAt: source.lastSuccessfulAt,
      published: source.published,
      reason: source.reason,
    })),
    coverage: coverage(catalog, now),
    guidance: "Source status describes snapshot processing, not a live request to the organizer. This is not complete regional event coverage.",
  };
}
