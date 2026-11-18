import type { OrganizationPublicProjectionV1 } from "./contracts";

import { publicPageUrl } from "@/lib/publicPages";
import { TITLE_LIMIT } from "@/lib/searchSnippet";

export function organizationPageUrl(slug: string): string {
  return publicPageUrl(`/organizations/${encodeURIComponent(slug)}`);
}

/** The JSON-LD node every page about this organization points at. */
export function organizationEntityId(slug: string): string {
  return `${organizationPageUrl(slug)}#organization`;
}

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

/** Names the organization first; job-only searches belong to the employer page. */
export function organizationTitle(
  projection: OrganizationPublicProjectionV1,
): string {
  const listed = [
    projection.events.length > 0 ? "events" : null,
    projection.jobs.length > 0 ? "open roles" : null,
  ].filter(Boolean);
  const name = projection.organization.displayName;
  // Long names keep the name and drop the qualifiers Google would cut off.
  const candidates = [
    listed.length > 0 ? `${name} in Buffalo: ${listed.join(" and ")}` : null,
    `${name} in Buffalo`,
  ].filter((candidate): candidate is string => candidate !== null);
  return (
    candidates.find((candidate) => candidate.length <= TITLE_LIMIT) ?? name
  );
}
