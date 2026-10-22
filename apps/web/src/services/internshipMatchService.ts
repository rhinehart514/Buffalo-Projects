import type { FirstSeenLedger } from "@/changes/firstSeen";
import { FIRST_SEEN_LEDGER, jobFirstSeenAt } from "@/changes/firstSeenLedger";
import { factWorkMode, skillTags } from "@/jobs/facts";
import type { PublicJob } from "@/jobs/publicJobSchema";
import {
  PUBLISHED_JOBS_SNAPSHOT,
  type PublishedJobsSnapshot,
} from "@/jobs/publishedSnapshot";
import type { Sector, WorkMode } from "@/jobs/schema";
import {
  compareCursorKeys,
  decodeCursor,
  encodeCursor,
  isPublishableActive,
  postingCursorKey,
  toPublicJob,
} from "@/jobs/searchHelpers";
import {
  matchStudent,
  type SkillReason,
  type StudentProfile,
} from "@/jobs/studentMatch";
import {
  studentOpportunity,
  type StudentOpportunity,
  type StudentTrack,
} from "@/jobs/studentTracks";
import { studyAreaOf, type StudyAreaSlug } from "@/jobs/studyAreas";

interface SnapshotOptions {
  snapshot?: PublishedJobsSnapshot;
  ledger?: FirstSeenLedger;
  now?: Date;
}

export interface StudentOpportunityQuery {
  track: StudentTrack | null;
  sector: Sector | null;
  area: StudyAreaSlug | null;
  workMode: WorkMode | null;
  skill: string | null;
  cursor: string | null;
  limit: number;
}

export interface PublicStudentOpportunity {
  track: StudentTrack;
  /** "posting" when the posting says it; "classified" for a Jev decision. */
  basis: StudentOpportunity["basis"];
  evidence: string;
  /** Study area of the work, or null when neither occupation nor title says. */
  area: StudyAreaSlug | null;
}

/** What every student response says about authority and privacy. */
export const STUDENT_GUIDANCE = {
  profileStored: false,
  privacy:
    "The profile is read once to rank openings and is not stored, logged, or shared. It accepts only fixed options and skill tags, so it cannot carry a name, school, contact detail, or resume.",
  applicationAuthority:
    "The student decides whether to apply. Buffalo Projects never applies, contacts an employer, confirms eligibility, or ranks students.",
  sourceAuthority:
    "Open the canonical application URL before acting; the credited source remains authoritative.",
} as const;

function activeJobs(options: SnapshotOptions) {
  const now = options.now ?? new Date();
  const snapshot = options.snapshot ?? PUBLISHED_JOBS_SNAPSHOT;
  return {
    snapshot,
    ledger: options.ledger ?? FIRST_SEEN_LEDGER,
    jobs: snapshot.jobs.filter((posting) => isPublishableActive(posting, now)),
  };
}

function publicOpportunity(
  opportunity: StudentOpportunity,
  area: StudyAreaSlug | null,
): PublicStudentOpportunity {
  return {
    track: opportunity.track,
    basis: opportunity.basis,
    evidence: opportunity.evidence,
    area,
  };
}

/**
 * Internships and early-career openings in the published snapshot, newest
 * first. Open to anyone; it reads only public postings.
 */
export function listStudentOpportunities(
  query: StudentOpportunityQuery,
  options: SnapshotOptions = {},
) {
  const { snapshot, ledger, jobs } = activeJobs(options);
  const cursor = decodeCursor(query.cursor);
  const skill = query.skill?.trim().toLowerCase() ?? null;

  const matching = jobs
    .flatMap((posting) => {
      const opportunity = studentOpportunity(posting);
      const area = opportunity ? studyAreaOf(posting) : null;
      if (
        !opportunity ||
        (query.area !== null && area !== query.area) ||
        (query.track !== null && opportunity.track !== query.track) ||
        (query.sector !== null && posting.sector !== query.sector) ||
        (query.workMode !== null && factWorkMode(posting) !== query.workMode) ||
        (skill !== null && !skillTags(posting).includes(skill))
      ) {
        return [];
      }
      const key = postingCursorKey(
        posting,
        jobFirstSeenAt(posting, snapshot.generatedAt, ledger),
      );
      return [{ posting, opportunity, area, key }];
    })
    .sort((left, right) => compareCursorKeys(left.key, right.key, "newest"));

  const afterCursor = cursor
    ? matching.filter(({ key }) => compareCursorKeys(key, cursor, "newest") > 0)
    : matching;
  const page = afterCursor.slice(0, query.limit);
  const hasMore = afterCursor.length > page.length;
  const last = page.at(-1);
  const counts = { internship: 0, "early-career": 0 };
  for (const { opportunity } of matching) {
    counts[opportunity.track] += 1;
  }

  return {
    opportunities: page.map(({ posting, opportunity, area, key }) => ({
      ...publicOpportunity(opportunity, area),
      job: toPublicJob(posting, key.firstSeenAt),
    })),
    pagination: {
      limit: query.limit,
      cursor: cursor ? ("provided" as const) : null,
      nextCursor: hasMore && last ? encodeCursor(last.key) : null,
      hasMore,
      totalMatching: matching.length,
    },
    coverage: {
      checkedAt: snapshot.generatedAt,
      activePostingCount: jobs.length,
      internshipCount: counts.internship,
      earlyCareerCount: counts["early-career"],
    },
  };
}

export interface PublicStudentMatch {
  opportunity: PublicStudentOpportunity;
  score: number;
  why: { skills: SkillReason[]; field: Sector | null };
  missing: SkillReason[];
  job: PublicJob;
}

/**
 * Rank student openings for one profile. Stateless: the profile goes in,
 * ranked public openings come out, and nothing about the student is kept.
 */
export function matchStudentOpportunities(
  profile: StudentProfile,
  options: SnapshotOptions = {},
) {
  const { snapshot, ledger, jobs } = activeJobs(options);
  const result = matchStudent(profile, jobs);
  const matches: PublicStudentMatch[] = result.matches.map((match) => ({
    opportunity: publicOpportunity(match.opportunity, match.area),
    score: match.score,
    why: { skills: match.skills, field: match.field },
    missing: match.missing,
    job: toPublicJob(
      match.job,
      jobFirstSeenAt(match.job, snapshot.generatedAt, ledger),
    ),
  }));
  return {
    tracks: result.tracks,
    matches,
    coverage: {
      checkedAt: snapshot.generatedAt,
      activePostingCount: jobs.length,
      consideredCount: result.consideredCount,
      returnedCount: matches.length,
    },
    guidance: STUDENT_GUIDANCE,
  };
}
