import {
  agentTaskSchema,
  presenceSessionSchema,
  projectModelSchema,
} from "@buffalo/schema";
import { z } from "zod";

export const projectBriefSchema = z.object({
  text: z.string(),
  context: z.object({
    reference: z.object({ ownerId: z.string(), projectId: z.string() }),
    title: z.string(),
    access: z.enum(["edit", "read"]),
    ownerIds: z.array(z.string()),
  }),
  model: projectModelSchema,
  presence: z.object({
    sessions: z.array(presenceSessionSchema),
    overlaps: z.array(
      z.object({
        sessionIds: z.tuple([z.string(), z.string()]),
        path: z.string(),
      }),
    ),
  }),
  tasks: z.array(agentTaskSchema),
  names: z.record(z.string(), z.string()),
});
