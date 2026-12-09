import { projectSchema } from "@buffalo/schema";
import { z } from "zod";

/**
 * The canonical Project shape is inferred from `@buffalo/schema`. Firestore's
 * server-side record may additionally carry a link credential; public and
 * authenticated DTOs project through `projectSchema` and omit it.
 */
export const storedProjectSchema = projectSchema.extend({
  shareToken: z.string().optional(),
});
export type Project = z.infer<typeof storedProjectSchema>;
