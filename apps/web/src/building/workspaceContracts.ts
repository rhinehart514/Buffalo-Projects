import { z } from "zod";

import { cycleRecordSchema } from "@/buildCycles/contracts";
import { exhibitRecordSchema } from "@/exhibits/contracts";
import { askRecordSchema } from "@/projectAsks/contracts";
import { responseViewSchema } from "@/projectAsks/responseProjection";
import { productionRecordSchema } from "@/weeklyProduction/contracts";

export const workspaceProjectSchema = z.object({
  id: z.string(),
  builderId: z.string(),
  title: z.string(),
  privacy: z.enum(["public", "private", "link", "encrypted"]),
  currentAsk: z.string().nullish(),
  description: z.string().nullish(),
});

export const buildWorkspaceSchema = z.object({
  builder: z.object({
    uid: z.string(),
    name: z.string(),
    handle: z.string(),
    teamOperator: z.boolean(),
  }),
  projects: z.array(workspaceProjectSchema),
  cycles: z.array(cycleRecordSchema),
  asks: z.array(askRecordSchema),
  exhibits: z.array(exhibitRecordSchema),
  outputs: z.array(productionRecordSchema),
  responses: z.object({
    sent: z.array(responseViewSchema),
    received: z.array(responseViewSchema),
  }),
  loadedAt: z.string().datetime(),
  recordLimit: z.literal(100),
});
