import { calendarDaySchema } from "@buffalo/schema";
import { z } from "zod";

export const engagementRoles = [
  "requester",
  "host",
  "user",
  "attester",
  "contributor",
] as const;
export const engagementRoleSchema = z.enum(engagementRoles);
export type EngagementRole = z.infer<typeof engagementRoleSchema>;

/** The Project's own people (owner and co-owners), or the one the credit names. */
export const engagementSideSchema = z.enum(["project", "party"]);
export type EngagementSide = z.infer<typeof engagementSideSchema>;

/** Who the party is: a builder (a person) or an Organization. */
export const partyKindSchema = z.enum(["builder", "organization"]);
export type PartyKind = z.infer<typeof partyKindSchema>;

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
  contributor: "Made with",
};

/** The same roles, phrased from the party's point of view on its own page. */
export const engagementPartyRoleLabels: Record<EngagementRole, string> = {
  requester: "Asked for",
  host: "Supported",
  user: "Uses",
  attester: "Confirmed",
  contributor: "Helped make",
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

/**
 * What a requester asked for, frozen as it read when the engagement was
 * proposed: an Organization's published Offering, or a person's published
 * need ask on their own Project.
 */
export const engagementBriefSchema = z
  .object({
    source: z.enum(["offering", "ask"]),
    id: idSchema,
    title: z.string().max(160),
    description: z.string().max(2000),
    deadline: z.union([z.string().datetime(), calendarDaySchema]).nullable(),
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
    /** Flat, so account deletion and the party's own list can find it. */
    partyKind: partyKindSchema,
    partyId: idSchema,
    ownerId: idSchema,
    projectId: idSchema,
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
    credit: z.object({ project: z.boolean(), party: z.boolean() }).strict(),
    confirmedAt: z.string().datetime().nullable(),
    acceptedAt: z.string().datetime().nullable(),
  })
  .strict();
export type ProjectEngagement = z.infer<typeof engagementSchema>;

const revisionSchema = z.number().int().min(0);
const projectReferenceSchema = z
  .object({ ownerId: idSchema, projectId: idSchema })
  .strict();

/** Who a Project's owner names as the other party. */
export const partyReferenceSchema = z.discriminatedUnion("kind", [
  z
    .object({ kind: z.literal("organization"), organizationId: idSchema })
    .strict(),
  z
    .object({
      kind: z.literal("builder"),
      handle: z.string().trim().min(1).max(100),
    })
    .strict(),
]);
export type PartyReference = z.infer<typeof partyReferenceSchema>;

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

const decideCommand = z
  .object({
    action: z.enum(["accept", "request_changes"]),
    id: idSchema,
    expectedRevision: revisionSchema,
    note: noteTextSchema.default(""),
    showCredit: z.boolean().optional(),
  })
  .strict();

/**
 * What a signed-in builder sends: as a Project's owner, naming the other
 * party; as a person, answering a Project's open ask or answering an
 * engagement that names them.
 */
export const builderEngagementCommandSchema = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("propose"),
      /** Omit to reopen whatever closed record exists; open records still refuse. */
      expectedRevision: revisionSchema.optional(),
      party: partyReferenceSchema,
      project: projectReferenceSchema,
      role: engagementRoleSchema,
      /** An Organization's Offering, or the person's own published need ask. */
      briefId: idSchema.nullable().default(null),
      message: noteTextSchema.default(""),
      showCredit: z.boolean(),
    })
    .strict(),
  z
    .object({
      action: z.literal("propose_from_ask"),
      expectedRevision: revisionSchema.optional(),
      askId: idSchema,
      role: engagementRoleSchema,
      /** The person's own published need ask, when they are the requester. */
      briefId: idSchema.nullable().default(null),
      message: noteTextSchema.default(""),
      showCredit: z.boolean(),
    })
    .strict(),
  ...respondCommands,
  decideCommand,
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
    decideCommand,
  ],
);
export type OrganizationEngagementCommand = z.infer<
  typeof organizationEngagementCommandSchema
>;

/** Everything either side can send, after adapters resolve their own references. */
export type EngagementCommand =
  | Exclude<
      BuilderEngagementCommand,
      { action: "propose" | "propose_from_ask" }
    >
  | Exclude<OrganizationEngagementCommand, { action: "propose" }>
  | {
      readonly action: "propose";
      readonly expectedRevision?: number | undefined;
      readonly role: EngagementRole;
      readonly message: string;
      readonly showCredit: boolean;
    };

/** A party as a reader may name it: resolved from its record on every read. */
export interface PublicParty {
  readonly kind: PartyKind;
  readonly id: string;
  readonly name: string;
  /** Its public page: /organizations/{slug} or /b/{handle}. */
  readonly path: string | null;
}

/** A credit line safe to show on public pages. */
export interface PublicEngagementCredit {
  readonly id: string;
  /** The Project's builder, when the page that shows it doesn't already know them. */
  readonly builderName?: string | null;
  readonly role: EngagementRole;
  /** From the Project's point of view: "Built for", "Made with". */
  readonly label: string;
  /** From the party's own point of view: "Asked for", "Helped make". */
  readonly partyLabel: string;
  readonly party: PublicParty;
  readonly projectTitle: string;
  readonly projectPath: string | null;
  readonly creditedAt: string;
}

export const publicEngagementCreditSchema: z.ZodType<PublicEngagementCredit> =
  z.object({
    id: z.string(),
    builderName: z.string().nullable().optional(),
    role: engagementRoleSchema,
    label: z.string(),
    partyLabel: z.string(),
    party: z.object({
      kind: partyKindSchema,
      id: z.string(),
      name: z.string(),
      path: z.string().nullable(),
    }),
    projectTitle: z.string(),
    projectPath: z.string().nullable(),
    creditedAt: z.string(),
  });

/**
 * One engagement as one of its sides reads it: the other side by name, and
 * the Project's page when it has one. Shown only to the people who may act
 * for that side.
 */
export const engagementViewSchema = engagementSchema.extend({
  /** Which side the reader acts for. */
  viewer: engagementSideSchema,
  /** The other side: the party for the Project's people, the owner for the party. */
  counterpart: z
    .object({ name: z.string(), path: z.string().nullable() })
    .strict(),
  /** The Project's title as it reads now; the record keeps none. */
  projectTitle: z.string(),
  projectPath: z.string().nullable(),
});
export type EngagementView = z.infer<typeof engagementViewSchema>;
