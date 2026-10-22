import { jobDeadline } from "@/jobs/facts";
import { jobPath } from "@/jobs/publicIndex";
import {
  PUBLISHED_JOBS_SNAPSHOT,
  type PublishedJobsSnapshot,
} from "@/jobs/publishedSnapshot";
import { isPublishableActive } from "@/jobs/searchHelpers";
import { studentOpportunity, type StudentTrack } from "@/jobs/studentTracks";
import {
  STUDY_AREAS,
  studyAreaOf,
  type StudyAreaSlug,
} from "@/jobs/studyAreas";

/** One student opening as a section page lists it. */
export interface SectionOpening {
  id: string;
  title: string;
  employer: string;
  city: string | null;
  track: StudentTrack;
  evidence: string;
  deadline: string | null;
  path: string;
}

export interface StudyAreaSection {
  slug: StudyAreaSlug;
  label: string;
  blurb: string;
  internships: SectionOpening[];
  earlyCareer: SectionOpening[];
}

export interface InternshipSections {
  checkedAt: string;
  sections: StudyAreaSection[];
  /** Student openings whose area neither occupation nor title gives. */
  unplaced: SectionOpening[];
}

function byDeadlineThenTitle(left: SectionOpening, right: SectionOpening) {
  return (
    (left.deadline ?? "9999-12-31").localeCompare(
      right.deadline ?? "9999-12-31",
    ) || left.title.localeCompare(right.title)
  );
}

/**
 * Student openings in the published snapshot, sorted into study areas. Reads
 * only public postings; there is nothing about any student here.
 */
export function internshipSections(
  options: { snapshot?: PublishedJobsSnapshot; now?: Date } = {},
): InternshipSections {
  const snapshot = options.snapshot ?? PUBLISHED_JOBS_SNAPSHOT;
  const now = options.now ?? new Date();
  const byArea = new Map<StudyAreaSlug, SectionOpening[]>();
  const unplaced: SectionOpening[] = [];

  for (const job of snapshot.jobs) {
    if (!isPublishableActive(job, now)) {
      continue;
    }
    const opportunity = studentOpportunity(job);
    if (!opportunity) {
      continue;
    }
    const opening: SectionOpening = {
      id: jobPath(job),
      title: job.title ?? "Opening",
      employer: job.employer ?? job.source.organization ?? "Employer",
      city: job.location.city,
      track: opportunity.track,
      evidence: opportunity.evidence,
      deadline: jobDeadline(job),
      path: jobPath(job),
    };
    const area = studyAreaOf(job);
    if (area === null) {
      unplaced.push(opening);
      continue;
    }
    byArea.set(area, [...(byArea.get(area) ?? []), opening]);
  }

  return {
    checkedAt: snapshot.generatedAt,
    sections: STUDY_AREAS.map((area) => {
      const openings = (byArea.get(area.slug) ?? []).sort(byDeadlineThenTitle);
      return {
        slug: area.slug,
        label: area.label,
        blurb: area.blurb,
        internships: openings.filter(
          (opening) => opening.track === "internship",
        ),
        earlyCareer: openings.filter(
          (opening) => opening.track === "early-career",
        ),
      };
    }),
    unplaced: unplaced.sort(byDeadlineThenTitle),
  };
}
