// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// PROGRAMS — supply-side opportunities (events, cohorts, internships,
// grants, hackathons, residencies). Posted via URL paste, normalized
// into a canonical agent-readable shape.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { z } from "zod";

export const PROGRAM_CATEGORIES = [
  "event",
  "hackathon",
  "cohort",
  "internship",
  "fellowship",
  "grant",
  "residency",
  "conference",
  "competition",
  "other",
] as const;

export type ProgramCategory = (typeof PROGRAM_CATEGORIES)[number];

export const PROGRAM_CATEGORY_LABELS: Record<ProgramCategory, string> = {
  event: "Event",
  hackathon: "Hackathon",
  cohort: "Cohort",
  internship: "Internship",
  fellowship: "Fellowship",
  grant: "Grant",
  residency: "Residency",
  conference: "Conference",
  competition: "Competition",
  other: "Other",
};

export const PROGRAM_EXTRACTED_BY = ["json-ld", "og", "ai", "manual"] as const;
export type ProgramExtractedBy = (typeof PROGRAM_EXTRACTED_BY)[number];

export interface Program {
  id: string;
  title: string;
  summary: string;
  url: string;
  /** Host domain — e.g. lu.ma, eventbrite.com, linktr.ee, partiful.com. */
  source: string;
  /** Optional: organizer / host name extracted from page. */
  host?: string;
  category: ProgramCategory;
  imageUrl?: string;
  /** ISO timestamps. startAt is required when category implies a moment. */
  startAt?: string;
  endAt?: string;
  /** Free-text location (e.g. "Buffalo, NY", "Remote", "UB CS Building"). */
  location?: string;
  /** Normalized place slug. e.g. "buffalo" — used by /in/[place] anchors. */
  placeSlug?: string;
  /** Tags freely extracted from the source. */
  tags?: string[];
  /** Provenance: how the structured fields were extracted. */
  extractedBy: ProgramExtractedBy;
  /** 0-1; only meaningful for `extractedBy === "ai"`. */
  confidence?: number;
  /** UID of the builder who posted. */
  postedBy: string;
  postedByHandle?: string;
  /** ISO timestamps. */
  createdAt: string;
  updatedAt?: string;
}

export interface ProgramDraft {
  title: string;
  summary: string;
  url: string;
  source: string;
  host?: string;
  category: ProgramCategory;
  imageUrl?: string;
  startAt?: string;
  endAt?: string;
  location?: string;
  placeSlug?: string;
  tags?: string[];
  extractedBy: ProgramExtractedBy;
  confidence?: number;
}

// ── Zod schemas ─────────────────────────────────────────────────────

export const ProgramCategorySchema = z.enum(PROGRAM_CATEGORIES);

export const ProgramDraftSchema = z.object({
  title: z.string().min(2).max(200),
  summary: z.string().max(2000).default(""),
  url: z.string().url(),
  source: z.string().min(1).max(120),
  host: z.string().max(200).optional(),
  category: ProgramCategorySchema,
  imageUrl: z.string().url().optional(),
  startAt: z.string().datetime().optional(),
  endAt: z.string().datetime().optional(),
  location: z.string().max(200).optional(),
  placeSlug: z.string().max(80).optional(),
  tags: z.array(z.string().max(40)).max(20).optional(),
  extractedBy: z.enum(PROGRAM_EXTRACTED_BY),
  confidence: z.number().min(0).max(1).optional(),
});

export type ProgramDraftInput = z.infer<typeof ProgramDraftSchema>;
