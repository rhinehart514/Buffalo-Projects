import { z } from "zod";

import { journeySchema } from "../contracts";

export const startResponse = z.object({ journey: journeySchema });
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

export const scoreboardResponse = z.object({
  scoreboard: z.object({
    verifiedOpportunities: z.number().int().nonnegative(),
    buildersActivated: z.number().int().nonnegative(),
    thingsCreated: z.number().int().nonnegative(),
    realOutcomes: z.number().int().nonnegative(),
    selfReportedOutcomes: z.number().int().nonnegative(),
    recent: z
      .object({
        windowDays: z.number().int().positive(),
        buildersActivated: z.number().int().nonnegative(),
        thingsCreated: z.number().int().nonnegative(),
        realOutcomes: z.number().int().nonnegative(),
      })
      .optional(),
    definitions: z.record(z.string(), z.string()),
    measuredAt: z.string(),
  }),
});
