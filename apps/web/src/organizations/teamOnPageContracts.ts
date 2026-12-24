// What an Organization's own people see and send on its public page.
// Client-safe: shapes only.

import {
  ORGANIZATION_DESCRIPTION_LIMIT,
  organizationLinkSchema,
} from "@buffalo/schema";
import { z } from "zod";

import {
  adjustmentCommandSchema,
  adjustmentSchema,
  roleAnswerCommandSchema,
} from "@/organizationRecord/adjustmentContracts";
import { EMPLOYER_ANSWERS } from "@/organizationRecord/employerAnswer";
import {
  offeringCommandSchema,
  offeringSchema,
} from "@/organizationRecord/offeringContracts";
import { postedJobStandingSchema } from "@/organizationRecord/postedJobStanding";

export const teamOnPageRecordSchema = z.object({
  organizationId: z.string().min(1),
  role: z.enum(["owner", "steward"]),
  /** People whose grant lets them answer for the Organization. */
  people: z.number().int().nonnegative(),
  /** Changes need a verified email; reading does not. */
  verified: z.boolean(),
  authored: z.object({
    revision: z.number().int().nonnegative(),
    description: z.string().nullable(),
    website: z.string().nullable(),
    links: z.array(organizationLinkSchema),
  }),
  adjustments: z.array(adjustmentSchema),
  offerings: z.array(offeringSchema),
  /** Each published job, by offering id: where it stands and the id its answer is kept under. */
  posted: z.record(
    z.string(),
    z.object({ recordId: z.string(), standing: postedJobStandingSchema }),
  ),
  /** Each role's one answer, by record id, wherever it was given. */
  answers: z.record(
    z.string(),
    z.object({
      answer: z.enum(EMPLOYER_ANSWERS),
      at: z.string(),
      via: z.enum(["team", "link"]),
      fresh: z.boolean(),
      title: z.string(),
    }),
  ),
});
export type TeamOnPageRecord = z.infer<typeof teamOnPageRecordSchema>;

/** The description, website and links as the team types them. */
export const describeCommandSchema = z
  .object({
    expectedRevision: z.number().int().nonnegative(),
    description: z
      .string()
      .trim()
      .max(ORGANIZATION_DESCRIPTION_LIMIT)
      .nullable(),
    website: z.string().trim().max(2000).nullable(),
    links: z.array(organizationLinkSchema).max(12),
  })
  .strict();
export type DescribeCommand = z.infer<typeof describeCommandSchema>;

/** Everything the page's controls send, one route for all of it. */
export const teamOnPageCommandSchema = z.discriminatedUnion("do", [
  z
    .object({ do: z.literal("answer"), answer: roleAnswerCommandSchema })
    .strict(),
  z
    .object({ do: z.literal("adjust"), adjust: adjustmentCommandSchema })
    .strict(),
  z
    .object({ do: z.literal("offering"), offering: offeringCommandSchema })
    .strict(),
  z
    .object({ do: z.literal("describe"), describe: describeCommandSchema })
    .strict(),
]);
export type TeamOnPageCommand = z.infer<typeof teamOnPageCommandSchema>;
