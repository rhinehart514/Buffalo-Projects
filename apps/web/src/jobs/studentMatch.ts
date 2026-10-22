import { z } from "zod";

import { factWorkMode } from "./facts";
import {
  FACT_WORK_MODES,
  SECTORS,
  type JobSkill,
  type PublishedJob,
  type Sector,
} from "./schema";
import { SCHOOL_YEARS, type SchoolYear } from "./schoolYears";
import {
  STUDENT_TRACKS,
  studentOpportunity,
  type StudentOpportunity,
  type StudentTrack,
} from "./studentTracks";
import {
  STUDY_AREA_SLUGS,
  studyAreaOf,
  type StudyAreaSlug,
  STUDY_AREAS,
} from "./studyAreas";

import {
  SKILL_TAGS,
  skillLabel,
  skillTagSchema,
} from "@/projects/skills/vocabulary";

/**
 * A student's side of a match. Every field is a fixed option or a tag from
 * the shared skill vocabulary, and unknown keys are rejected, so a request
 * has no place for a name, school, contact detail, resume, or free text.
 * The profile is read once to rank openings and never stored.
 */
export { SCHOOL_YEARS, type SchoolYear };

/** Sectors a student can pick: every board sector that names a field. */
export const STUDENT_FIELDS = SECTORS.filter(
  (sector) => sector !== "unknown" && sector !== "multi_sector_board",
);

export const STUDENT_MATCH_MAX_LIMIT = 50;
export const STUDENT_MATCH_DEFAULT_LIMIT = 20;

export const studentProfileSchema = z
  .object({
    year: z
      .enum(SCHOOL_YEARS)
      .describe(
        "Where the student is in school. It sets which tracks are shown by default.",
      ),
    skills: z
      .array(skillTagSchema)
      .max(30)
      .default([])
      .describe(
        'Skills the student has, as tags from the shared vocabulary, such as "python", "excel", or "autocad".',
      ),
    fields: z
      .array(z.enum(STUDENT_FIELDS as [Sector, ...Sector[]]))
      .max(8)
      .default([])
      .describe("Fields the student wants to work in, as board sectors."),
    areas: z
      .array(z.enum(STUDY_AREA_SLUGS))
      .max(STUDY_AREA_SLUGS.length)
      .default([])
      .describe(
        "Study areas to show, such as software-data or business. Empty means every area.",
      ),
    workModes: z
      .array(z.enum(FACT_WORK_MODES))
      .max(3)
      .default([])
      .describe(
        "Acceptable work modes. Empty means any. Openings that do not state a mode are kept.",
      ),
    tracks: z
      .array(z.enum(STUDENT_TRACKS))
      .min(1)
      .max(2)
      .optional()
      .describe(
        "internship, early-career, or both. Defaults from year: internships for freshman to junior, both for senior and up.",
      ),
    limit: z
      .number()
      .int()
      .min(1)
      .max(STUDENT_MATCH_MAX_LIMIT)
      .default(STUDENT_MATCH_DEFAULT_LIMIT),
  })
  .strict();

export type StudentProfile = z.infer<typeof studentProfileSchema>;

/** The first track is preferred; the rest are still shown. */
export function defaultTracks(year: SchoolYear): StudentTrack[] {
  switch (year) {
    case "freshman":
    case "sophomore":
    case "junior":
      return ["internship"];
    case "senior":
    case "grad-student":
      return ["internship", "early-career"];
    case "recent-grad":
      return ["early-career", "internship"];
  }
}

export interface SkillReason {
  skill: string;
  label: string;
  requirement: JobSkill["requirement"];
  /** Exact posting text that asks for it. */
  postingQuote: string;
}

export interface StudentMatch {
  job: PublishedJob;
  opportunity: StudentOpportunity;
  score: number;
  /** Skills the student picked that the posting asks for. */
  skills: SkillReason[];
  /** Set when the opening is in a field the student picked. */
  field: Sector | null;
  /** The study area the work falls in, or null when neither code nor title says. */
  area: StudyAreaSlug | null;
  /** Required or preferred skills the student did not pick. */
  missing: SkillReason[];
}

export interface StudentMatchResult {
  tracks: StudentTrack[];
  /** Student openings in the requested tracks and work modes. */
  consideredCount: number;
  matches: StudentMatch[];
}

const WEIGHT = { required: 3, preferred: 2, mentioned: 1 } as const;
const FIELD_WEIGHT = 2;
const PREFERRED_TRACK_WEIGHT = 1;

/** One requirement per tag, keeping the strongest ask. */
function requirementsOf(job: PublishedJob): JobSkill[] {
  const byTag = new Map<string, JobSkill>();
  for (const skill of job.facts.skills) {
    const current = byTag.get(skill.value);
    if (!current || WEIGHT[skill.requirement] > WEIGHT[current.requirement]) {
      byTag.set(skill.value, skill);
    }
  }
  return [...byTag.values()];
}

function reason(skill: JobSkill): SkillReason {
  return {
    skill: skill.value,
    label: skillLabel(skill.value),
    requirement: skill.requirement,
    postingQuote: skill.quote,
  };
}

function byStrength(a: SkillReason, b: SkillReason): number {
  return (
    WEIGHT[b.requirement] - WEIGHT[a.requirement] ||
    a.label.localeCompare(b.label)
  );
}

/** Soonest stated deadline first; openings without one after. */
function deadlineOrder(a: PublishedJob, b: PublishedJob): number {
  const left = a.facts.deadline?.value ?? "9999-12-31";
  const right = b.facts.deadline?.value ?? "9999-12-31";
  return left.localeCompare(right);
}

/**
 * Rank student openings for one student. Every opening in the requested
 * tracks is returned, so a student with no skills picked still sees what
 * exists; picked skills and fields only change the order and the reasons.
 * This ranks openings for a student and never ranks students.
 */
export function matchStudent(
  profile: StudentProfile,
  jobs: readonly PublishedJob[],
): StudentMatchResult {
  const tracks = profile.tracks ?? defaultTracks(profile.year);
  const preferred = tracks[0];
  const skills = new Set(profile.skills);
  const fields = new Set<Sector>(profile.fields);
  const modes = new Set<string>(profile.workModes);
  const areas = new Set<string>(profile.areas);

  const scored = jobs.flatMap((job) => {
    const opportunity = studentOpportunity(job);
    if (!opportunity || !tracks.includes(opportunity.track)) {
      return [];
    }
    const mode = factWorkMode(job);
    if (modes.size > 0 && mode !== "unknown" && !modes.has(mode)) {
      return [];
    }

    const area = studyAreaOf(job);
    if (areas.size > 0 && (area === null || !areas.has(area))) {
      return [];
    }

    const requirements = requirementsOf(job);
    const hits = requirements.filter((skill) => skills.has(skill.value));
    const missing = requirements.filter(
      (skill) => !skills.has(skill.value) && skill.requirement !== "mentioned",
    );
    const field = fields.has(job.sector) ? job.sector : null;
    const score =
      hits.reduce((sum, skill) => sum + WEIGHT[skill.requirement], 0) +
      (field ? FIELD_WEIGHT : 0) +
      (opportunity.track === preferred ? PREFERRED_TRACK_WEIGHT : 0);

    const match: StudentMatch = {
      job,
      opportunity,
      score,
      skills: hits.map(reason).sort(byStrength),
      field,
      area,
      missing: missing.map(reason).sort(byStrength),
    };
    return [match];
  });

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      deadlineOrder(a.job, b.job) ||
      (a.job.title ?? "").localeCompare(b.job.title ?? ""),
  );

  return {
    tracks,
    consideredCount: scored.length,
    matches: scored.slice(0, profile.limit),
  };
}

/** The options a client can offer a student, for building a picker. */
export function studentProfileOptions() {
  return {
    years: SCHOOL_YEARS,
    tracks: STUDENT_TRACKS,
    fields: STUDENT_FIELDS,
    areas: STUDY_AREAS.map(({ slug, label }) => ({ slug, label })),
    workModes: FACT_WORK_MODES,
    skills: SKILL_TAGS.map((tag) => ({ tag, label: skillLabel(tag) })),
  };
}
