import type { OrganizationPublicProjectionV1 } from "./contracts";

import { TITLE_LIMIT } from "@/lib/searchSnippet";

export const ORGANIZATION_SITE_URL = "https://buffaloprojects.com";

export function organizationPageUrl(slug: string): string {
  return `${ORGANIZATION_SITE_URL}/organizations/${encodeURIComponent(slug)}`;
}

/** The JSON-LD node every page about this organization points at. */
export function organizationEntityId(slug: string): string {
  return `${organizationPageUrl(slug)}#organization`;
}

/**
 * A page earns a place in search when it says something beyond the name:
 * the team wrote about it, runs it, or it has live roles or events.
 */
export function isIndexableOrganization(
  projection: OrganizationPublicProjectionV1,
): boolean {
  return (
    Boolean(projection.organization.authoredDescription?.trim()) ||
    projection.organization.stewardship === "stewarded" ||
    projection.jobs.length > 0 ||
    projection.events.length > 0
  );
}

/** The most recent check of any listing or source behind the page. */
export function organizationLastModified(
  projection: OrganizationPublicProjectionV1,
): string | undefined {
  let latest: string | undefined;
  for (const { observedAt } of [
    ...projection.jobs,
    ...projection.events,
    ...projection.sources,
  ]) {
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
