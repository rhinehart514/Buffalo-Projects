import { z } from "zod";

import type { ActionJourney } from "../contracts";

export const journeySchema: z.ZodType<ActionJourney> = z.object({
  id: z.string(),
  ownerId: z.string(),
  opportunityId: z.string(),
  opportunityRevision: z.number(),
  projectId: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  starter: z.object({
    filename: z.string(),
    sha256: z.string(),
    generatedAt: z.string(),
  }),
  events: z.array(
    z.object({
      id: z.string(),
      actor: z.enum(["owner", "agent"]).optional(),
      kind: z.enum(["progress", "artifact", "outcome"]),
      createdAt: z.string(),
      note: z.string(),
      stepId: z.string().optional(),
      url: z.string().optional(),
      outcome: z.string().optional(),
      evidenceUrl: z.string().optional(),
      verification: z.enum([
        "self-reported",
        "reachable-link",
        "operator-verified",
      ]),
    }),
  ),
});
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
