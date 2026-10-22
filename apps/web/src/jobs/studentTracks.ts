import { jobDegree, jobSeniority } from "./facts";
import type { PublishedJob } from "./schema";
import { MAX_TRAINEE_EXPERIENCE_YEARS } from "./traineeReady";

/**
 * Which openings a student can use. Sources tag every posting as a "job"
 * (`opportunityKind` is a per-source default), so the posting itself has to
 * say it: the title, the hiring system's employment type, or Jev's seniority
 * classification past its gate.
 */
export const STUDENT_TRACKS = ["internship", "early-career"] as const;
export type StudentTrack = (typeof STUDENT_TRACKS)[number];

export interface StudentOpportunity {
  track: StudentTrack;
  /** Where the track came from, mirroring `attributes.*.basis`. */
  basis: "posting" | "classified";
  /** The words that make it this track, or the classification it rests on. */
  evidence: string;
}

// "Intern", "Internship", "Co-op". \b keeps "Internal" and "International" out.
const INTERNSHIP_TITLE = /\b(?:intern(?:ship)?s?|co-?ops?)\b/i;
const EARLY_CAREER_TITLE =
  /\b(?:entry[\s-]level|new\s+grad(?:uate)?s?|recent\s+grad(?:uate)?s?|graduate\s+program|early\s+career)\b/i;
const NOT_ENTRY = new Set(["mid", "senior", "lead", "executive"]);

function titleMatch(title: string | null, pattern: RegExp): string | null {
  return title ? (pattern.exec(title)?.[0] ?? null) : null;
}

function statedYears(job: PublishedJob): number | null {
  return job.facts.experience?.value.minYears ?? null;
}

/**
 * The student track an opening fits, or null. An internship needs the posting
 * to say so; early career needs an entry-level signal, no stated requirement
 * past two years of experience, and, when classified, not a role that needs
 * no degree. A senior or mid-level classification always rules an opening
 * out, whatever its title says.
 */
export function studentOpportunity(
  job: PublishedJob,
): StudentOpportunity | null {
  const seniority = jobSeniority(job);
  if (seniority && NOT_ENTRY.has(seniority.value)) {
    return null;
  }

  const internTitle = titleMatch(job.title, INTERNSHIP_TITLE);
  if (internTitle) {
    return { track: "internship", basis: "posting", evidence: internTitle };
  }
  if (job.employmentType === "internship") {
    return {
      track: "internship",
      basis: "posting",
      evidence: "Employment type: internship",
    };
  }
  if (seniority?.value === "intern") {
    return {
      track: "internship",
      basis: "classified",
      evidence: `Classified as an internship (confidence ${seniority.confidence})`,
    };
  }

  const years = statedYears(job);
  if (years !== null && years > MAX_TRAINEE_EXPERIENCE_YEARS) {
    return null;
  }
  const earlyTitle = titleMatch(job.title, EARLY_CAREER_TITLE);
  if (earlyTitle) {
    return { track: "early-career", basis: "posting", evidence: earlyTitle };
  }
  // An entry-level role classified as needing no degree is a first job,
  // not a graduate's start; a student can still find it on the jobs board.
  if (
    seniority?.value === "entry" &&
    jobDegree(job)?.value !== "not_required"
  ) {
    return {
      track: "early-career",
      basis: "classified",
      evidence: `Classified as entry level (confidence ${seniority.confidence})`,
    };
  }
  return null;
}
