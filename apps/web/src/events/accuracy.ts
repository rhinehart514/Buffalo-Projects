import { exactDuplicatePairs } from "./dedupe";
import { eventDateRange, parseLocalEventTiming } from "./eventTiming";
import { localDate, localWallMinutes } from "./ics";
import { pageFactsVenue, type PageEventFacts } from "./jsonLd";
import type { EventSourceRecord, PublishedEvent } from "./schema";
import { matchPageEvent, type SourcePageRead } from "./sourcePage";
import { isVenuePlaceholder, REGISTERED_ONLY_SUFFIX } from "./venues";

/**
 * The automated events audit: a published event compared with its own
 * source page's structured data, field by field, in the categories of the
 * 2026-10-19 manual audit. Pure; the script does the reading.
 */

export type EventAuditErrorType =
  | "removed"
  | "cancelled-still-listed"
  | "wrong-date"
  | "wrong-end-date"
  | "wrong-time"
  | "wrong-venue";

export interface EventAuditError {
  type: EventAuditErrorType;
  severity: "material" | "minor";
  ours: string;
  source: string;
}

export interface EventAuditResult {
  id: string;
  name: string;
  feedId: string | null;
  sourceUrl: string;
  verdict: "exact" | "error" | "unverifiable";
  errors: EventAuditError[];
  /** Why a result is unverifiable, in plain words. */
  note: string | null;
}

type AuditedEvent = Pick<
  PublishedEvent,
  | "id"
  | "name"
  | "feedId"
  | "sourceUrl"
  | "dateOrCadence"
  | "startDate"
  | "venue"
>;

function hasTime(iso: string): boolean {
  return /T\d{2}:\d{2}/.test(iso);
}

function localDateOf(iso: string): string | null {
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    return iso;
  }
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : localDate(date);
}

function clock(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  return `${hour % 12 || 12}:${String(minutes % 60).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
}

const ONLINE = /\b(?:online|virtual|zoom|webinar|livestream)\b/i;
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
  "suite",
  "floor",
]);

function words(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((word) => word.length > 1 && !STOPWORDS.has(word)),
  );
}

/**
 * A room with no building ("Community Room", "Meeting Room B", "Auditorium"):
 * LibCal states only the room in its JSON-LD, so it cannot contradict a
 * branch name.
 */
const ROOM_ONLY =
  /^(?:the\s+)?(?:[a-z]+\s+)?(?:room|auditorium|lobby|classroom|lounge)(?:\s+[a-z0-9]{1,3})?$/i;

function venueErrors(ours: string, facts: PageEventFacts): EventAuditError[] {
  const stated = pageFactsVenue(facts);
  if (!stated) {
    return [];
  }
  const oursTrimmed = ours.trim();
  const statedPlace = facts.attendance === "online" ? null : facts.place;
  if (!oursTrimmed) {
    return [
      {
        type: "wrong-venue",
        severity: statedPlace ? "material" : "minor",
        ours: "(blank)",
        source: stated,
      },
    ];
  }
  if (isVenuePlaceholder(oursTrimmed)) {
    return [
      {
        type: "wrong-venue",
        severity: "minor",
        ours: oursTrimmed,
        source: stated,
      },
    ];
  }
  const oursOnline = ONLINE.test(oursTrimmed);
  const oursPlace = oursTrimmed
    .split(/\s+and\s+/i)
    .filter((part) => !ONLINE.test(part))
    .join(" ");
  if (statedPlace && !oursPlace && oursOnline) {
    return [
      {
        type: "wrong-venue",
        severity: "material",
        ours: oursTrimmed,
        source: stated,
      },
    ];
  }
  if (
    !statedPlace &&
    facts.attendance === "online" &&
    oursPlace &&
    !oursOnline
  ) {
    return [
      {
        type: "wrong-venue",
        severity: "material",
        ours: oursTrimmed,
        source: stated,
      },
    ];
  }
  if (statedPlace && oursPlace && !ROOM_ONLY.test(statedPlace.trim())) {
    const theirs = words(statedPlace);
    // "Buffalo, NY (address shared with registered participants)" states the
    // same city as a source that hides the street: both reduce to no words.
    const ourWords = [...words(oursPlace.replace(REGISTERED_ONLY_SUFFIX, ""))];
    const sameCityOnly = theirs.size === 0 && ourWords.length === 0;
    if (!sameCityOnly && !ourWords.some((word) => theirs.has(word))) {
      return [
        {
          type: "wrong-venue",
          severity: "material",
          ours: oursTrimmed,
          source: stated,
        },
      ];
    }
  }
  return [];
}

/** Compares one published event with one read of its source page. */
export function auditEvent(
  event: AuditedEvent,
  read: SourcePageRead,
  today: string,
): EventAuditResult {
  const base = {
    id: event.id,
    name: event.name,
    feedId: event.feedId,
    sourceUrl: event.sourceUrl,
  };
  if (read.outcome === "gone") {
    return {
      ...base,
      verdict: "error",
      errors: [
        {
          type: "removed",
          severity: "material",
          ours: `listed for ${event.startDate}`,
          source: `HTTP ${read.httpStatus}`,
        },
      ],
      note: null,
    };
  }
  if (read.outcome === "failed") {
    return {
      ...base,
      verdict: "unverifiable",
      errors: [],
      note: `source unreadable: ${read.reason}`,
    };
  }
  const facts = matchPageEvent(read.events, { ...event, today }, localDateOf);
  if (!facts?.startDate) {
    return {
      ...base,
      verdict: "unverifiable",
      errors: [],
      note:
        read.events.length === 0
          ? "the source page publishes no schema.org Event data"
          : "no event on the source page matches this one",
    };
  }
  const errors: EventAuditError[] = [];
  if (facts.status === "cancelled") {
    errors.push({
      type: "cancelled-still-listed",
      severity: "material",
      ours: `listed for ${event.startDate}`,
      source: "eventStatus EventCancelled",
    });
  }
  const sourceDate = localDateOf(facts.startDate);
  if (sourceDate && sourceDate !== event.startDate) {
    errors.push({
      type: "wrong-date",
      severity: "material",
      ours: event.dateOrCadence,
      source: facts.startDate,
    });
  }
  const timing = parseLocalEventTiming(event.dateOrCadence, event.startDate);
  if (
    sourceDate === event.startDate &&
    hasTime(facts.startDate) &&
    timing?.startMinutes != null
  ) {
    const sourceMinutes = localWallMinutes(new Date(facts.startDate));
    if (sourceMinutes !== timing.startMinutes) {
      errors.push({
        type: "wrong-time",
        severity: "material",
        ours: clock(timing.startMinutes),
        source: clock(sourceMinutes),
      });
    }
  }
  const sourceEnd = facts.endDate ? localDateOf(facts.endDate) : null;
  if (
    sourceDate &&
    sourceDate === event.startDate &&
    sourceEnd &&
    sourceEnd > sourceDate
  ) {
    const oursEnd =
      eventDateRange(event.dateOrCadence)?.endDate ??
      timing?.endDate ??
      event.startDate;
    // An overnight event (7 PM to 1 AM) ends the next day without being multi-day.
    const overnight =
      timing?.endDate === sourceEnd &&
      hasTime(facts.endDate!) &&
      timing.endMinutes !== null;
    if (oursEnd !== sourceEnd && !overnight) {
      errors.push({
        type: "wrong-end-date",
        severity: "material",
        ours: event.dateOrCadence,
        source: `${facts.startDate} to ${facts.endDate}`,
      });
    }
  }
  errors.push(...venueErrors(event.venue, facts));
  return {
    ...base,
    verdict: errors.length > 0 ? "error" : "exact",
    errors,
    note: null,
  };
}

/** Upcoming dated events from today through `days` ahead. */
export function auditPopulation(
  events: readonly PublishedEvent[],
  today: string,
  days: number,
): PublishedEvent[] {
  const end = new Date(`${today}T12:00:00Z`);
  end.setUTCDate(end.getUTCDate() + days);
  const last = end.toISOString().slice(0, 10);
  return events
    .filter(
      (event) =>
        event.startDate !== null &&
        event.startDate >= today &&
        event.startDate <= last,
    )
    .sort((left, right) => left.id.localeCompare(right.id));
}

function sameTimes(left: EventSourceRecord, right: EventSourceRecord): boolean {
  const a = parseLocalEventTiming(left.dateOrCadence, left.startDate);
  const b = parseLocalEventTiming(right.dateOrCadence, right.startDate);
  return (
    a !== null &&
    b !== null &&
    a.startMinutes !== null &&
    a.startDate === b.startDate &&
    a.startMinutes === b.startMinutes &&
    a.endMinutes === b.endMinutes
  );
}

/** "The Exchange at Beverly Gray" named inside the other listing's title or venue. */
function namesVenueOf(
  record: EventSourceRecord,
  other: EventSourceRecord,
): boolean {
  const place = record.venue.split(",")[0]?.trim().toLowerCase() ?? "";
  if (place.length < 4 || ONLINE.test(place) || isVenuePlaceholder(place)) {
    return false;
  }
  return `${other.name} ${other.venue}`.toLowerCase().includes(place);
}

/**
 * For the audit only (nothing is merged on it): the refresh's exact pairs,
 * plus pairs from two sources with identical start and end times where one
 * listing's place name appears in the other's title or venue. This catches
 * the 2026-10-19 clinics in data published before the Squarespace reader
 * kept street addresses.
 */
export function likelyDuplicatePairs(
  population: readonly EventSourceRecord[],
  today: string,
): { left: EventSourceRecord; right: EventSourceRecord }[] {
  const pairs = exactDuplicatePairs(population, today);
  const seen = new Set(
    pairs.map((pair) => [pair.left.id, pair.right.id].sort().join("|")),
  );
  population.forEach((left, index) => {
    for (const right of population.slice(index + 1)) {
      const key = [left.id, right.id].sort().join("|");
      if (
        !seen.has(key) &&
        (left.feedId ?? "curated") !== (right.feedId ?? "curated") &&
        sameTimes(left, right) &&
        (namesVenueOf(left, right) || namesVenueOf(right, left))
      ) {
        seen.add(key);
        pairs.push({ left, right });
      }
    }
  });
  return pairs;
}

export interface EventsAuditSummary {
  sampled: number;
  verified: number;
  exact: number;
  withError: number;
  withMaterialError: number;
  unverifiable: number;
  byType: Partial<Record<EventAuditErrorType, number>>;
  /** Same times and place from two sources (see likelyDuplicatePairs); no fetch. */
  duplicatePairs: { left: string; right: string }[];
  /** Upcoming events in the population with a blank venue. */
  blankVenues: string[];
}

export function summarizeEventsAudit(
  results: readonly EventAuditResult[],
  population: readonly EventSourceRecord[],
  today: string,
): EventsAuditSummary {
  const byType: Partial<Record<EventAuditErrorType, number>> = {};
  for (const result of results) {
    for (const type of new Set(result.errors.map((error) => error.type))) {
      byType[type] = (byType[type] ?? 0) + 1;
    }
  }
  return {
    sampled: results.length,
    verified: results.filter((result) => result.verdict !== "unverifiable")
      .length,
    exact: results.filter((result) => result.verdict === "exact").length,
    withError: results.filter((result) => result.verdict === "error").length,
    withMaterialError: results.filter((result) =>
      result.errors.some((error) => error.severity === "material"),
    ).length,
    unverifiable: results.filter((result) => result.verdict === "unverifiable")
      .length,
    byType,
    duplicatePairs: likelyDuplicatePairs(population, today).map((pair) => ({
      left: pair.left.id,
      right: pair.right.id,
    })),
    blankVenues: population
      .filter((record) => record.venue.trim() === "")
      .map((record) => record.id),
  };
}

function percent(part: number, whole: number): string {
  return whole === 0 ? "n/a" : `${((part / whole) * 100).toFixed(1)}%`;
}

export function eventsAuditMarkdown(
  summary: EventsAuditSummary,
  results: readonly EventAuditResult[],
  meta: { today: string; days: number; seed: string; population: number },
): string {
  const lines = [
    `# Events audit, ${meta.today}`,
    "",
    `Population: ${meta.population} dated events from ${meta.today} through the next ${meta.days} days. Sample: ${summary.sampled} (seed \`${meta.seed}\`).`,
    "",
    `- Verified against the source: ${summary.verified}; unverifiable: ${summary.unverifiable}`,
    `- Exact: ${summary.exact}`,
    `- Any error: ${summary.withError} (${percent(summary.withError, summary.verified)} of verified)`,
    `- Material error: ${summary.withMaterialError} (${percent(summary.withMaterialError, summary.verified)} of verified)`,
    ...Object.entries(summary.byType).map(
      ([type, count]) => `- ${type}: ${count}`,
    ),
    `- Duplicate pairs (same times and place from two sources; whole population): ${summary.duplicatePairs.length}`,
    `- Blank venues (whole population): ${summary.blankVenues.length}`,
    "",
  ];
  const errors = results.filter((result) => result.verdict === "error");
  if (errors.length > 0) {
    lines.push("| Event | Error | Ours | Source |", "|---|---|---|---|");
    for (const result of errors) {
      for (const error of result.errors) {
        lines.push(
          `| \`${result.id}\` | ${error.type} (${error.severity}) | ${error.ours.replace(/\|/g, "/")} | ${error.source.replace(/\|/g, "/")} |`,
        );
      }
    }
    lines.push("");
  }
  const unverifiable = results.filter(
    (result) => result.verdict === "unverifiable",
  );
  if (unverifiable.length > 0) {
    lines.push(
      "Unverifiable:",
      ...unverifiable.map((result) => `- \`${result.id}\`: ${result.note}`),
      "",
    );
  }
  for (const pair of summary.duplicatePairs) {
    lines.push(`Duplicate: \`${pair.left}\` and \`${pair.right}\``);
  }
  return lines.join("\n");
}
