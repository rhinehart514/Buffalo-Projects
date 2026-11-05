import { z } from "zod";

import { coverageSchema } from "./contracts";

export const operatorHealthSchema = z.object({
  health: z.object({
    sources: z.array(
      z.object({
        sourceId: z.string(),
        projectedAt: z.string(),
        status: z.string(),
        revision: z.number(),
        count: z.number(),
      }),
    ),
    truncated: z.boolean(),
  }),
  coverage: z.array(coverageSchema),
  policyVersion: z.string(),
  questionVersion: z.string(),
  configuredModel: z.string(),
  modelConfigured: z.boolean(),
  shadowEnabled: z.boolean(),
  modelRankingEnabled: z.boolean(),
  externalDeliveryEnabled: z.boolean(),
  evaluatedAt: z.string(),
});
