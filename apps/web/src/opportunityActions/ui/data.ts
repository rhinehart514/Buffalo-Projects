import { z } from "zod";

import { journeySchema } from "../contracts";

export const journeysResponse = z.object({ journeys: z.array(journeySchema) });
export const startResponse = z.object({ journey: journeySchema });
export const progressResponse = z.object({ journey: journeySchema });
export const matchesResponse = z.object({
  matches: z.array(
    z.object({
      opportunityId: z.string(),
      projectId: z.string(),
      projectTitle: z.string(),
      reasons: z.array(z.string()),
      eligibility: z.string(),
    }),
  ),
});

export const briefResponse = z.object({
  brief: z.record(z.string(), z.unknown()),
});
export const scoreboardResponse = z.object({
  scoreboard: z.object({
    verifiedOpportunities: z.number().int().nonnegative(),
    buildersActivated: z.number().int().nonnegative(),
    thingsCreated: z.number().int().nonnegative(),
    realOutcomes: z.number().int().nonnegative(),
    selfReportedOutcomes: z.number().int().nonnegative(),
    definitions: z.record(z.string(), z.string()),
    measuredAt: z.string(),
  }),
});
