// What a person asked to hear about ("Tell me about the next one", "Tell me
// when it opens") against what the index has listed since. Pure: the same
// matches fill the in-app list and the alert email. Nothing here is guessed
// by a model; a match is a shared series, a shared host at a shared venue, or
// the same employer with the same role title.

import {
  interestExpired,
  targetKey,
  type Interest,
  type InterestMatch,
} from "./contracts";

import type { FirstSeenEntries } from "@/changes/firstSeen";
import { eventIdDate } from "@/events/identity";
import { isVenueUnknown } from "@/events/venues";
import { isEmployerNameOptedOut } from "@/jobs/employerOptOuts";
import { canonicalTitle } from "@/jobs/normalize";
import { normalizedRoleTitle } from "@/jobs/organizationRecord";

export interface MatchableJob {
  id: string;
  title: string;
  employer: string;
  organizationId: string;
  location: string | null;
  pay: string | null;
  detailPath: string;
}

export interface MatchableEvent {
  id: string;
  seriesKey?: string | undefined;
  name: string;
  host: string;
  organizationId: string;
  venue: string;
  placeId: string | null;
  upcomingDate?: string | null | undefined;
  dateOrCadence: string;
  detailPath: string;
}

/** A role's title as the person saw it: their stored label is "Title at Employer". */
export function titleFromLabel(
  label: string,
): { title: string; employer: string } | null {
  const at = label.lastIndexOf(" at ");
  if (at <= 0) {
    return null;
  }
  const title = label.slice(0, at).trim();
  const employer = label.slice(at + 4).trim();
  return title && employer ? { title, employer } : null;
}

function sameTitle(a: string, b: string): boolean {
  const left = canonicalTitle(a);
  const right = canonicalTitle(b);
  const plain = normalizedRoleTitle(a);
  return (
    (left !== null && left === right) ||
    (plain !== "" && plain === normalizedRoleTitle(b))
  );
}

function venueKey(event: MatchableEvent): string | null {
  if (event.placeId) {
    return `place:${event.placeId}`;
  }
  return isVenueUnknown(event.venue)
    ? null
    : `venue:${event.venue.trim().toLowerCase()}`;
}

function eventMatch(
  interest: Interest,
  candidate: MatchableEvent,
  target: MatchableEvent | undefined,
): string | null {
  if (
    candidate.organizationId !== interest.target.organizationId ||
    candidate.id === interest.target.id
  ) {
    return null;
  }
  const name = interest.label || "the one you asked about";
  const series =
    (target?.seriesKey !== undefined &&
      target.seriesKey === candidate.seriesKey) ||
    eventIdDate(candidate.id).base === eventIdDate(interest.target.id).base;
  if (series) {
    return `Same series as ${name}`;
  }
  const venue = target ? venueKey(target) : null;
  return venue !== null && venue === venueKey(candidate)
    ? `Same host, same place as ${name}`
    : null;
}

export interface MatchInput {
  interests: readonly Interest[];
  jobs: readonly MatchableJob[];
  events: readonly MatchableEvent[];
  /** First-seen ledger entries: a match must be listed after the person asked. */
  ledger: { jobs: FirstSeenEntries; events: FirstSeenEntries };
  now: Date;
  /** Ids already told to the person, by interest key. */
  told?: Readonly<Record<string, readonly string[]>> | undefined;
}

/**
 * New listings for every live "notify" interest. Expired interests match
 * nothing. A listing counts once per interest, and only when the ledger first
 * saw it after the person said so.
 */
export function matchInterests(input: MatchInput): InterestMatch[] {
  const eventsById = new Map(input.events.map((event) => [event.id, event]));
  const matches: InterestMatch[] = [];
  for (const interest of input.interests) {
    if (interest.level !== "notify" || interestExpired(interest, input.now)) {
      continue;
    }
    const key = targetKey(interest.target);
    const told = new Set(input.told?.[key] ?? []);
    const fresh = (entries: FirstSeenEntries, id: string): string | null => {
      const entry = entries[id];
      return entry &&
        entry.removedAt === null &&
        entry.firstSeenAt > interest.createdAt
        ? entry.firstSeenAt
        : null;
    };
    if (interest.target.kind === "event") {
      const target = eventsById.get(interest.target.id);
      for (const event of input.events) {
        const listedAt = fresh(input.ledger.events, event.id);
        const because = eventMatch(interest, event, target);
        if (
          !listedAt ||
          !because ||
          !event.upcomingDate ||
          told.has(event.id)
        ) {
          continue;
        }
        matches.push({
          interestKey: key,
          kind: "event",
          id: event.id,
          because,
          title: event.name,
          organization: event.host,
          details: [event.dateOrCadence, event.venue]
            .filter((part) => part && !isVenueUnknown(part))
            .slice(0, 2),
          path: event.detailPath,
          listedAt,
        });
      }
    } else if (interest.target.kind === "job") {
      const said = titleFromLabel(interest.label);
      if (!said) {
        continue;
      }
      for (const job of input.jobs) {
        const listedAt = fresh(input.ledger.jobs, job.id);
        if (
          !listedAt ||
          job.organizationId !== interest.target.organizationId ||
          job.id === interest.target.id ||
          !sameTitle(job.title, said.title) ||
          isEmployerNameOptedOut(job.employer) ||
          told.has(job.id)
        ) {
          continue;
        }
        matches.push({
          interestKey: key,
          kind: "job",
          id: job.id,
          because: `${job.employer} posted ${said.title} again`,
          title: job.title,
          organization: job.employer,
          details: [job.location ?? "", job.pay ?? ""].filter(Boolean),
          path: job.detailPath,
          listedAt,
        });
      }
    }
  }
  return matches.sort((a, b) => b.listedAt.localeCompare(a.listedAt));
}
