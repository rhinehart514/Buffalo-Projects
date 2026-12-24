import type { FirstSeenLedger } from "@/changes/firstSeen";
import { FIRST_SEEN_LEDGER, jobFirstSeenAt } from "@/changes/firstSeenLedger";
import {
  annualMinimumPay,
  jobLicenses,
  jobOccupation,
  matchesFactFilters,
  skillTags,
  type SeniorityLevel,
} from "@/jobs/facts";
import { currentJobsSnapshot } from "@/jobs/organizationRecord";
import type { Shift } from "@/jobs/postingStatements";
import { collectionSlug } from "@/jobs/publicPresentation";
import type {
  PublishedJob,
  PublishedJobsSnapshot,
} from "@/jobs/publishedSnapshot";
import { type PublicJobsEvidenceStatus, readSearchJobs } from "@/jobs/read";
import {
  SECTORS,
  WORK_MODES,
  type CompensationPeriod,
  type EmploymentType,
  type OpportunityKind,
  type Sector,
  type SourceTier,
  type WorkMode,
} from "@/jobs/schema";
import {
  compareCursorKeys,
  decodeCursor,
  encodeCursor,
  isPublishableActive,
  postingCursorKey,
  toPublicJob,
  type CursorKey,
  type JobSort,
} from "@/jobs/searchHelpers";
import { jobSourceUrl } from "@/jobs/sourceRegistry";
import { employerJobsPath } from "@/lib/pagePaths";
import { publicPageUrl } from "@/lib/publicPages";
import { matchesWords } from "@/lib/wordMatch";
import { ensureOrganizationRecord } from "@/organizationRecord/said";
import { JOBS_ACCURACY_HISTORY } from "@/reports/accuracyHistory";
import { buildSourceScorecard } from "@/reports/sourceScorecard";
import { publishedSourceScorecard } from "@/reports/sourceScorecardLive";

export {
  JOB_SEARCH_DEFAULT_LIMIT,
  JOB_SEARCH_MAX_LIMIT,
} from "@buffalo/schema";

export const JOB_SECTORS = SECTORS;
export const JOB_WORK_MODES = WORK_MODES;

export interface JobSearchQuery {
  search: string | null;
  location: string | null;
  /** An employer or job board: matches the posting's employer or its source organization. */
  employer?: string | null;
  opportunityKind: OpportunityKind | null;
  sector: Sector | null;
  workMode: WorkMode | null;
  /** How the posting says the job is held: full_time, part_time, per_diem. */
  employmentType?: EmploymentType | null;
  sourceTier: SourceTier | null;
  minPay: number | null;
  compensationPeriod: CompensationPeriod | null;
  /** Minimum disclosed pay converted to a year, so hourly and annual pay compare. */
  minAnnualPay: number | null;
  /** Only postings that state their pay. */
  payDisclosed: boolean;
  /** Only postings that say, or Jev classified, no degree is needed (see noDegreeRequired). */
  noDegreeRequired: boolean;
  /** A seniority the posting states, or Jev classified past its gate. */
  seniority: SeniorityLevel | null;
  /** A skill tag read from the posting, such as "python" or "cdl". */
  skill: string | null;
  /** An O*NET-SOC or SOC code or prefix the posting's classified occupation starts with. */
  occupation: string | null;
  /** Only computer and tech-enabled occupations (see isTechJob). */
  techOnly: boolean;
  /** A license or certification the posting requires, such as "rn" or "cdl". */
  license?: string | null;
  /** A shift the posting says the job works. */
  shift?: Shift | null;
  /** Only postings that say they are entry level or need no experience. */
  entryLevel?: boolean;
  /** Only postings Buffalo Projects first published after this time. */
  newSince: Date | null;
  /** Only these posting IDs, so a caller holding IDs reads them without paging the index. */
  ids?: ReadonlySet<string> | null;
  sort: JobSort;
  cursor: string | null;
  limit: number;
}

/**
 * What a typed search reads: the title and employer, then what the posting
 * asks for in its own words (skills, licenses, "entry level") and the
 * occupation Jev classified it as, so "SQL" or "data analyst" finds a role
 * titled "Regional Analytics Analyst". Full description text stays out:
 * nearly every posting mentions Excel or "support".
 */
function searchableFields(posting: PublishedJob, includeDisplay: boolean) {
  return [
    posting.title,
    posting.employer,
    posting.source.organization,
    ...skillTags(posting),
    ...jobLicenses(posting),
    posting.facts.entryLevel ? "entry level" : null,
    jobOccupation(posting)?.title,
    ...(includeDisplay ? [posting.location.display] : []),
    posting.location.city,
    posting.location.region,
    posting.location.country,
  ];
}

function locationFields(posting: PublishedJob) {
  return [
    posting.location.city,
    posting.location.region,
    posting.location.country,
  ];
}

function matchesQuery(
  posting: PublishedJob,
  key: CursorKey,
  query: JobSearchQuery,
  includeDisplay: boolean,
): boolean {
  // Field comparisons first: word matching is the costly part of the scan.
  if (query.ids && !query.ids.has(posting.id ?? "")) {
    return false;
  }
  if (
    query.opportunityKind !== null &&
    posting.opportunityKind !== query.opportunityKind
  ) {
    return false;
  }
  if (query.sector !== null && posting.sector !== query.sector) {
    return false;
  }
  if (
    query.employmentType != null &&
    posting.employmentType !== query.employmentType
  ) {
    return false;
  }
  if (query.sourceTier !== null && posting.sourceTier !== query.sourceTier) {
    return false;
  }
  if (
    query.newSince !== null &&
    Date.parse(key.firstSeenAt) <= query.newSince.getTime()
  ) {
    return false;
  }
  if (
    query.search &&
    !matchesWords(searchableFields(posting, includeDisplay), query.search)
  ) {
    return false;
  }
  if (
    query.location &&
    !matchesWords(locationFields(posting), query.location)
  ) {
    return false;
  }
  if (
    query.employer &&
    !matchesWords(
      [posting.employer, posting.source.organization],
      query.employer,
    )
  ) {
    return false;
  }
  if (
    !matchesFactFilters(posting, {
      workMode: query.workMode,
      minPay: query.minPay,
      payPeriod: query.compensationPeriod,
      payDisclosed: query.payDisclosed,
      noDegreeRequired: query.noDegreeRequired,
      seniority: query.seniority,
      skill: query.skill,
      occupation: query.occupation,
      techOnly: query.techOnly,
      license: query.license ?? null,
      shift: query.shift ?? null,
      entryLevel: query.entryLevel ?? false,
    })
  ) {
    return false;
  }
  if (query.minAnnualPay !== null) {
    const annual = annualMinimumPay(posting);
    if (annual === null || annual < query.minAnnualPay) {
      return false;
    }
  }
  return true;
}

function publicCoverage(
  snapshot: PublishedJobsSnapshot,
  evidence: PublicJobsEvidenceStatus,
  activeCount: number,
  matchingCount: number,
  returnedCount: number,
) {
  return {
    checkedAt: snapshot.generatedAt,
    cacheReadStatus: "not-applicable" as const,
    cacheError: null,
    cacheDocumentsRead: 0,
    healthySourceCount: evidence.healthySourceCount,
    quarantinedSourceCount: 0,
    failedSourceCount: snapshot.coverage.failedSourceCount,
    staleSourceCount: evidence.staleSourceCount,
    evidenceStatus: evidence.status,
    expiredPostingCount: evidence.expiredPostingCount,
    seedPostingCount: 0,
    cachedPostingCount: 0,
    activePostingCount: activeCount,
    matchingPostingCount: matchingCount,
    returnedPostingCount: returnedCount,
  };
}

/**
 * Sources whose latest read failed. Without this, "M&T Bank" returned 0 jobs
 * with evidence "current" while M&T's Workday board answered every read with
 * a bot challenge (11/19 on): an empty result read as "no openings" when it
 * meant "not read". A search that names organizations gets theirs; any other
 * search, including none, gets every unread source, since any of them could
 * hold what it asked for. Before issue 337 an unnamed search got none while 29
 * sources had failed and about 25 had never been read.
 */
export interface UnreadJobSource {
  organization: string;
  status: "failed" | "retained";
  lastSuccessfulAt: string | null;
  reason: string | null;
}

function unreadSources(
  snapshot: PublishedJobsSnapshot,
  query: Pick<JobSearchQuery, "employer" | "search">,
): UnreadJobSource[] {
  const unread = snapshot.sourceRuns.filter(
    (run): run is typeof run & { status: "failed" | "retained" } =>
      run.status === "failed" || run.status === "retained",
  );
  const terms = [query.employer, query.search].filter((term): term is string =>
    Boolean(term?.trim()),
  );
  const named = snapshot.sourceRuns.filter((run) =>
    terms.some((term) => matchesWords([run.organization], term)),
  );
  return (
    named.length > 0 ? unread.filter((run) => named.includes(run)) : unread
  )
    .map((run) => ({
      organization: run.organization,
      status: run.status,
      lastSuccessfulAt: run.lastSuccessfulAt,
      reason: run.reason,
    }))
    .sort((left, right) => left.organization.localeCompare(right.organization));
}

/**
 * The failed source behind an employer page that has no openings to show,
 * so the page says "not read" instead of 404ing as if the employer had none.
 */
export function unreadEmployerSource(
  employerSlug: string,
  options: SnapshotOptions = {},
): (UnreadJobSource & { sourceUrl: string | null }) | null {
  const snapshot = options.snapshot ?? currentJobsSnapshot();
  const run = snapshot.sourceRuns.find(
    (candidate) =>
      candidate.status === "failed" &&
      collectionSlug(candidate.organization) === employerSlug,
  );
  return run
    ? {
        organization: run.organization,
        status: "failed",
        lastSuccessfulAt: run.lastSuccessfulAt,
        reason: run.reason,
        sourceUrl: jobSourceUrl(run.sourceId),
      }
    : null;
}

interface SnapshotOptions {
  snapshot?: PublishedJobsSnapshot;
  ledger?: FirstSeenLedger;
}

const TOP_EMPLOYERS = 10;

/**
 * Who posts the most of what matched, across every matching posting, not just
 * the page. Without it agents answered "who is hiring most" by searching
 * employer after employer: 22 to 26 calls (aao suite, 2026-12-08).
 */
function topEmployers(
  postings: readonly { posting: { employer: string | null } }[],
) {
  const counts = new Map<string, number>();
  for (const { posting } of postings) {
    if (posting.employer) {
      counts.set(posting.employer, (counts.get(posting.employer) ?? 0) + 1);
    }
  }
  return [...counts]
    .sort(([a, left], [b, right]) => right - left || a.localeCompare(b))
    .slice(0, TOP_EMPLOYERS)
    .map(([employer, openings]) => ({
      employer,
      openings,
      url: publicPageUrl(employerJobsPath(collectionSlug(employer))),
    }));
}

/** Search the same published, active corpus used by the public jobs page. */
export function searchJobs(
  query: JobSearchQuery,
  options: SnapshotOptions & { now?: Date; transport?: "rest" | "mcp" } = {},
) {
  const now = options.now ?? new Date();
  const snapshot = options.snapshot ?? currentJobsSnapshot();
  const ledger = options.ledger ?? FIRST_SEEN_LEDGER;
  const cursor = decodeCursor(query.cursor);
  const publicRead = readSearchJobs(now, snapshot, options.transport ?? "mcp");
  const activePostings = publicRead.jobs;
  const matchingPostings = activePostings
    .map((posting) => ({
      posting,
      key: postingCursorKey(
        posting,
        jobFirstSeenAt(posting, snapshot.generatedAt, ledger),
      ),
    }))
    .filter(({ posting, key }) =>
      matchesQuery(posting, key, query, options.transport !== "rest"),
    )
    .sort((left, right) => compareCursorKeys(left.key, right.key, query.sort));
  const afterCursor = cursor
    ? matchingPostings.filter(
        ({ key }) => compareCursorKeys(key, cursor, query.sort) > 0,
      )
    : matchingPostings;
  const page = afterCursor.slice(0, query.limit);
  const hasMore = afterCursor.length > page.length;
  const last = page.at(-1);
  return {
    jobs: page.map(({ posting, key }) => toPublicJob(posting, key.firstSeenAt)),
    pagination: {
      limit: query.limit,
      cursor: cursor ? "provided" : null,
      nextCursor: hasMore && last ? encodeCursor(last.key) : null,
      hasMore,
      totalMatching: matchingPostings.length,
    },
    employers: topEmployers(matchingPostings),
    coverage: publicCoverage(
      snapshot,
      publicRead.evidence,
      activePostings.length,
      matchingPostings.length,
      page.length,
    ),
    unreadSources: unreadSources(snapshot, query),
  };
}

/** The async read: it first brings in what Organizations have said (a no-op in a moment). */
export async function searchPublishedJobs(
  query: JobSearchQuery,
  options: SnapshotOptions & { now?: Date } = {},
) {
  await ensureOrganizationRecord();
  return searchJobs(query, options);
}

export function getPublishedJobById(
  id: string,
  options: SnapshotOptions & { now?: Date } = {},
) {
  const now = options.now ?? new Date();
  const snapshot = options.snapshot ?? currentJobsSnapshot();
  const posting = snapshot.jobs.find(
    (candidate) => candidate.id === id && isPublishableActive(candidate, now),
  );
  if (!posting) {
    return null;
  }
  return toPublicJob(
    posting,
    jobFirstSeenAt(
      posting,
      snapshot.generatedAt,
      options.ledger ?? FIRST_SEEN_LEDGER,
    ),
  );
}

export function listPublishedJobSources(
  options: {
    snapshot?: PublishedJobsSnapshot;
    /** summary leaves out each source's quality breakdown, which agents rarely need and which makes the list too large for some clients. */
    detail?: "summary" | "full";
  } = {},
) {
  const full = (options.detail ?? "full") === "full";
  const snapshot = options.snapshot ?? currentJobsSnapshot();
  const scorecard = options.snapshot
    ? buildSourceScorecard(options.snapshot, JOBS_ACCURACY_HISTORY)
    : publishedSourceScorecard();
  const quality = new Map(
    scorecard.sources.map(({ sourceId, postings, stated, audit }) => [
      sourceId,
      { postings, stated, audit },
    ]),
  );
  return {
    checkedAt: snapshot.generatedAt,
    coverage: snapshot.coverage,
    sources: snapshot.sourceRuns.map((run) => {
      const source = {
        sourceId: run.sourceId,
        organization: run.organization,
        status: run.status,
        attemptedAt: run.attemptedAt,
        lastSuccessfulAt: run.lastSuccessfulAt,
        publishedPostingCount: run.published,
        reason: run.reason,
      };
      return full
        ? { ...source, quality: quality.get(run.sourceId) ?? null }
        : source;
    }),
  };
}
