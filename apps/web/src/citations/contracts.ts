import { z } from "zod";

import { SOC_CODE } from "@/reports/occupationBenchmarks";

// Firestore (server-owned; browsers go through /api/citation-kit):
//   builders/{uid}/privateContext/citationKit   SavedCitationKit
// Only the occupation codes are kept. Paragraphs are composed on every read,
// so a saved kit always carries today's figures.

export const MAX_SAVED_OCCUPATIONS = 12;

const SocCodeSchema = z.string().regex(SOC_CODE);

export const SavedCitationKitSchema = z.object({
  /** SOC codes, most recently saved first. */
  occupations: z.array(SocCodeSchema).max(MAX_SAVED_OCCUPATIONS),
  updatedAt: z.iso.datetime(),
});

export const CitationKitMutationSchema = z.object({
  action: z.enum(["save", "remove"]),
  socCode: SocCodeSchema,
});
export type CitationKitMutation = z.infer<typeof CitationKitMutationSchema>;

const SavedOccupationSchema = z.object({
  socCode: SocCodeSchema,
  title: z.string(),
  path: z.string(),
  asOf: z.string(),
  paragraph: z.string(),
  /** The paragraph and its references, as one block to paste. */
  text: z.string(),
});
export type SavedOccupation = z.infer<typeof SavedOccupationSchema>;

/** What GET and PUT /api/citation-kit return to the signed-in owner. */
export const CitationKitViewSchema = z.object({
  occupations: z.array(SavedOccupationSchema),
});
export type CitationKitView = z.infer<typeof CitationKitViewSchema>;
