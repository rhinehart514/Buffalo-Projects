import { z } from "zod";

import { savedWatchSchema } from "./changedSinceSaved";

export const mapIdentity = z.string().regex(/^[a-z0-9][a-z0-9:.-]{1,180}$/u);
const projectId = z
  .string()
  .min(1)
  .max(180)
  .regex(/^[^/]+$/u)
  .nullable();
export const intentionSchema = z.object({
  text: z.string().trim().max(320),
  projectId,
});
export const savedContextSchema = z.object({
  projectId,
  note: z.string().max(4000),
});
export const savedOpportunitySchema = z.object({
  id: z.string(),
  kind: z.enum(["job", "event", "venue"]),
  title: z.string(),
  organization: z.string(),
  summary: z.string(),
  location: z.string(),
  facts: z.array(z.string()),
  href: z.string(),
  savedAt: z.string(),
  projectId: z.string().nullable(),
  note: z.string(),
  /** The facts this save remembers to compare against; absent on older saves. */
  watched: savedWatchSchema.optional(),
  /** What differs now from when it was saved, worked out on read. */
  changed: z.array(z.string()).optional(),
});
export const nextStepMutationSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("intention"), ...intentionSchema.shape }),
  z.object({ action: z.literal("save"), id: mapIdentity }),
  z.object({
    action: z.literal("import-saves"),
    ids: z
      .array(mapIdentity)
      .min(1)
      .max(100)
      .refine(
        (ids) => new Set(ids).size === ids.length,
        "Save IDs must be unique",
      ),
  }),
  z.object({ action: z.literal("remove"), id: mapIdentity }),
  // Undo of a remove: the record exactly as it was read, so its saved time,
  // note and remembered facts come back with it.
  z.object({
    action: z.literal("restore"),
    item: savedOpportunitySchema.omit({ changed: true }).extend({
      id: mapIdentity,
      title: z.string().max(400),
      summary: z.string().max(4000),
    }),
  }),
  z.object({
    action: z.literal("context"),
    id: mapIdentity,
    ...savedContextSchema.shape,
  }),
]);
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
  intention: intentionSchema,
  items: z.array(savedOpportunitySchema),
});
export const nextStepsAcknowledgementSchema = z.object({ ok: z.literal(true) });
export type NextStepsData = z.infer<typeof nextStepsDataSchema>;
export const emptyNextSteps: NextStepsData = {
  intention: { text: "", projectId: null },
  items: [],
};
