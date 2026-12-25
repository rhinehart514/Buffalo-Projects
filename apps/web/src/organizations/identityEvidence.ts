import { organizationHomepage } from "./marks";

import {
  freezeOrganizationRecord,
  ORGANIZATION_CONTRACT_VERSION,
  type OrganizationRecordV1,
} from "@/organizationRecord/contracts";
import { isReviewedOrganizationIdentity } from "@/publicData/identity";
import {
  organizationSlugPart,
  provisionalOrganizationSlug,
} from "@/publicData/organizationIdentity";

export interface OrganizationIdentityEvidence {
  readonly id: string;
  readonly name: string;
  readonly observedAt: string;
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
  const reviewed = isReviewedOrganizationIdentity(displayName);
  // Frozen like a stored record: one lookup answers many pages.
  return freezeOrganizationRecord({
    schemaVersion: ORGANIZATION_CONTRACT_VERSION,
    id: candidate.id,
    slug,
    displayName,
    aliases: names.filter((name) => name !== displayName),
    identityState: reviewed ? "reviewed" : "provisional",
    lifecycle: "active",
    stewardship: "unclaimed",
    canonicalWebsite: organizationHomepage(names),
    authoredDescription: null,
    authoredLinks: [],
    createdAt: candidate.firstSeenAt,
    updatedAt: candidate.lastSeenAt,
    revision: 0,
  });
}

export function deriveOrganizationsFromEvidence(
  evidence: readonly OrganizationIdentityEvidence[],
): readonly OrganizationRecordV1[] {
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

  for (const entry of evidence) {
    add(entry);
  }

  const bases = new Map<string, number>();
  for (const candidate of candidates.values()) {
    const displayName =
      [...candidate.names].sort((left, right) =>
        left.localeCompare(right),
      )[0] ?? "Organization";
    const base = organizationSlugPart(displayName);
    bases.set(base, (bases.get(base) ?? 0) + 1);
  }

  return [...candidates.values()]
    .map((candidate) => {
      const displayName =
        [...candidate.names].sort((left, right) =>
          left.localeCompare(right),
        )[0] ?? "Organization";
      const base = organizationSlugPart(displayName);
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

export function createOrganizationEvidenceLookup(
  evidence: readonly OrganizationIdentityEvidence[],
) {
  const organizations = deriveOrganizationsFromEvidence(evidence);
  const byIdentifier = new Map<string, OrganizationRecordV1>();
  for (const organization of organizations) {
    for (const identifier of [organization.id, organization.slug]) {
      if (!byIdentifier.has(identifier)) {
        byIdentifier.set(identifier, organization);
      }
    }
  }
  return (idOrSlug: string) => byIdentifier.get(idOrSlug.trim()) ?? null;
}
