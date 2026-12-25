import { z } from "zod";

import { savedWatchSchema } from "./changedSinceSaved";

import { missingListingSchema } from "@/listings/missing";

export const mapIdentity = z.string().regex(/^[a-z0-9][a-z0-9:.-]{1,180}$/u);
/** How many saves one request takes. */
export const SAVED_BATCH = 100;
export const savedKind = z.enum(["job", "event", "venue", "funding"]);
/** What a saved thing's source says of it on this read. */
export const savedNowSchema = z.object({
  id: z.string(),
  kind: savedKind,
  title: z.string(),
  organization: z.string(),
  /** Its page here. */
  path: z.string(),
  /** The day it happens or closes, YYYY-MM-DD; null when the source gives none. */
  date: z.string().nullable(),
  /** The day a program not taking applications yet says it opens. */
  opensAt: z.string().nullable().optional(),
  /** The pay, amount or open roles its source states; null when none. */
  detail: z.string().nullable(),
  facts: z.array(z.string()),
});
export type SavedNow = z.infer<typeof savedNowSchema>;
export const savedOpportunitySchema = z.object({
  id: z.string(),
  kind: savedKind,
  title: z.string(),
  organization: z.string(),
  summary: z.string(),
  location: z.string(),
  facts: z.array(z.string()),
  href: z.string(),
  savedAt: z.string(),
  /** Its day and what it paid when saved; absent on saves from before 12/21. */
  date: z.string().nullable().optional(),
  detail: z.string().nullable().optional(),
  /** When a program said it opens; absent on saves from before 12/24. */
  opensAt: z.string().nullable().optional(),
  /** The facts this save remembers to compare against; absent on older saves. */
  watched: savedWatchSchema.optional(),
  /** What differs now from when it was saved, worked out on read. */
  changed: z.array(z.string()).optional(),
  /** As its source has it now, worked out on read; null when not listed. */
  now: savedNowSchema.nullable().optional(),
  /** What we can say of one that isn't listed now, worked out on read. */
  missing: missingListingSchema.nullable().optional(),
});
export const nextStepMutationSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("save"), id: mapIdentity }),
  z.object({
    action: z.literal("import-saves"),
    ids: z
      .array(mapIdentity)
      .min(1)
      .max(SAVED_BATCH)
      .refine(
        (ids) => new Set(ids).size === ids.length,
        "Save IDs must be unique",
      ),
  }),
  z.object({ action: z.literal("remove"), id: mapIdentity }),
  // Undo of a remove: the record as it was read, so its saved time and
  // remembered facts come back with it.
  z.object({
    action: z.literal("restore"),
    item: savedOpportunitySchema
      .omit({ changed: true, now: true, missing: true })
      .extend({
        id: mapIdentity,
        title: z.string().max(400),
        summary: z.string().max(4000),
      }),
  }),
]);
/** Ids kept on a device, asked of the public record without an account. */
export const savedLookupSchema = z.object({
  ids: z.array(mapIdentity).max(SAVED_BATCH),
});
export const savedLookupResultSchema = z.object({
  items: z.array(savedNowSchema),
});
export const savedOpportunityImportResultSchema = z.object({
  imported: z.array(z.string()),
  alreadySaved: z.array(z.string()),
  unavailable: z.array(z.string()),
});
export type SavedOpportunityImportResult = z.infer<
  typeof savedOpportunityImportResultSchema
>;
export type SavedOpportunity = z.infer<typeof savedOpportunitySchema>;
export const nextStepsDataSchema = z.object({
  items: z.array(savedOpportunitySchema),
});
export const nextStepsAcknowledgementSchema = z.object({ ok: z.literal(true) });
export type NextStepsData = z.infer<typeof nextStepsDataSchema>;
export const emptyNextSteps: NextStepsData = {
  items: [],
};
