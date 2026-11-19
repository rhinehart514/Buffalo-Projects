import { z } from "zod";

export const engagementRoles = [
  "requester",
  "host",
  "user",
  "attester",
] as const;
export const engagementRoleSchema = z.enum(engagementRoles);
export type EngagementRole = z.infer<typeof engagementRoleSchema>;

export const engagementSideSchema = z.enum(["builder", "organization"]);
export type EngagementSide = z.infer<typeof engagementSideSchema>;

export const engagementStateSchema = z.enum([
  "proposed",
  "active",
  "delivered",
  "accepted",
  "declined",
  "withdrawn",
  "ended",
]);
export type EngagementState = z.infer<typeof engagementStateSchema>;

/** Public wording for each role, phrased from the Project's point of view. */
export const engagementRoleLabels: Record<EngagementRole, string> = {
  requester: "Built for",
  host: "Supported by",
  user: "Used by",
  attester: "Confirmed by",
};

const idSchema = z
  .string()
  .min(1)
  .max(200)
  .regex(/^[^/]+$/u);
const noteTextSchema = z.string().trim().max(1000);
const linkSchema = z
  .string()
  .trim()
  .url()
  .max(2000)
  .refine((value) => {
    const url = new URL(value);
    return (
      ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password
    );
  }, "Use an HTTP or HTTPS link without credentials.");

export const engagementNoteSchema = z
  .object({
    at: z.string().datetime(),
    side: engagementSideSchema,
    actorId: idSchema,
    text: z.string().max(1000),
    url: z.string().max(2000).nullable(),
  })
  .strict();

export const engagementBriefSchema = z
  .object({
    offeringId: idSchema,
    title: z.string().max(160),
    description: z.string().max(2000),
    deadline: z.string().datetime().nullable(),
  })
  .strict();
export type EngagementBrief = z.infer<typeof engagementBriefSchema>;

export const engagementDecisionSchema = z
  .object({
    kind: z.enum([
      "confirmed",
      "declined",
      "withdrawn",
      "accepted",
      "changes_requested",
      "ended",
    ]),
    side: engagementSideSchema,
    actorId: idSchema,
    note: z.string().max(1000),
    at: z.string().datetime(),
  })
  .strict();

export const MAX_ENGAGEMENT_UPDATES = 50;

export const engagementSchema = z
  .object({
    id: idSchema,
    revision: z.number().int().min(1),
    createdAt: z.string().datetime(),
    updatedAt: z.string().datetime(),
    organizationId: idSchema,
    organizationName: z.string().max(300),
    ownerId: idSchema,
    projectId: idSchema,
    projectTitle: z.string().max(300),
    role: engagementRoleSchema,
    brief: engagementBriefSchema.nullable(),
    state: engagementStateSchema,
    proposal: z
      .object({
        side: engagementSideSchema,
        actorId: idSchema,
        message: z.string().max(1000),
        at: z.string().datetime(),
      })
      .strict(),
    decision: engagementDecisionSchema.nullable(),
    delivery: engagementNoteSchema.nullable(),
    updates: z.array(engagementNoteSchema).max(MAX_ENGAGEMENT_UPDATES),
    credit: z
      .object({ builder: z.boolean(), organization: z.boolean() })
      .strict(),
    confirmedAt: z.string().datetime().nullable(),
    acceptedAt: z.string().datetime().nullable(),
  })
  .strict();
export type ProjectEngagement = z.infer<typeof engagementSchema>;

const revisionSchema = z.number().int().min(0);
const projectReferenceSchema = z
  .object({ ownerId: idSchema, projectId: idSchema })
  .strict();

const respondCommands = [
  z
    .object({
      action: z.enum(["confirm", "decline", "withdraw", "end"]),
      id: idSchema,
      expectedRevision: revisionSchema,
      note: noteTextSchema.default(""),
      showCredit: z.boolean().optional(),
    })
    .strict(),
  z
    .object({
      action: z.literal("update"),
      id: idSchema,
      expectedRevision: revisionSchema,
      text: z.string().trim().min(1).max(1000),
      url: linkSchema.nullable().default(null),
    })
    .strict(),
  z
    .object({
      action: z.literal("credit"),
      id: idSchema,
      expectedRevision: revisionSchema,
      show: z.boolean(),
    })
    .strict(),
] as const;

export const builderEngagementCommandSchema = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("propose"),
      /** Omit to reopen whatever closed record exists; open records still refuse. */
      expectedRevision: revisionSchema.optional(),
      organizationId: idSchema,
      project: projectReferenceSchema,
      role: engagementRoleSchema,
      offeringId: idSchema.nullable().default(null),
      message: noteTextSchema.default(""),
      showCredit: z.boolean(),
    })
    .strict(),
  ...respondCommands,
  z
    .object({
      action: z.literal("deliver"),
      id: idSchema,
      expectedRevision: revisionSchema,
      text: z.string().trim().min(1).max(1000),
      url: linkSchema.nullable().default(null),
    })
    .strict(),
]);
export type BuilderEngagementCommand = z.infer<
  typeof builderEngagementCommandSchema
>;

export const organizationEngagementCommandSchema = z.discriminatedUnion(
  "action",
  [
    z
      .object({
        action: z.literal("propose"),
        expectedRevision: revisionSchema.optional(),
        projectUrl: z.string().trim().min(1).max(2000),
        role: engagementRoleSchema,
        message: noteTextSchema.default(""),
        showCredit: z.boolean(),
      })
      .strict(),
    ...respondCommands,
    z
      .object({
        action: z.enum(["accept", "request_changes"]),
        id: idSchema,
        expectedRevision: revisionSchema,
        note: noteTextSchema.default(""),
        showCredit: z.boolean().optional(),
      })
      .strict(),
  ],
);
export type OrganizationEngagementCommand = z.infer<
  typeof organizationEngagementCommandSchema
>;

/** Everything either side can send, after adapters resolve their own references. */
export type EngagementCommand =
  | Exclude<BuilderEngagementCommand, { action: "propose" }>
  | Exclude<OrganizationEngagementCommand, { action: "propose" }>
  | {
      readonly action: "propose";
      readonly expectedRevision?: number | undefined;
      readonly role: EngagementRole;
      readonly message: string;
      readonly showCredit: boolean;
    };

/** A credit line safe to show on public pages. */
export interface PublicEngagementCredit {
  readonly id: string;
  /** Who said it, when the page that shows it knows them (the Organization page). */
  readonly builderName?: string | null;
  readonly role: EngagementRole;
  readonly label: string;
  readonly organizationId: string;
  readonly organizationName: string;
  readonly organizationSlug: string | null;
  readonly projectTitle: string;
  readonly projectPath: string | null;
  readonly creditedAt: string;
}

/**
 * What an Organization's team sees on its own page: a builder saying they
 * worked with it, waiting for its answer, or a credit both sides signed.
 * Shown only to the people whose grant lets them answer for it.
 */
export const organizationCreditViewSchema = z.object({
  id: idSchema,
  revision: z.number().int().min(1),
  state: z.enum(["waiting", "confirmed"]),
  role: engagementRoleSchema,
  builder: z.object({
    name: z.string(),
    handle: z.string().nullable(),
  }),
  projectTitle: z.string(),
  /** The builder's own words when they asked; empty when they said none. */
  message: z.string(),
  askedAt: z.string(),
  /** When the Organization confirmed it; null while waiting. */
  confirmedAt: z.string().nullable(),
});
export type OrganizationCreditView = z.infer<
  typeof organizationCreditViewSchema
>;

/** What the team's buttons send: Confirm, Decline, or take a signed credit back. */
export const organizationCreditCommandSchema = z
  .object({
    action: z.enum(["confirm", "decline", "withdraw"]),
    id: idSchema,
    expectedRevision: revisionSchema,
  })
  .strict();
export type OrganizationCreditCommand = z.infer<
  typeof organizationCreditCommandSchema
>;
