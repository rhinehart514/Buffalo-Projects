import { jobRecordId } from "./projections";

import type { PublishedEvent } from "@/events/schema";
import type { PublishedJob } from "@/jobs/publishedSnapshot";

/** Below these counts a share says more about chance than about practice. */
export const MIN_ORGANIZATION_ROLES = 3;
export const MIN_ORGANIZATION_NIGHTS = 2;
export const MIN_COMPARISON_ORGANIZATIONS = 5;

export interface PayTransparencyBenchmark {
  /** This organization's read postings that state pay. */
  readonly listed: number;
  readonly total: number;
  /** Share of every other employer's read postings that state pay. */
  readonly othersShare: number;
}

export interface EventClashBenchmark {
  /** Upcoming in-person nights shared with another host's event. */
  readonly shared: number;
  readonly total: number;
  /** The same share across every other host's upcoming in-person nights. */
  readonly othersShare: number;
}

/** The records an Organization page already lists, by projection reference. */
export interface ListedRecords {
  readonly jobs: readonly { readonly recordId: string }[];
  readonly events: readonly { readonly recordId: string }[];
}

export type BenchmarkEvent = Pick<
  PublishedEvent,
  "id" | "place" | "occurrenceDates" | "organization"
>;

export interface OrganizationBenchmarks {
  readonly pay: PayTransparencyBenchmark | null;
  readonly clashes: EventClashBenchmark | null;
}

/**
 * Only postings whose full text was read count. A missing pay field is not
 * evidence of missing pay: New York requires a range in the posting itself,
 * so an unread description could still state one.
 */
export function payTransparency(
  projection: ListedRecords,
  jobs: readonly PublishedJob[],
): PayTransparencyBenchmark | null {
  const own = new Set(projection.jobs.map((job) => job.recordId));
  let listed = 0;
  let total = 0;
  let othersListed = 0;
  let othersTotal = 0;
  const others = new Set<string>();
  for (const job of jobs) {
    if (job.facts.descriptionHash === null) {
      continue;
    }
    const statesPay = job.facts.pay !== null;
    if (own.has(jobRecordId(job))) {
      total += 1;
      listed += statesPay ? 1 : 0;
    } else {
      othersTotal += 1;
      othersListed += statesPay ? 1 : 0;
      others.add(job.employer?.trim() ?? "");
    }
  }
  if (
    total < MIN_ORGANIZATION_ROLES ||
    others.size < MIN_COMPARISON_ORGANIZATIONS
  ) {
    return null;
  }
  return { listed, total, othersShare: othersListed / othersTotal };
}

/**
 * Nights are calendar dates with an in-person occurrence on or after `today`.
 * Online and unplaced events cannot crowd a room, so they are not counted.
 */
function inPersonNights(
  events: readonly BenchmarkEvent[],
  today: string,
): Map<string, Set<string>> {
  const hostsByNight = new Map<string, Set<string>>();
  for (const event of events) {
    if (!event.place) {
      continue;
    }
    for (const date of event.occurrenceDates) {
      if (date < today) {
        continue;
      }
      const hosts = hostsByNight.get(date) ?? new Set<string>();
      hosts.add(event.organization.id);
      hostsByNight.set(date, hosts);
    }
  }
  return hostsByNight;
}

export function eventClashes(
  projection: ListedRecords,
  events: readonly BenchmarkEvent[],
  today: string,
): EventClashBenchmark | null {
  const own = new Set(projection.events.map((event) => event.recordId));
  const ownHosts = new Set(
    events
      .filter((event) => own.has(event.id))
      .map((event) => event.organization.id),
  );
  const hostsByNight = inPersonNights(events, today);
  let shared = 0;
  let total = 0;
  let othersShared = 0;
  let othersTotal = 0;
  const otherHosts = new Set<string>();
  for (const hosts of hostsByNight.values()) {
    const crowded = hosts.size > 1;
    for (const host of hosts) {
      if (ownHosts.has(host)) {
        total += 1;
        shared += crowded ? 1 : 0;
      } else {
        otherHosts.add(host);
        othersTotal += 1;
        othersShared += crowded ? 1 : 0;
      }
    }
  }
  if (
    total < MIN_ORGANIZATION_NIGHTS ||
    otherHosts.size < MIN_COMPARISON_ORGANIZATIONS
  ) {
    return null;
  }
  return { shared, total, othersShare: othersShared / othersTotal };
}

export function organizationBenchmarks(
  projection: ListedRecords,
  records: {
    readonly jobs: readonly PublishedJob[];
    readonly events: readonly BenchmarkEvent[];
    readonly today: string;
  },
): OrganizationBenchmarks {
  return {
    pay: payTransparency(projection, records.jobs),
    clashes: eventClashes(projection, records.events, records.today),
  };
}
