import { publishedJob } from "./facts";
import {
  normalizeCompensation,
  normalizeJobPosting,
  normalizeLocation,
} from "./normalize";
import { jobPath, jobSlug, publicCityName } from "./publicPresentation";
import {
  PUBLISHED_JOBS_SNAPSHOT,
  type PublishedJob,
  type PublishedJobsSnapshot,
} from "./publishedSnapshot";
import type { JobOrganizationRecord, JobSourceRun } from "./schema";

import { PUBLIC_SITE_URL } from "@/lib/publicPages";
import { isFreshAnswer } from "@/organizationRecord/employerAnswer";
import {
  currentOrganizationRecord,
  type OrganizationRecordRead,
} from "@/organizationRecord/said";
import { findWnyMunicipality } from "@/places/wnyMunicipalities";
import { organizationIdentity } from "@/publicData/identity";
import { ORGANIZATION_SOURCE_PREFIX } from "@/publicData/jobIds";

/**
 * What Organizations say about jobs (ADR 0006), applied when the jobs index is
 * read. A published job Offering is an opening the Organization posted itself;
 * an Adjustment corrects, closes or annotates a role a source listed. Neither
 * is ever copied into a source snapshot: the Organization stays the author and
 * the base snapshot stays exactly what the sources said.
 *
 * The records come from `organizationRecord/said`, which holds the one version
 * this instance serves.
 */

/** An Organization whose record is being applied, as the jobs index knows it. */
export interface OrganizationJobParty {
  readonly id: string;
  readonly name: string;
  /** Every identity id an opening's employer name may resolve to for it. */
  readonly identityIds: readonly string[];
}

/** A published, unexpired job Offering. */
export interface OrganizationPostedJob {
  readonly organizationId: string;
  readonly offeringId: string;
  readonly title: string;
  readonly description: string;
  /** Where to apply; null when people apply by email or phone instead. */
  readonly url: string | null;
  readonly applyEmail?: string | null;
  readonly applyPhone?: string | null;
  readonly deadline: string | null;
  /** Pay exactly as the Organization typed it. */
  readonly pay: string | null;
  readonly location: string | null;
  readonly publishedAt: string | null;
  readonly updatedAt: string;
  /** Set once it is no longer open: filled, or its team never answered. */
  readonly off?: {
    readonly at: string;
    readonly why: "filled" | "unanswered";
  } | null;
}

/** An Organization's correction to a role a source listed. */
export interface OrganizationJobAdjustment {
  readonly organizationId: string;
  /** The source opening's record id: `job.id`, as Organizations lists it. */
  readonly recordId: string;
  readonly closed: boolean;
  readonly pay: string | null;
  readonly location: string | null;
  readonly note: string | null;
  readonly updatedAt: string;
}

export interface OrganizationJobRecord {
  /** When Organizations was read; the postings were last confirmed then. */
  readonly readAt: string;
  readonly organizations: readonly OrganizationJobParty[];
  readonly postings: readonly OrganizationPostedJob[];
  readonly adjustments: readonly OrganizationJobAdjustment[];
}

export interface ClosedJob {
  /** The opening as its source listed it, marked closed by the Organization. */
  readonly job: PublishedJob;
  readonly closedAt: string;
  readonly organizationName: string;
  /** It came down because nobody said it was still open. */
  readonly unanswered?: boolean;
}

export interface ComposedJobs {
  readonly snapshot: PublishedJobsSnapshot;
  /** Openings an Organization closed, by job slug. They are not in `snapshot`. */
  readonly closed: ReadonlyMap<string, ClosedJob>;
}

function trim(value: string | null | undefined): string {
  return (value ?? "").trim();
}

/** The same role: same words once case, punctuation and spacing are gone. */
export function normalizedRoleTitle(title: string | null): string {
  return trim(title)
    .toLowerCase()
    .replace(/&/gu, " and ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** The job's own record id, which is what an Adjustment names. */
export function adjustmentRecordId(
  job: Pick<PublishedJob, "id" | "externalId" | "applicationUrl" | "url">,
): string {
  return job.id ?? job.externalId ?? job.applicationUrl ?? job.url ?? "";
}

/**
 * Pay the Organization typed is the employer's own statement, so wording such
 * as "anticipated" does not turn it into an estimate; a source's pay keeps
 * that rule. The words stay as typed, and amounts are read only when they read
 * as a rate (see `normalizeCompensation`).
 */
function statedCompensation(pay: string): PublishedJob["compensation"] {
  const parsed = normalizeCompensation(pay);
  if (!parsed) {
    return null;
  }
  return {
    ...parsed,
    provenance: parsed.provenance === "unknown" ? "unknown" : "disclosed",
  };
}

/** A job Offering as an opening, attributed to the Organization that posted it. */
export function postedJob(
  party: OrganizationJobParty,
  posting: OrganizationPostedJob,
  record: Pick<OrganizationJobRecord, "readAt">,
  alsoListedAt: string | null = null,
): PublishedJob {
  const sourceId = `${ORGANIZATION_SOURCE_PREFIX}${party.id}`;
  const contact = {
    applyEmail: posting.applyEmail ?? null,
    applyPhone: posting.applyPhone ?? null,
  };
  const base = publishedJob(
    normalizeJobPosting({
      source: {
        sourceId,
        organization: party.name,
        sourceUrl: posting.url ?? undefined,
        sourceTier: "organization-posted",
        sector: "unknown",
        verifiedAt: record.readAt,
      },
      externalId: posting.offeringId,
      title: posting.title,
      employer: party.name,
      url: posting.url,
      applicationUrl: posting.url,
      description: posting.description,
      location: posting.location,
      deadline: posting.deadline,
      postedAt: posting.publishedAt,
      freshness: "current",
      opportunityKind: "job",
    }),
    record.readAt,
    "source-reported",
  );
  const pay = posting.pay ? statedCompensation(posting.pay) : null;
  const job: PublishedJob = {
    ...base,
    compensation: pay,
    organizationRecord: {
      organizationId: party.id,
      organizationName: party.name,
      posted: true,
      statedAt: posting.updatedAt,
      payStated: pay !== null,
      location: posting.location,
      note: null,
      closedAt: null,
      alsoListedAt,
      ...contact,
    },
  };
  if (posting.url) {
    return job;
  }
  // With no link to send people to, the job's own page is where they learn
  // how to apply, so every reader still gets one address that works.
  const page = `${PUBLIC_SITE_URL}${jobPath(job)}`;
  return {
    ...job,
    url: page,
    applicationUrl: page,
    source: { ...job.source, sourceUrl: page },
  };
}

/** Where an Organization says a role is, re-pinned only if a known place names it. */
function correctedLocation(
  job: PublishedJob,
  said: string,
): PublishedJob["location"] {
  const named = normalizeLocation(said);
  const candidate = { ...named, workMode: job.location.workMode };
  const resolves =
    named.city !== null &&
    findWnyMunicipality(named.city) !== null &&
    publicCityName({ ...job, location: candidate }) !== null;
  return resolves ? candidate : job.location;
}

function adjustedJob(
  job: PublishedJob,
  party: OrganizationJobParty,
  adjustment: OrganizationJobAdjustment,
): PublishedJob {
  const pay = adjustment.pay ? statedCompensation(adjustment.pay) : null;
  const record: JobOrganizationRecord = {
    organizationId: party.id,
    organizationName: party.name,
    posted: false,
    statedAt: adjustment.updatedAt,
    payStated: pay !== null,
    location: adjustment.location,
    note: adjustment.note,
    closedAt: adjustment.closed ? adjustment.updatedAt : null,
    alsoListedAt: null,
    applyEmail: null,
    applyPhone: null,
  };
  return {
    ...job,
    // What the Organization states replaces what the source posted.
    compensation: pay ?? job.compensation,
    facts: pay ? { ...job.facts, pay: null } : job.facts,
    location: adjustment.location
      ? correctedLocation(job, adjustment.location)
      : job.location,
    organizationRecord: record,
  };
}

/**
 * Apply an Organization's record to the jobs a source snapshot lists.
 *
 * - An Adjustment applies only to a role of the Organization that made it, so
 *   one team can never close or correct another employer's openings.
 * - A closed role leaves `jobs` and is kept in `closed` so its page can say so.
 * - A posted opening replaces the source's copy of the same role (same
 *   Organization, same normalized title) when exactly one source row matches:
 *   the Organization's fields win and the source's link stays as a fallback.
 *   With several matches it cannot say which is the same role, so all stay.
 * - A posted opening that is filled leaves with the copy it replaced, unless
 *   the source listed that copy afterwards, or gives it no date and the
 *   answer has gone stale. One nobody answered for leaves
 *   alone: what the employer's own site lists still stands.
 */
export function composeOrganizationJobs(
  base: PublishedJobsSnapshot,
  record: OrganizationJobRecord,
): ComposedJobs {
  const parties = new Map<string, OrganizationJobParty>();
  for (const party of record.organizations) {
    for (const id of [party.id, ...party.identityIds]) {
      parties.set(id, party);
    }
  }
  const employerParty = new Map<string, OrganizationJobParty | null>();
  const partyOf = (job: PublishedJob): OrganizationJobParty | null => {
    const name = trim(job.employer ?? job.source.organization);
    if (!name) {
      return null;
    }
    if (!employerParty.has(name)) {
      employerParty.set(
        name,
        parties.get(organizationIdentity(name).id) ?? null,
      );
    }
    return employerParty.get(name) ?? null;
  };
  const adjustments = new Map(
    record.adjustments.map((entry) => [
      `${entry.organizationId}\u0000${entry.recordId}`,
      entry,
    ]),
  );

  const closed = new Map<string, ClosedJob>();
  const kept: PublishedJob[] = [];
  for (const job of base.jobs) {
    const party = partyOf(job);
    const adjustment = party
      ? adjustments.get(`${party.id}\u0000${adjustmentRecordId(job)}`)
      : undefined;
    if (!party || !adjustment) {
      kept.push(job);
      continue;
    }
    const adjusted = adjustedJob(job, party, adjustment);
    if (adjustment.closed) {
      // Keyed by the address the source listing already has, so its page
      // finds this and says it is closed.
      closed.set(jobSlug(job), {
        job: adjusted,
        closedAt: adjustment.updatedAt,
        organizationName: party.name,
      });
    } else {
      kept.push(adjusted);
    }
  }

  const sourceRuns: JobSourceRun[] = [];
  const posted: PublishedJob[] = [];
  const replaced = new Set<PublishedJob>();
  for (const party of record.organizations) {
    const own = record.postings.filter(
      (posting) => posting.organizationId === party.id,
    );
    if (own.length === 0) {
      continue;
    }
    for (const posting of own) {
      const title = normalizedRoleTitle(posting.title);
      const same = kept.filter(
        (job) =>
          !replaced.has(job) &&
          partyOf(job)?.id === party.id &&
          normalizedRoleTitle(job.title) === title,
      );
      const source = same.length === 1 ? same[0] : undefined;
      if (posting.off) {
        const { at, why } = posting.off;
        const closing = {
          closedAt: at,
          organizationName: party.name,
          unanswered: why === "unanswered",
        };
        const job = postedJob(party, posting, record);
        closed.set(jobSlug(job), { job, ...closing });
        if (
          source &&
          why === "filled" &&
          (source.postedAt
            ? Date.parse(source.postedAt) <= Date.parse(at)
            : isFreshAnswer(at, Date.parse(record.readAt)))
        ) {
          replaced.add(source);
          closed.set(jobSlug(source), { job: source, ...closing });
        }
        continue;
      }
      if (source) {
        replaced.add(source);
      }
      posted.push(
        postedJob(
          party,
          posting,
          record,
          source ? (source.applicationUrl ?? source.url) : null,
        ),
      );
    }
    const listed = own.filter((posting) => !posting.off).length;
    if (listed === 0) {
      continue;
    }
    sourceRuns.push({
      sourceId: `${ORGANIZATION_SOURCE_PREFIX}${party.id}`,
      organization: party.name,
      collector: "organization-offerings",
      status: "healthy",
      attemptedAt: record.readAt,
      lastSuccessfulAt: record.readAt,
      observed: listed,
      published: listed,
      previous: 0,
      reason: null,
    });
  }

  const jobs = [...kept.filter((job) => !replaced.has(job)), ...posted];
  const orgSources = sourceRuns.length;
  return {
    snapshot: {
      ...base,
      jobs,
      sourceRuns: [...base.sourceRuns, ...sourceRuns],
      coverage: {
        ...base.coverage,
        activePostingCount:
          base.coverage.activePostingCount + jobs.length - base.jobs.length,
        sourceReportedPostingCount:
          base.coverage.sourceReportedPostingCount + posted.length,
        sourceCount: base.coverage.sourceCount + orgSources,
        healthySourceCount: base.coverage.healthySourceCount + orgSources,
      },
    },
    closed,
  };
}

let composed: {
  base: PublishedJobsSnapshot;
  said: OrganizationRecordRead;
  value: ComposedJobs | null;
} | null = null;

/** The part of what Organizations say that Jobs applies. */
export function organizationJobRecord(
  read: OrganizationRecordRead,
): OrganizationJobRecord {
  return {
    readAt: read.readAt,
    organizations: read.organizations,
    postings: read.offerings.flatMap((offering) =>
      offering.kind === "job" &&
      (offering.url || offering.applyEmail || offering.applyPhone)
        ? [
            {
              organizationId: offering.organizationId,
              offeringId: offering.id,
              title: offering.title,
              description: offering.description,
              url: offering.url,
              deadline: offering.deadline,
              pay: offering.pay,
              applyEmail: offering.applyEmail,
              applyPhone: offering.applyPhone,
              location: offering.location,
              publishedAt: offering.publishedAt,
              updatedAt: offering.updatedAt,
              off: offering.off,
            },
          ]
        : [],
    ),
    adjustments: read.adjustments.flatMap((adjustment) =>
      adjustment.recordType === "jobs.opening"
        ? [
            {
              organizationId: adjustment.organizationId,
              recordId: adjustment.recordId,
              closed: adjustment.closed,
              pay: adjustment.pay,
              location: adjustment.location,
              note: adjustment.note,
              updatedAt: adjustment.updatedAt,
            },
          ]
        : [],
    ),
  };
}

function currentComposed(
  base: PublishedJobsSnapshot = PUBLISHED_JOBS_SNAPSHOT,
): ComposedJobs | null {
  const said = currentOrganizationRecord();
  if (composed?.base !== base || composed.said !== said) {
    const record = organizationJobRecord(said);
    composed = {
      base,
      said,
      value:
        record.postings.length === 0 && record.adjustments.length === 0
          ? null
          : composeOrganizationJobs(base, record),
    };
  }
  return composed.value;
}

/**
 * The jobs snapshot every reader uses by default: the sources' snapshot, with
 * what Organizations have said applied. With nothing said it is the source
 * snapshot itself, so a deployment without Organizations reads exactly as
 * before.
 */
export function currentJobsSnapshot(
  base: PublishedJobsSnapshot = PUBLISHED_JOBS_SNAPSHOT,
): PublishedJobsSnapshot {
  return currentComposed(base)?.snapshot ?? base;
}

/** An opening an Organization closed, found by its job slug. */
export function findClosedJob(
  slug: string,
  base: PublishedJobsSnapshot = PUBLISHED_JOBS_SNAPSHOT,
): ClosedJob | null {
  return currentComposed(base)?.closed.get(slug) ?? null;
}
