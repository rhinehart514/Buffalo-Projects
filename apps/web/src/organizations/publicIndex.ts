import {
  deriveOrganizationsFromEvidence,
  createOrganizationEvidenceLookup,
  type OrganizationIdentityEvidence,
} from "./identityEvidence";
import type { OrganizationProjectionReaders } from "./projections";

import { getIndexableEvents } from "@/events/publicIndex";
import type { PublishedEvent } from "@/events/schema";
import type { PublishedJob } from "@/jobs/publishedSnapshot";
import { getPublicJobs } from "@/jobs/read";
import { type OrganizationRecordV1 } from "@/organizationRecord/contracts";
import { organizationIdentity } from "@/publicData/identity";
/**
 * A read-only bridge for the period before organizationsV2 is populated.
 * These records are derived for one request from already-published Jobs and
 * Events; they are never written back or treated as Organization-owned facts.
 */
export interface DerivedOrganizationOptions {
  readonly readers?: Partial<OrganizationProjectionReaders>;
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
  if (!name) {
    return null;
  }
  return { id: organizationIdentity(name).id, name, observedAt: job.checkedAt };
}

function identityEvidence(
  options: DerivedOrganizationOptions,
): OrganizationIdentityEvidence[] {
  const readers: OrganizationProjectionReaders = {
    listJobs: () => getPublicJobs(),
    listEvents: () => getIndexableEvents(),
    ...options.readers,
  };
  return [
    ...readers.listJobs().flatMap((job) => {
      const entry = jobOrganization(job);
      return entry ? [entry] : [];
    }),
    ...readers.listEvents().map(eventOrganization),
  ];
}

export function derivePublicOrganizations(
  options: DerivedOrganizationOptions = {},
): readonly OrganizationRecordV1[] {
  return deriveOrganizationsFromEvidence(identityEvidence(options));
}

export function createDerivedPublicOrganizationLookup(
  options: DerivedOrganizationOptions = {},
) {
  return createOrganizationEvidenceLookup(identityEvidence(options));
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
