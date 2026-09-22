import { z } from "zod";

import { discoveryOutputSchema } from "./contracts";

import { recordIdSchema } from "@/building/contracts";

export const chatOutputSchema = z
  .object({
    answer: z.string().min(1).max(2400),
    citations: z.array(recordIdSchema).max(8),
    discovery: discoveryOutputSchema,
    mode: z.enum(["model", "local"]),
    model: z.string().nullable(),
  })
  .strict();

export type ChatOutput = z.infer<typeof chatOutputSchema>;
