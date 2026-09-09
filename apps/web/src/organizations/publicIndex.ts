import {
  ORGANIZATION_CONTRACT_VERSION,
  type OrganizationRecordV1,
} from "./contracts";
import type { OrganizationProjectionReaders } from "./projections";

import type { PublishedEvent } from "@/events/pipeline";
import { INDEXABLE_EVENTS } from "@/events/publicIndex";
import { getPublicJobs } from "@/jobs/publicIndex";
import type { PublishedJob } from "@/jobs/publishedSnapshot";
import {
  PUBLIC_IDENTITY_REGISTRY,
  createPublicIdentityRegistry,
  organizationIdentity,
} from "@/publicData/identity";

/**
 * A read-only bridge for the period before organizationsV2 is populated.
 * These records are derived for one request from already-published Jobs and
 * Events; they are never written back or treated as Organization-owned facts.
 */
export interface DerivedOrganizationOptions {
  readonly readers?: Partial<OrganizationProjectionReaders>;
}

function slugPart(value: string): string {
  return (
    value
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase()
      .replace(/&/g, " and ")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 100) || "organization"
  );
}

function stableHash(value: string): string {
  let hash = 2_166_136_261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16_777_619);
  }
  return (hash >>> 0).toString(36);
}

export function provisionalOrganizationSlug(
  displayName: string,
  identityId: string,
  collides = false,
): string {
  const base = slugPart(displayName);
  return collides ? `${base}-${stableHash(identityId)}` : base;
}

function eventOrganization(event: PublishedEvent): {
  readonly id: string;
  readonly name: string;
  readonly observedAt: string;
} {
  return {
    id: event.organization.id,
    name: event.organization.name,
    observedAt: event.checkedAt,
  };
}

function jobOrganization(job: PublishedJob): {
  readonly id: string;
  readonly name: string;
  readonly observedAt: string;
} | null {
  const name = job.employer?.trim();
  const sourceId = job.sourceId.trim();
  if (!name || !sourceId) {
    return null;
  }
  try {
    return {
      id: organizationIdentity(name, { sourceId }).id,
      name,
      observedAt: job.checkedAt,
    };
  } catch {
    return null;
  }
}

interface Candidate {
  readonly id: string;
  names: Set<string>;
  firstSeenAt: string;
  lastSeenAt: string;
}

function isEarlier(left: string, right: string): boolean {
  return Date.parse(left) < Date.parse(right);
}

function isLater(left: string, right: string): boolean {
  return Date.parse(left) > Date.parse(right);
}

function derivedRecord(
  candidate: Candidate,
  slug: string,
): OrganizationRecordV1 {
  const names = [...candidate.names].sort((left, right) =>
    left.localeCompare(right),
  );
  const displayName = names[0] ?? "Organization";
  const reviewed = PUBLIC_IDENTITY_REGISTRY.organizations.has(
    displayName
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase()
      .replace(/&/g, " and ")
      .replace(/[^a-z0-9]+/g, " ")
      .trim(),
  );
  return {
    schemaVersion: ORGANIZATION_CONTRACT_VERSION,
    id: candidate.id,
    slug,
    displayName,
    aliases: names.filter((name) => name !== displayName),
    identityState: reviewed ? "reviewed" : "provisional",
    lifecycle: "active",
    stewardship: "unclaimed",
    canonicalWebsite: null,
    authoredDescription: null,
    authoredLinks: [],
    createdAt: candidate.firstSeenAt,
    updatedAt: candidate.lastSeenAt,
    revision: 0,
  };
}

export function derivePublicOrganizations(
  options: DerivedOrganizationOptions = {},
): readonly OrganizationRecordV1[] {
  const readers: OrganizationProjectionReaders = {
    listJobs: () => getPublicJobs(),
    listEvents: () => INDEXABLE_EVENTS,
    ...options.readers,
  };
  const candidates = new Map<string, Candidate>();
  const add = (entry: { id: string; name: string; observedAt: string }) => {
    const id = entry.id.trim();
    const name = entry.name.trim();
    if (!id || !name) {
      return;
    }
    const current = candidates.get(id);
    if (current) {
      current.names.add(name);
      if (isEarlier(entry.observedAt, current.firstSeenAt)) {
        current.firstSeenAt = entry.observedAt;
      }
      if (isLater(entry.observedAt, current.lastSeenAt)) {
        current.lastSeenAt = entry.observedAt;
      }
      return;
    }
    candidates.set(id, {
      id,
      names: new Set([name]),
      firstSeenAt: entry.observedAt,
      lastSeenAt: entry.observedAt,
    });
  };

  for (const job of readers.listJobs()) {
    const entry = jobOrganization(job);
    if (entry) {
      add(entry);
    }
  }
  for (const event of readers.listEvents()) {
    add(eventOrganization(event));
  }

  const bases = new Map<string, number>();
  for (const candidate of candidates.values()) {
    const displayName =
      [...candidate.names].sort((left, right) =>
        left.localeCompare(right),
      )[0] ?? "Organization";
    const base = slugPart(displayName);
    bases.set(base, (bases.get(base) ?? 0) + 1);
  }

  return [...candidates.values()]
    .map((candidate) => {
      const displayName =
        [...candidate.names].sort((left, right) =>
          left.localeCompare(right),
        )[0] ?? "Organization";
      const base = slugPart(displayName);
      return derivedRecord(
        candidate,
        provisionalOrganizationSlug(
          displayName,
          candidate.id,
          (bases.get(base) ?? 0) > 1,
        ),
      );
    })
    .sort((left, right) => left.displayName.localeCompare(right.displayName));
}

/** Build one operation-scoped index, preserving canonical and legacy lookups. */
export function createDerivedPublicOrganizationLookup(
  options: DerivedOrganizationOptions = {},
): (idOrSlug: string) => OrganizationRecordV1 | null {
  const organizations = derivePublicOrganizations(options);
  const byIdentifier = new Map<string, OrganizationRecordV1 | null>();
  const byId = new Map(organizations.map((record) => [record.id, record]));
  for (const organization of organizations) {
    for (const identifier of [organization.id, organization.slug]) {
      if (!byIdentifier.has(identifier)) {
        byIdentifier.set(identifier, organization);
      }
    }
  }

  // Canonical IDs/slugs take precedence over source-scoped legacy aliases.
  const unreviewed = createPublicIdentityRegistry({});
  const events = options.readers?.listEvents?.() ?? INDEXABLE_EVENTS;
  for (const event of events) {
    const legacy = organizationIdentity(
      event.organization.name,
      { sourceId: event.source.id },
      unreviewed,
    );
    if (legacy.id === event.organization.id) {
      continue;
    }
    for (const identifier of [
      legacy.id,
      provisionalOrganizationSlug(legacy.name, legacy.id, true),
    ]) {
      if (!byIdentifier.has(identifier)) {
        byIdentifier.set(identifier, byId.get(event.organization.id) ?? null);
      }
    }
  }
  return (idOrSlug) => byIdentifier.get(idOrSlug.trim()) ?? null;
}

export function findDerivedPublicOrganization(
  idOrSlug: string,
  options: DerivedOrganizationOptions = {},
): OrganizationRecordV1 | null {
  if (!idOrSlug.trim()) {
    return null;
  }
  return createDerivedPublicOrganizationLookup(options)(idOrSlug);
}

export const getPublicOrganizations = derivePublicOrganizations;
