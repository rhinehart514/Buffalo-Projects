import { counted } from "@/lib/counted";
import { TITLE_LIMIT } from "@/lib/searchSnippet";
import type { OrganizationPublicProjectionV1 } from "@/organizationRecord/contracts";

/**
 * A page earns a place in search when it says something beyond the name:
 * the team wrote about it, runs it, or it has live roles or events.
 */
export function isIndexableOrganization(projection: {
  readonly organization: Pick<
    OrganizationPublicProjectionV1["organization"],
    "authoredDescription" | "stewardship"
  >;
  readonly jobs: readonly object[];
  readonly events: readonly object[];
}): boolean {
  return (
    Boolean(projection.organization.authoredDescription?.trim()) ||
    projection.organization.stewardship === "stewarded" ||
    projection.jobs.length > 0 ||
    projection.events.length > 0
  );
}

/** When a job or event was first published, keyed by its record id. */
export interface ListingFirstSeen {
  readonly jobs: Readonly<Record<string, { firstSeenAt: string }>>;
  readonly events: Readonly<Record<string, { firstSeenAt: string }>>;
}

/**
 * When the page last changed. With the first-seen ledger, that is the
 * newest listing's first appearance (a listing the ledger has not folded in
 * yet counts from its check), so the date moves when a role or event is
 * added, not on every refresh. Source checks alone never date the page.
 * Without the ledger, the most recent check of any listing or source.
 */
export function organizationLastModified(
  projection: OrganizationPublicProjectionV1,
  firstSeen?: ListingFirstSeen,
): string | undefined {
  const stamps = firstSeen
    ? [
        ...projection.jobs.map(
          (job) => firstSeen.jobs[job.recordId]?.firstSeenAt ?? job.observedAt,
        ),
        ...projection.events.map(
          (event) =>
            firstSeen.events[event.recordId]?.firstSeenAt ?? event.observedAt,
        ),
      ]
    : [...projection.jobs, ...projection.events, ...projection.sources].map(
        (reference) => reference.observedAt,
      );
  let latest: string | undefined;
  for (const observedAt of stamps) {
    const timestamp = Date.parse(observedAt);
    if (
      Number.isFinite(timestamp) &&
      (!latest || timestamp > Date.parse(latest))
    ) {
      latest = observedAt;
    }
  }
  return latest;
}

/** Names the organization, then counts what it has on: its jobs, then its events. */
export function organizationTitle(
  projection: OrganizationPublicProjectionV1,
): string {
  const listed = [
    projection.jobs.length > 0
      ? counted(projection.jobs.length, "open job")
      : null,
    projection.events.length > 0
      ? counted(projection.events.length, "event")
      : null,
  ].filter(Boolean);
  const name = projection.organization.displayName;
  if (listed.length === 0) {
    return name;
  }
  // Long names keep the name and drop the qualifiers Google would cut off.
  // No "in Buffalo": many are in Batavia, Dunkirk or North Tonawanda.
  const candidates = [
    `${name}: ${listed.join(" and ")}`,
    `${name}: ${listed[0]}`,
  ];
  return (
    candidates.find((candidate) => candidate.length <= TITLE_LIMIT) ?? name
  );
}
