import { getIndexableEvents } from "@/events/publicIndex";
import type { PublishedEvent } from "@/events/schema";
import { jobPath, locationName } from "@/jobs/publicPresentation";
import type { PublishedJob } from "@/jobs/publishedSnapshot";
import { getPublicJobs } from "@/jobs/read";
import { eventPath, organizationPath } from "@/lib/pagePaths";
import {
  ORGANIZATION_CONTRACT_VERSION,
  type OrganizationEventReferenceV1,
  type OrganizationIdentityResolutionV1,
  type OrganizationJobReferenceV1,
  type OrganizationPublicProjectionV1,
  type OrganizationRecordV1,
  type OrganizationSourceConnectionV1,
  type OrganizationSourceReferenceV1,
} from "@/organizationRecord/contracts";
import {
  isPublicOrganization,
  validateOrganizationPolicy,
} from "@/organizationRecord/policy";
import { organizationIdentity } from "@/publicData/identity";
import { todayIso } from "@/time/buffaloDate";

export interface OrganizationProjectionReaders {
  /** Existing published Jobs read; this module never owns or writes Jobs. */
  readonly listJobs: () => readonly PublishedJob[];
  /** Existing published Events read; this module never owns or writes Events. */
  readonly listEvents: () => readonly PublishedEvent[];
}

export interface OrganizationProjectionOptions {
  readonly readers?: Partial<OrganizationProjectionReaders>;
  readonly resolutions?: readonly OrganizationIdentityResolutionV1[];
  readonly connectedSources?: readonly OrganizationSourceConnectionV1[];
  readonly generatedAt?: string;
}

export type OrganizationProjectionFailureReason =
  | "not-public"
  | "invalid-organization-policy";

export type OrganizationProjectionResult =
  | { readonly ok: true; readonly value: OrganizationPublicProjectionV1 }
  | {
      readonly ok: false;
      readonly reason: OrganizationProjectionFailureReason;
      readonly issues?: readonly string[];
    };

const DEFAULT_READERS: OrganizationProjectionReaders = {
  listJobs: () => getPublicJobs(),
  listEvents: () => getIndexableEvents(),
};

function sourceIdForJob(job: PublishedJob): string {
  return job.sourceId.trim();
}

function observedJobOrganizationId(job: PublishedJob): string | null {
  // An opening the Organization posted or corrected names the Organization.
  if (job.organizationRecord) {
    return job.organizationRecord.organizationId;
  }
  const name = job.employer?.trim();
  return name ? organizationIdentity(name).id : null;
}

function applyResolution(
  id: string,
  resolutions: readonly OrganizationIdentityResolutionV1[],
): string {
  let current = id;
  const visited = new Set<string>();
  for (;;) {
    if (visited.has(current)) {
      throw new Error(`Organization identity resolution cycle at ${current}`);
    }
    visited.add(current);
    const matches = resolutions.filter(
      (resolution) =>
        resolution.state === "active" && resolution.fromIdentityId === current,
    );
    if (matches.length === 0) {
      return current;
    }
    const targets = new Set(
      matches.map((resolution) => resolution.organizationId),
    );
    if (targets.size !== 1) {
      throw new Error(
        `Ambiguous Organization identity resolution for ${current}`,
      );
    }
    current = matches[0]!.organizationId;
  }
}

export function resolveOrganizationIdentityId(
  id: string,
  resolutions: readonly OrganizationIdentityResolutionV1[] = [],
): string {
  const normalized = id.trim();
  if (!normalized) {
    throw new Error("Organization identity id is required");
  }
  return applyResolution(normalized, resolutions);
}

/** The stable reference an Organization projection uses for one opening. */
export function jobRecordId(
  job: Pick<PublishedJob, "id" | "externalId" | "applicationUrl" | "url">,
): string {
  return job.id ?? job.externalId ?? job.applicationUrl ?? job.url ?? "";
}

function publicJobReference(job: PublishedJob): OrganizationJobReferenceV1 {
  return {
    recordType: "jobs.opening",
    recordId: jobRecordId(job),
    title: job.title?.trim() || "Opening",
    href: jobPath(job),
    locationLabel: locationName(job),
    sourceId: sourceIdForJob(job),
    sourceUrl: job.source.sourceUrl ?? job.source.url ?? null,
    observedAt: job.checkedAt,
  };
}

function publicEventReference(
  event: PublishedEvent,
): OrganizationEventReferenceV1 {
  return {
    recordType: "events.event",
    recordId: event.id,
    name: event.name.trim(),
    href: eventPath(event.id),
    occurrenceDates: Object.freeze([...event.occurrenceDates]),
    dateOrCadence: event.dateOrCadence,
    venueLabel: event.place?.label ?? (event.venue.trim() || null),
    sourceId: event.source.id,
    sourceUrl: event.source.canonicalUrl,
    observedAt: event.checkedAt,
  };
}

function uniqueSorted(values: Iterable<string>): string[] {
  return [
    ...new Set([...values].map((value) => value.trim()).filter(Boolean)),
  ].sort((left, right) => left.localeCompare(right));
}

function sourceReferences(
  jobs: readonly OrganizationJobReferenceV1[],
  events: readonly OrganizationEventReferenceV1[],
  connectedSources: readonly OrganizationSourceConnectionV1[],
): OrganizationSourceReferenceV1[] {
  const byId = new Map<string, OrganizationSourceReferenceV1>();
  for (const source of connectedSources) {
    if (source.status === "withdrawn" || source.status === "paused") {
      continue;
    }
    byId.set(source.sourceId, {
      sourceId: source.sourceId,
      ownerName: source.sourceOwnerName,
      canonicalUrl: source.canonicalUrl,
      observedAt: source.checkedAt ?? source.updatedAt,
      status: source.status === "failed" ? "failed" : "connected",
    });
  }
  for (const record of [...jobs, ...events]) {
    if (!byId.has(record.sourceId)) {
      byId.set(record.sourceId, {
        sourceId: record.sourceId,
        ownerName: "Source owner",
        canonicalUrl: record.sourceUrl ?? "",
        observedAt: record.observedAt,
        status: "observed",
      });
    }
  }
  return [...byId.values()]
    .filter((source) => source.canonicalUrl.length > 0)
    .sort((left, right) => left.sourceId.localeCompare(right.sourceId));
}

const NO_RESOLUTIONS: readonly OrganizationIdentityResolutionV1[] = [];

/** The published jobs and events grouped by the Organization they resolve to. */
interface ProjectionIndex {
  readonly jobs: ReadonlyMap<string, readonly PublishedJob[]>;
  readonly events: ReadonlyMap<string, readonly PublishedEvent[]>;
}

let lastIndex: {
  readonly jobs: readonly PublishedJob[];
  readonly events: readonly PublishedEvent[];
  readonly resolutions: readonly OrganizationIdentityResolutionV1[];
  readonly index: ProjectionIndex;
} | null = null;

function groupBy<T>(
  items: readonly T[],
  key: (item: T) => string | null,
): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const id = key(item);
    if (id === null) {
      continue;
    }
    const group = groups.get(id);
    if (group) {
      group.push(item);
    } else {
      groups.set(id, [item]);
    }
  }
  return groups;
}

/**
 * One pass over jobs and events instead of one per Organization. Listing
 * every Organization used to scan and re-hash every job for each of them,
 * which took seconds once there were a few hundred Organizations and a few
 * thousand jobs. The last index is kept while the same lists are passed, so a
 * caller that pins its readers (see `pinProjectionReaders`) builds it once.
 * A resolution that cannot be applied throws here, as it did per job before.
 */
function projectionIndex(
  jobs: readonly PublishedJob[],
  events: readonly PublishedEvent[],
  resolutions: readonly OrganizationIdentityResolutionV1[],
): ProjectionIndex {
  if (
    lastIndex?.jobs === jobs &&
    lastIndex.events === events &&
    lastIndex.resolutions === resolutions
  ) {
    return lastIndex.index;
  }
  const resolved = new Map<string, string>();
  const resolve = (id: string) => {
    let canonical = resolved.get(id);
    if (canonical === undefined) {
      canonical = resolveOrganizationIdentityId(id, resolutions);
      resolved.set(id, canonical);
    }
    return canonical;
  };
  const index: ProjectionIndex = {
    jobs: groupBy(jobs, (job) => {
      const observedId = observedJobOrganizationId(job);
      return observedId === null ? null : resolve(observedId);
    }),
    events: groupBy(events, (event) =>
      resolve(
        event.organizationRecord?.organizationId ?? event.organization.id,
      ),
    ),
  };
  lastIndex = { jobs, events, resolutions, index };
  return index;
}

/**
 * Options whose readers return the same lists on every call, read once. A
 * caller projecting many Organizations passes these so the published jobs
 * and events are read and indexed once rather than once per Organization.
 */
export function pinProjectionReaders<
  T extends { readonly readers?: Partial<OrganizationProjectionReaders> },
>(options: T): T & { readonly readers: OrganizationProjectionReaders } {
  const readers: OrganizationProjectionReaders = {
    ...DEFAULT_READERS,
    ...options.readers,
  };
  let jobs: readonly PublishedJob[] | undefined;
  let events: readonly PublishedEvent[] | undefined;
  return {
    ...options,
    readers: {
      listJobs: () => (jobs ??= readers.listJobs()),
      listEvents: () => (events ??= readers.listEvents()),
    },
  };
}

function organizationProjection(
  organization: OrganizationRecordV1,
  options: OrganizationProjectionOptions,
): OrganizationPublicProjectionV1 {
  const readers: OrganizationProjectionReaders = {
    ...DEFAULT_READERS,
    ...options.readers,
  };
  const resolutions = options.resolutions ?? NO_RESOLUTIONS;
  const canonicalId = resolveOrganizationIdentityId(
    organization.id,
    resolutions,
  );

  const index = projectionIndex(
    readers.listJobs(),
    readers.listEvents(),
    resolutions,
  );

  const jobs = (index.jobs.get(canonicalId) ?? [])
    .map(publicJobReference)
    .filter((job) => job.recordId.length > 0)
    .sort((left, right) => left.title.localeCompare(right.title));

  const today = todayIso();
  // Each event's next date is found once, not on every comparison.
  const events = (index.events.get(canonicalId) ?? [])
    .map((record) => {
      const event = publicEventReference(record);
      const next =
        event.occurrenceDates.find((date) => date >= today) ??
        event.occurrenceDates[0] ??
        "";
      return { event, next };
    })
    .sort(
      (left, right) =>
        left.next.localeCompare(right.next) ||
        left.event.name.localeCompare(right.event.name),
    )
    .map(({ event }) => event);

  const observedLocations = uniqueSorted([
    ...jobs.map((job) => job.locationLabel),
    ...events.flatMap((event) => (event.venueLabel ? [event.venueLabel] : [])),
  ]);

  const sources = sourceReferences(
    jobs,
    events,
    (options.connectedSources ?? []).filter(
      (source) => source.organizationId === organization.id,
    ),
  );
  const generatedAt = options.generatedAt ?? new Date().toISOString();
  const correctionHref = `${organizationPath(organization.slug)}/corrections`;

  return Object.freeze({
    schemaVersion: ORGANIZATION_CONTRACT_VERSION,
    projectionVersion: "1.0.0",
    generatedAt,
    organization: Object.freeze({
      id: organization.id,
      slug: organization.slug,
      displayName: organization.displayName,
      aliases: Object.freeze([...organization.aliases]),
      identityState: organization.identityState,
      lifecycle: organization.lifecycle,
      stewardship: organization.stewardship,
      canonicalWebsite: organization.canonicalWebsite,
      authoredDescription: organization.authoredDescription,
      authoredLinks: Object.freeze(
        organization.authoredLinks.map((link) => Object.freeze({ ...link })),
      ),
      revision: organization.revision,
    }),
    jobs: Object.freeze(jobs),
    events: Object.freeze(events),
    sources: Object.freeze(sources),
    observedLocations: Object.freeze(observedLocations),
    corrections: Object.freeze({
      href: correctionHref,
      note: "Organization-authored facts can be corrected by an authorized steward; source-owned records retain their source authority.",
    }),
  });
}

/** Build a public Organization Object from the existing published reads. */
export function buildOrganizationPublicProjection(
  organization: OrganizationRecordV1,
  options: OrganizationProjectionOptions = {},
): OrganizationPublicProjectionV1 {
  const issues = validateOrganizationPolicy(organization);
  if (issues.length > 0) {
    throw new Error(
      `Organization violates policy: ${issues
        .map(({ field, message }) => `${field}: ${message}`)
        .join("; ")}`,
    );
  }
  if (!isPublicOrganization(organization)) {
    throw new Error("Organization is not public");
  }
  return organizationProjection(organization, options);
}

/** Result form for route and adapter callers that prefer fail-closed reads. */
export function projectPublicOrganization(
  organization: OrganizationRecordV1,
  options: OrganizationProjectionOptions = {},
): OrganizationProjectionResult {
  const issues = validateOrganizationPolicy(organization);
  if (issues.length > 0) {
    return {
      ok: false,
      reason: "invalid-organization-policy",
      issues: issues.map(({ field, message }) => `${field}: ${message}`),
    };
  }
  if (!isPublicOrganization(organization)) {
    return { ok: false, reason: "not-public" };
  }
  return { ok: true, value: organizationProjection(organization, options) };
}
