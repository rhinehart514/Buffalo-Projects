import {
  deriveOrganizationsFromEvidence,
  createOrganizationEvidenceLookup,
  type OrganizationIdentityEvidence,
} from "./identityEvidence";
import type { OrganizationProjectionReaders } from "./projections";

import type { PublishedEvent } from "@/events/schema";
import type { PublishedJob } from "@/jobs/publishedSnapshot";
import { type OrganizationRecordV1 } from "@/organizationRecord/contracts";
import { organizationIdentity } from "@/publicData/identity";
/**
 * Organizations no one has claimed or stored: derived for one request from
 * already-published Jobs and Events, never written back or treated as
 * Organization-owned facts.
 */
export interface DerivedOrganizationOptions {
  readonly readers: OrganizationProjectionReaders;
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
  jobs: readonly PublishedJob[],
  events: readonly PublishedEvent[],
): OrganizationIdentityEvidence[] {
  return [
    ...jobs.flatMap((job) => {
      const entry = jobOrganization(job);
      return entry ? [entry] : [];
    }),
    ...events.map(eventOrganization),
  ];
}

export function derivePublicOrganizations({
  readers,
}: DerivedOrganizationOptions): readonly OrganizationRecordV1[] {
  return deriveOrganizationsFromEvidence(
    identityEvidence(readers.listJobs(), readers.listEvents()),
  );
}

let lastLookup: {
  readonly jobs: readonly PublishedJob[];
  readonly events: readonly PublishedEvent[];
  readonly find: ReturnType<typeof createOrganizationEvidenceLookup>;
} | null = null;

/**
 * Every job, employer and Organization page looks one up. The lookup is kept
 * while the readers return the same lists, which they do until an opening or
 * event is added or gone (`readPublicJobs`, `getIndexableEvents`).
 */
export function createDerivedPublicOrganizationLookup({
  readers,
}: DerivedOrganizationOptions) {
  const jobs = readers.listJobs();
  const events = readers.listEvents();
  if (lastLookup?.jobs !== jobs || lastLookup.events !== events) {
    lastLookup = {
      jobs,
      events,
      find: createOrganizationEvidenceLookup(identityEvidence(jobs, events)),
    };
  }
  return lastLookup.find;
}

export function findDerivedPublicOrganization(
  idOrSlug: string,
  options: DerivedOrganizationOptions,
): OrganizationRecordV1 | null {
  if (!idOrSlug.trim()) {
    return null;
  }
  return createDerivedPublicOrganizationLookup(options)(idOrSlug);
}
