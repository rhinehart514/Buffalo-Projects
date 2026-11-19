import { eventOccurrence } from "./occurrence";
import {
  EventSourceRecordSchema,
  MAX_DESCRIPTION_LENGTH,
  type EventSourceRecord,
} from "./schema";

import { PUBLIC_SITE_URL } from "@/lib/publicPages";
import { organizationIdentity } from "@/publicData/identity";
import { localTimeLabel, todayIso } from "@/time/buffaloDate";

/**
 * What Organizations say about events (ADR 0006), applied when the events
 * index is read. A published event Offering is an event the Organization
 * posted itself; an Adjustment closes, moves or annotates an event a feed
 * listed. Neither is copied into a feed's records: the Organization stays the
 * author and the feeds stay exactly what their sources said.
 *
 * Organizations owns the records and Composition reads them, so this module
 * takes them as plain input and holds the one version this instance serves,
 * the way `liveRecords` holds the feeds' version.
 */

export interface OrganizationEventParty {
  readonly id: string;
  readonly name: string;
  /** Every identity id an event host name may resolve to for it. */
  readonly identityIds: readonly string[];
}

/** A published, unexpired event Offering. */
export interface OrganizationPostedEvent {
  readonly organizationId: string;
  readonly offeringId: string;
  readonly name: string;
  readonly description: string;
  readonly audience: string;
  /**
   * The Organization's own page for the event; null for a native event, whose
   * page on Buffalo Projects is where people sign up.
   */
  readonly url: string | null;
  readonly startsAt: string;
  readonly endsAt: string | null;
  readonly venue: string | null;
  /** People take a spot in the lineup on the event's page: a native event. */
  readonly lineup?: { readonly slotMinutes: number } | null;
  readonly updatedAt: string;
}

/** An Organization's correction to an event a feed listed. */
export interface OrganizationEventAdjustment {
  readonly organizationId: string;
  /** The source event's id. */
  readonly recordId: string;
  readonly closed: boolean;
  readonly location: string | null;
  readonly note: string | null;
  readonly updatedAt: string;
}

export interface OrganizationEventRecord {
  readonly readAt: string;
  readonly organizations: readonly OrganizationEventParty[];
  readonly postings: readonly OrganizationPostedEvent[];
  readonly adjustments: readonly OrganizationEventAdjustment[];
}

export const EMPTY_ORGANIZATION_EVENT_RECORD: OrganizationEventRecord = {
  readAt: "1970-01-01T00:00:00.000Z",
  organizations: [],
  postings: [],
  adjustments: [],
};

export interface ClosedEvent {
  /** The event as its source listed it, marked closed by the Organization. */
  readonly record: EventSourceRecord;
  readonly closedAt: string;
  readonly organizationName: string;
}

export interface ComposedEvents<Source extends EventSourceVersion> {
  readonly source: Source;
  /** Events an Organization closed, by id. They are not in `source.records`. */
  readonly closed: ReadonlyMap<string, ClosedEvent>;
}

/** The part of an events version this module reads and rewrites. */
export interface EventSourceVersion {
  readonly version: string;
  readonly records: readonly EventSourceRecord[];
}

/** The same event: same words once case, punctuation and spacing are gone. */
export function normalizedEventName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/&/gu, " and ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** The public id of an event an Organization posted. */
export function postedEventId(offeringId: string): string {
  return `posted-${offeringId.toLowerCase()}`;
}

/** A native event's own page, its link when the Organization gave none. */
export function postedEventPageUrl(offeringId: string): string {
  return `${PUBLIC_SITE_URL}/events/${postedEventId(offeringId)}`;
}

/** Whether an event id names one an Organization posted itself. */
export function isPostedEventId(id: string): boolean {
  return id.startsWith("posted-");
}

function clock(date: Date): string {
  // Newer ICU writes the space before AM/PM as a narrow no-break space.
  return localTimeLabel(date).replace(/[\u202f\u00a0]/gu, " ");
}

/**
 * The Organization's start and end as the wording event records carry, read
 * in Buffalo time: "2026-12-03 6:00 PM to 8:00 PM", or with both dates when it
 * runs past midnight.
 */
export function eventWording(startsAt: string, endsAt: string | null): string {
  const start = new Date(startsAt);
  const day = todayIso(start);
  if (!endsAt) {
    return `${day} ${clock(start)}`;
  }
  const end = new Date(endsAt);
  const endDay = todayIso(end);
  return endDay === day
    ? `${day} ${clock(start)} to ${clock(end)}`
    : `${day} ${clock(start)} to ${endDay} ${clock(end)}`;
}

function truncated(text: string): string {
  const flat = text.replace(/\s+/gu, " ").trim();
  return flat.length <= MAX_DESCRIPTION_LENGTH
    ? flat
    : `${flat.slice(0, MAX_DESCRIPTION_LENGTH - 1).trimEnd()}…`;
}

/** An event Offering as an event record, attributed to the Organization that posted it. */
export function postedEventRecord(
  party: OrganizationEventParty,
  posting: OrganizationPostedEvent,
  record: Pick<OrganizationEventRecord, "readAt">,
  alsoListedAt: string | null = null,
): EventSourceRecord | null {
  const wording = eventWording(posting.startsAt, posting.endsAt);
  const candidate: EventSourceRecord = {
    id: postedEventId(posting.offeringId),
    name: posting.name,
    eventFamily: party.name,
    type: "event",
    status: "upcoming",
    dateOrCadence: wording,
    host: party.name,
    venue: posting.venue ?? "",
    audience: posting.audience,
    sourceUrl: posting.url ?? postedEventPageUrl(posting.offeringId),
    imagePath: null,
    imageAlt: null,
    imageSourceUrl: null,
    startDate: wording.slice(0, 10),
    isRecurring: false,
    feedId: null,
    sourceCheckedAt: record.readAt,
    description: truncated(posting.description) || null,
    organizationRecord: {
      organizationId: party.id,
      organizationName: party.name,
      posted: true,
      statedAt: posting.updatedAt,
      location: posting.venue,
      note: null,
      closedAt: null,
      alsoListedAt,
      lineup: posting.lineup
        ? {
            slotMinutes: posting.lineup.slotMinutes,
            startsAt: posting.startsAt,
            endsAt: posting.endsAt,
          }
        : undefined,
    },
  };
  // An Offering a feed's contract would refuse (an http link) is left out
  // rather than breaking the index.
  return EventSourceRecordSchema.safeParse(candidate).success
    ? candidate
    : null;
}

function firstDate(record: EventSourceRecord): string | null {
  return eventOccurrence(record).dates[0] ?? record.startDate;
}

/**
 * Apply an Organization's record to the events feeds list.
 *
 * - An Adjustment applies only to an event the Organization hosts, so one team
 *   can never close or correct another host's events.
 * - A closed event leaves `records` and is kept in `closed` for its page.
 * - A posted event replaces a feed's copy of the same event (same Organization,
 *   same normalized name, same first date): the Organization's fields win and
 *   the feed's link stays as a fallback.
 */
export function composeOrganizationEvents<Source extends EventSourceVersion>(
  source: Source,
  record: OrganizationEventRecord,
): ComposedEvents<Source> {
  const parties = new Map<string, OrganizationEventParty>();
  for (const party of record.organizations) {
    for (const id of [party.id, ...party.identityIds]) {
      parties.set(id, party);
    }
  }
  const hostParty = new Map<string, OrganizationEventParty | null>();
  const partyOf = (event: EventSourceRecord) => {
    const host = event.host.trim();
    if (!host) {
      return null;
    }
    if (!hostParty.has(host)) {
      hostParty.set(host, parties.get(organizationIdentity(host).id) ?? null);
    }
    return hostParty.get(host) ?? null;
  };
  const adjustments = new Map(
    record.adjustments.map((entry) => [
      `${entry.organizationId}\u0000${entry.recordId}`,
      entry,
    ]),
  );

  const closed = new Map<string, ClosedEvent>();
  const kept: EventSourceRecord[] = [];
  for (const event of source.records) {
    const party = partyOf(event);
    const adjustment = party
      ? adjustments.get(`${party.id}\u0000${event.id}`)
      : undefined;
    if (!party || !adjustment) {
      kept.push(event);
      continue;
    }
    const adjusted: EventSourceRecord = {
      ...event,
      venue: adjustment.location ?? event.venue,
      organizationRecord: {
        organizationId: party.id,
        organizationName: party.name,
        posted: false,
        statedAt: adjustment.updatedAt,
        location: adjustment.location,
        note: adjustment.note,
        closedAt: adjustment.closed ? adjustment.updatedAt : null,
        alsoListedAt: null,
      },
    };
    if (adjustment.closed) {
      closed.set(event.id, {
        record: adjusted,
        closedAt: adjustment.updatedAt,
        organizationName: party.name,
      });
    } else {
      kept.push(adjusted);
    }
  }

  const posted: EventSourceRecord[] = [];
  const replaced = new Set<EventSourceRecord>();
  for (const posting of record.postings) {
    const party = record.organizations.find(
      (entry) => entry.id === posting.organizationId,
    );
    if (!party) {
      continue;
    }
    const name = normalizedEventName(posting.name);
    const date = eventWording(posting.startsAt, null).slice(0, 10);
    const same = kept.filter(
      (event) =>
        !replaced.has(event) &&
        partyOf(event)?.id === party.id &&
        normalizedEventName(event.name) === name &&
        firstDate(event) === date,
    );
    for (const event of same) {
      replaced.add(event);
    }
    const built = postedEventRecord(
      party,
      posting,
      record,
      same[0]?.sourceUrl ?? null,
    );
    if (built) {
      posted.push(built);
    } else {
      // Keep the feed's copy when the Organization's cannot be published.
      for (const event of same) {
        replaced.delete(event);
      }
    }
  }

  return {
    source: {
      ...source,
      version: `${source.version}+organizations:${record.readAt}`,
      records: [...kept.filter((event) => !replaced.has(event)), ...posted],
    },
    closed,
  };
}

let current: OrganizationEventRecord = EMPTY_ORGANIZATION_EVENT_RECORD;
let composed: {
  base: EventSourceVersion;
  record: OrganizationEventRecord;
  value: ComposedEvents<EventSourceVersion>;
} | null = null;

/** Serve `next` from now on. Called by Composition after it reads Organizations. */
export function adoptOrganizationEventRecord(
  next: OrganizationEventRecord,
): void {
  current = next;
}

export function resetOrganizationEventRecordForTests(): void {
  current = EMPTY_ORGANIZATION_EVENT_RECORD;
  composed = null;
}

function currentComposed<Source extends EventSourceVersion>(
  base: Source,
): ComposedEvents<Source> | null {
  if (current.postings.length === 0 && current.adjustments.length === 0) {
    return null;
  }
  if (composed?.base !== base || composed.record !== current) {
    composed = {
      base,
      record: current,
      value: composeOrganizationEvents(base, current),
    };
  }
  return composed.value as ComposedEvents<Source>;
}

/**
 * The events every reader uses by default: the feeds' records with what
 * Organizations have said applied. With nothing said it is `base` itself.
 */
export function withOrganizationEvents<Source extends EventSourceVersion>(
  base: Source,
): Source {
  return currentComposed(base)?.source ?? base;
}

/** An event an Organization closed, found by its id. */
export function findClosedEvent(
  id: string,
  base: EventSourceVersion,
): ClosedEvent | null {
  return currentComposed(base)?.closed.get(id) ?? null;
}
