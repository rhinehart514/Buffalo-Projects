import { z } from "zod";

/** Client-safe wire contract; matching and published snapshots stay on the server. */
export const briefMatchSchema = z.object({
  organizationId: z.string(),
  organizationName: z.string(),
  offeringId: z.string(),
  title: z.string(),
  description: z.string(),
  deadline: z.string().nullable(),
  path: z.string().startsWith("/app/connect/"),
  projectId: z.string().nullable(),
  projectTitle: z.string(),
  because: z.array(z.string()),
  shownSkill: z
    .object({ label: z.string(), workLine: z.string(), briefQuote: z.string() })
    .optional(),
});
export const briefMatchesResponseSchema = z.object({
  matches: z.array(briefMatchSchema),
});
export type BriefMatch = z.infer<typeof briefMatchSchema>;
