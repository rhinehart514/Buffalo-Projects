import { recordIdSchema } from "@buffalo/schema";
import { z } from "zod";

import { discoveryOutputSchema } from "./contracts";

export const chatAnswerSchema = z
  .object({
    answer: z.string().min(1).max(2400),
    citations: z.array(z.string()).max(8),
  })
  .strict();

export const chatOutputSchema = chatAnswerSchema
  .extend({
    citations: z.array(recordIdSchema).max(8),
    discovery: discoveryOutputSchema,
    mode: z.enum(["model", "local"]),
    model: z.string().nullable(),
  })
  .strict();

export type ChatOutput = z.infer<typeof chatOutputSchema>;
