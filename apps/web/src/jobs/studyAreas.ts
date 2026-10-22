import { occupationMajorGroup } from "./facts";
import type { PublishedJob } from "./schema";

/**
 * Study areas sort student openings by the work itself, the way a student
 * thinks about what they study, rather than by the employer's industry: a
 * tax internship at a hospitality company is a business internship.
 *
 * The area comes from the posting's O*NET occupation when Jev coded one, and
 * otherwise from words in the title. An opening that matches neither has no
 * area and still appears in the full list.
 */
export const STUDY_AREAS = [
  {
    slug: "software-data",
    label: "Software, data and IT",
    blurb: "Software, data, IT support, systems and security.",
    majorGroups: ["15"],
    title:
      /\b(?:software|developer|data|it|help desk|systems?|cyber\w*|network|cloud|web|full[- ]stack|devops)\b/i,
  },
  {
    slug: "health-science",
    label: "Health, science and research",
    blurb: "Pharmacy, nursing, clinical, lab and research roles.",
    majorGroups: ["19", "29", "31"],
    title:
      /\b(?:pharm\w*|nurs\w*|clinical|respiratory|medical|health|research\w*|lab(?:oratory)?|biolog\w*|chemist\w*|cancer)\b/i,
  },
  {
    slug: "engineering",
    label: "Engineering and manufacturing",
    blurb: "Engineering, quality, plant and production roles.",
    majorGroups: ["17", "47", "49", "51"],
    title:
      /\b(?:engineer\w*|manufactur\w*|quality|machin\w*|mechanical|electrical|plant|hvac|maintenance|food safety|operator)\b/i,
  },
  {
    slug: "business",
    label: "Business, finance and operations",
    blurb: "Finance, accounting, supply chain, HR, sales and operations.",
    majorGroups: ["11", "13", "41", "43"],
    title:
      /\b(?:tax|account\w*|financ\w*|bank\w*|credit|analyst|supply chain|logistic\w*|operations|hr|human resources|marketing|sales|customer|loss mitigation|relationship|product manager|project manager|contracts?|business)\b/i,
  },
  {
    slug: "community",
    label: "Education, law and community",
    blurb: "Teaching, policy, legal, community and public service.",
    majorGroups: ["21", "23", "25", "33"],
    title:
      /\b(?:teach\w*|education|community|policy|legal|paralegal|law|counsel\w*|social work\w*|social services|public affairs|government)\b/i,
  },
  {
    slug: "design-media",
    label: "Design, media and communications",
    blurb: "Design, content, video, writing and communications.",
    majorGroups: ["27"],
    title:
      /\b(?:design\w*|media|social media|communications?|production|content|writ\w*|video|graphic|brand\w*|creative|ux|ui)\b/i,
  },
  {
    slug: "hospitality",
    label: "Hospitality and food",
    blurb: "Restaurant, kitchen, hotel and guest roles.",
    majorGroups: ["35", "39"],
    title:
      /\b(?:chef|cook|deli|sushi|restaurant|hospitality|food service|hotel|guest)\b/i,
  },
] as const;

export type StudyArea = (typeof STUDY_AREAS)[number];
export type StudyAreaSlug = StudyArea["slug"];

// SAFETY: STUDY_AREAS is a non-empty literal, so the mapped slugs are too.
export const STUDY_AREA_SLUGS = STUDY_AREAS.map((area) => area.slug) as [
  StudyAreaSlug,
  ...StudyAreaSlug[],
];

export function studyAreaBySlug(slug: string): StudyArea | null {
  return STUDY_AREAS.find((area) => area.slug === slug) ?? null;
}

/** The study area for a title alone, for openings without an occupation. */
export function studyAreaForTitle(title: string): StudyAreaSlug | null {
  return STUDY_AREAS.find((area) => area.title.test(title))?.slug ?? null;
}

export function studyAreaOf(job: PublishedJob): StudyAreaSlug | null {
  const group = occupationMajorGroup(job);
  if (group) {
    const coded = STUDY_AREAS.find((area) =>
      (area.majorGroups as readonly string[]).includes(group),
    );
    if (coded) {
      return coded.slug;
    }
  }
  return studyAreaForTitle(job.title ?? "");
}
