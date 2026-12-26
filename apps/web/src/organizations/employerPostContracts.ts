import { z } from "zod";

import { credentialFreeHttpUrlSchema } from "./urls";

import { jobPostingSchema } from "@/organizationRecord/offeringContracts";

/**
 * What `/employers` sends: one job and who it is for. Client-safe, so the
 * page checks the same shape the server does before an email goes out.
 */
export const employerPostSchema = z
  .object({
    employer: z
      .object({
        name: z.string().trim().min(2).max(240),
        /** Helps a person check an employer we don't list yet. */
        website: credentialFreeHttpUrlSchema.nullable(),
      })
      .strict(),
    job: jobPostingSchema,
  })
  .strict();
export type EmployerPost = z.infer<typeof employerPostSchema>;

/** What became of it, and where the person sees it. */
export const employerPostResultSchema = z.object({
  /** live: on the page now. review: posts once a person approves. held: not posted. */
  status: z.enum(["live", "review", "held"]),
  said: z.string(),
  returnTo: z.string(),
});
export type EmployerPostResult = z.infer<typeof employerPostResultSchema>;

/** What the page learns as the employer and the job are named. */
export const employerContextSchema = z.object({
  organization: z
    .object({
      name: z.string(),
      href: z.string(),
      /** An email here posts at once; null when a person checks first. */
      domain: z.string().nullable(),
      /** Whether someone already keeps the page. */
      kept: z.boolean(),
      /** Roles already listed that this looks like. */
      listed: z.array(
        z.object({
          title: z.string(),
          href: z.string(),
          /** Posting this one takes that one's place. */
          same: z.boolean(),
        }),
      ),
    })
    .nullable(),
  /** Why its openings are not listed, when we know it posts them online. */
  unread: z.object({ why: z.string(), website: z.string() }).nullable(),
  /** What local postings for the same role state; null under five of them. */
  market: z
    .object({
      period: z.enum(["hour", "year"]),
      low: z.number(),
      high: z.number(),
      postings: z.number(),
      employers: z.number(),
    })
    .nullable(),
});
export type EmployerContext = z.infer<typeof employerContextSchema>;

const readFieldSchema = z
  .object({ value: z.string(), quote: z.string() })
  .nullable();

/** What reading a pasted posting gives back. */
export const pastedPostingSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("read"),
    posting: z.object({
      title: readFieldSchema,
      employer: readFieldSchema,
      pay: readFieldSchema,
      location: readFieldSchema,
      apply: readFieldSchema,
      description: z.string(),
    }),
  }),
  z.object({
    status: z.literal("unread"),
    why: z.enum(["blocked", "several", "empty"]),
  }),
]);
export type PastedPosting = z.infer<typeof pastedPostingSchema>;
export type PostingRead = Extract<PastedPosting, { status: "read" }>["posting"];
export type ReadField = NonNullable<PostingRead["title"]>;
