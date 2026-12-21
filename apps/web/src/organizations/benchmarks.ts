import type { PublishedEvent } from "@/events/schema";

/** Below these counts a share says more about chance than about practice. */
export const MIN_ORGANIZATION_NIGHTS = 2;
export const MIN_COMPARISON_ORGANIZATIONS = 5;

export interface EventClashBenchmark {
  /** Upcoming in-person nights shared with another host's event. */
  readonly shared: number;
  readonly total: number;
  /** The same share across every other host's upcoming in-person nights. */
  readonly othersShare: number;
}

/** The records an Organization page already lists, by projection reference. */
export interface ListedRecords {
  readonly events: readonly { readonly recordId: string }[];
}

export type BenchmarkEvent = Pick<
  PublishedEvent,
  "id" | "place" | "occurrenceDates" | "organization"
>;

/**
 * Never how much of its pay an organization posts against other employers: a
 * posting our reader misread would accuse the employer in public (five pages
 * did, 12/21).
 */
export interface OrganizationBenchmarks {
  readonly clashes: EventClashBenchmark | null;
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
    readonly events: readonly BenchmarkEvent[];
    readonly today: string;
  },
): OrganizationBenchmarks {
  return {
    clashes: eventClashes(projection, records.events, records.today),
  };
}
