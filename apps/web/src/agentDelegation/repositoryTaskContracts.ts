import {
  createHandoffSchema,
  handoffStatusSchema,
  resultSchema,
  type Handoff,
} from "@buffalo/schema";
import { z } from "zod";

export const repositoryTaskSchema = createHandoffSchema
  .omit({ problem: true })
  .extend({
    id: z.string(),
    title: z.string(),
    brief: z.string(),
    status: handoffStatusSchema,
    createdAt: z.string(),
    claimedBy: z.string().optional(),
    claimedAt: z.string().optional(),
    result: resultSchema
      .pick({ summary: true, url: true })
      .extend({ finishedAt: z.string() })
      .optional(),
  }) satisfies z.ZodType<Handoff>;
