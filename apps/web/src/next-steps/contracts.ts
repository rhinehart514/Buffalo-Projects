import { z } from "zod";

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
export type Intention = z.infer<typeof intentionSchema>;
export interface SavedOpportunity {
  id: string;
  kind: "job" | "event" | "venue";
  title: string;
  organization: string;
  summary: string;
  location: string;
  facts: string[];
  href: string;
  savedAt: string;
  projectId: string | null;
  note: string;
}
export interface NextStepsData {
  intention: Intention;
  items: SavedOpportunity[];
}
export const emptyNextSteps: NextStepsData = {
  intention: { text: "", projectId: null },
  items: [],
};
