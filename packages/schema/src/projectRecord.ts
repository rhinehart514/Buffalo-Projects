import { z } from "zod";

/**
 * The project record: one Project id that people and agents share. Sources
 * attach to it, Events record what happened, Loops hold what is still open.
 * Everything else (stage, brief, portfolio, public pages) is computed from
 * these and never written by hand.
 */

export const RECORD_LIMITS = Object.freeze({
  eventsPerWrite: 50,
  title: 280,
  body: 4000,
  nameLength: 120,
  lineLength: 240,
  owners: 20,
  keysPerHolder: 50,
  claimMinutes: { min: 1, max: 24 * 60, default: 30 },
  clientId: 200,
});

const id = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9_-]+$/u);

const trimmed = (max: number) => z.string().trim().min(1).max(max);
const iso = z.string().datetime();

/** Who did something. Every event and loop transition carries one. */
export const actorSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("person"), id }).strict(),
  z
    .object({
      kind: z.literal("agent"),
      keyId: id,
      holderId: id,
      label: trimmed(60),
    })
    .strict(),
  z
    .object({ kind: z.literal("source"), sourceId: id, adapter: trimmed(40) })
    .strict(),
  z.object({ kind: z.literal("system"), job: trimmed(60) }).strict(),
]);
export type Actor = z.infer<typeof actorSchema>;

/** Owners are equal; viewers read. There is no storage owner. */
export const memberRoleSchema = z.enum(["owner", "viewer"]);
export type MemberRole = z.infer<typeof memberRoleSchema>;

/** Owner intent. Never counts as proof of anything. */
export const projectStatusSchema = z.enum(["active", "paused", "archived"]);
export type ProjectStatus = z.infer<typeof projectStatusSchema>;

/** One switch per Project. Public still shows only what a person published. */
export const projectVisibilitySchema = z.enum(["private", "link", "public"]);
export type ProjectVisibility = z.infer<typeof projectVisibilitySchema>;

export const recordProjectSchema = z
  .object({
    id,
    name: trimmed(RECORD_LIMITS.nameLength),
    line: z.string().trim().max(RECORD_LIMITS.lineLength).default(""),
    status: projectStatusSchema,
    visibility: projectVisibilitySchema,
    members: z.record(id, memberRoleSchema),
    /** Denormalized for array-contains queries; always equals the members' keys. */
    memberIds: z.array(id).min(1).max(RECORD_LIMITS.owners),
    createdAt: iso,
    createdBy: actorSchema,
    updatedAt: iso,
    revision: z.number().int().min(1),
  })
  .strict();
export type RecordProject = z.infer<typeof recordProjectSchema>;

export const sourceKindSchema = z.enum([
  "repo",
  "deploy",
  "site",
  "device",
  "store",
  "business",
  "doc",
  "tool",
]);
export type SourceKind = z.infer<typeof sourceKindSchema>;

export const recordSourceSchema = z
  .object({
    id,
    projectId: id,
    kind: sourceKindSchema,
    /** Normalized, globally unique: one thing belongs to one Project. */
    key: trimmed(300),
    label: trimmed(120),
    url: z.string().url().max(2048).nullable(),
    /** Whether evidence from this source may count on a public page. */
    countsPublicly: z.boolean(),
    attachedBy: actorSchema,
    attachedAt: iso,
  })
  .strict();
export type RecordSource = z.infer<typeof recordSourceSchema>;

export const eventKindSchema = z.enum([
  "note",
  "decision",
  "finding",
  "task",
  "question",
  "check",
  "measure",
  "commit",
  "release",
  "deploy",
  "order",
  "reading",
  "focus",
  "loop",
  "source",
  "project",
]);
export type EventKind = z.infer<typeof eventKindSchema>;

export const loopKindSchema = z.enum([
  "finding",
  "task",
  "question",
  "decision",
]);
export type LoopKind = z.infer<typeof loopKindSchema>;

/** Who can close a loop: any actor with access, or only a person. */
export const loopNeedsSchema = z.enum(["any", "person"]);
export type LoopNeeds = z.infer<typeof loopNeedsSchema>;

/**
 * Shared infrastructure, different behavior. Each kind says who may write it,
 * whether it opens a Loop, whether a newer one supersedes an older one with
 * the same key, and whether a person may ever publish it.
 */
export interface EventKindRule {
  readonly writers: readonly Actor["kind"][];
  readonly opens?: { readonly kind: LoopKind; readonly needs: LoopNeeds };
  readonly supersedes?: boolean;
  readonly ttlMinutes?: number;
  readonly publishable: boolean;
  /** Only written by the record itself, never by a caller. */
  readonly internal?: boolean;
}

export const EVENT_KIND_RULES: Readonly<Record<EventKind, EventKindRule>> = {
  note: { writers: ["person", "agent"], publishable: true },
  // An agent's decision is a proposal: it opens a loop only a person closes.
  decision: { writers: ["person", "agent"], publishable: true },
  finding: {
    writers: ["person", "agent", "source"],
    opens: { kind: "finding", needs: "any" },
    publishable: false,
  },
  task: {
    writers: ["person", "agent"],
    opens: { kind: "task", needs: "any" },
    publishable: false,
  },
  question: {
    writers: ["person", "agent"],
    opens: { kind: "question", needs: "person" },
    publishable: false,
  },
  check: {
    writers: ["agent", "source", "system"],
    supersedes: true,
    publishable: false,
  },
  measure: {
    writers: ["person", "agent", "source"],
    supersedes: true,
    publishable: true,
  },
  commit: { writers: ["source", "agent"], publishable: false },
  release: { writers: ["source", "agent", "person"], publishable: true },
  deploy: { writers: ["source", "agent"], publishable: true },
  order: { writers: ["source"], publishable: false },
  reading: { writers: ["source"], supersedes: true, publishable: false },
  focus: {
    writers: ["agent"],
    supersedes: true,
    ttlMinutes: 30,
    publishable: false,
  },
  loop: {
    writers: ["person", "agent", "system"],
    publishable: false,
    internal: true,
  },
  source: {
    writers: ["person", "agent", "system"],
    publishable: false,
    internal: true,
  },
  project: {
    writers: ["person", "agent", "system"],
    publishable: false,
    internal: true,
  },
};

/** Kind-specific data. Kinds not listed carry no data. */
export const measureDataSchema = z
  .object({
    name: trimmed(60),
    value: z.number().finite(),
    unit: z.string().trim().max(16).default(""),
    target: z.number().finite().optional(),
  })
  .strict();
export const checkDataSchema = z
  .object({
    name: trimmed(60),
    result: z.enum(["pass", "warn", "fail"]),
    simulated: z.boolean().default(false),
  })
  .strict();
export const readingDataSchema = z
  .object({
    name: trimmed(60),
    value: z.number().finite(),
    unit: z.string().trim().max(16).default(""),
  })
  .strict();
export const focusDataSchema = z
  .object({ paths: z.array(trimmed(300)).max(20).default([]) })
  .strict();
export const orderDataSchema = z
  .object({
    amount: z.number().finite().nonnegative(),
    currency: z.string().length(3),
    live: z.boolean(),
  })
  .strict();

/** How much an open finding or task matters, from whoever raised it. */
export const severitySchema = z.enum([
  "critical",
  "high",
  "medium",
  "low",
  "info",
]);
export type Severity = z.infer<typeof severitySchema>;
export const severityDataSchema = z
  .object({ severity: severitySchema })
  .strict();

/** Any kind's data that carries a name: the key a newer event supersedes by. */
export const namedDataSchema = z.looseObject({ name: z.string() });

export const EVENT_DATA_SCHEMAS: Partial<Record<EventKind, z.ZodType>> = {
  measure: measureDataSchema,
  check: checkDataSchema,
  reading: readingDataSchema,
  focus: focusDataSchema,
  order: orderDataSchema,
  finding: severityDataSchema.optional(),
  task: severityDataSchema.optional(),
};

/** What a caller sends. The record assigns the stored id, actor and times. */
export const eventInputSchema = z
  .object({
    /** The caller's own id for this event. Retrying with it never duplicates. */
    clientId: trimmed(RECORD_LIMITS.clientId),
    kind: eventKindSchema,
    title: trimmed(RECORD_LIMITS.title),
    body: z.string().trim().max(RECORD_LIMITS.body).optional(),
    at: iso.optional(),
    sourceId: id.optional(),
    /** Closes this loop when the kind can close one (decision, note). */
    resolves: id.optional(),
    url: z.string().url().max(2048).optional(),
    data: z.unknown().optional(),
  })
  .strict();
export type EventInput = z.infer<typeof eventInputSchema>;

export const recordEventSchema = z
  .object({
    id,
    projectId: id,
    kind: eventKindSchema,
    title: trimmed(RECORD_LIMITS.title),
    body: z.string().max(RECORD_LIMITS.body).nullable(),
    at: iso,
    recordedAt: iso,
    actor: actorSchema,
    /** Who is attributed; for agents, the person holding the key. */
    holderId: id.nullable(),
    sourceId: id.nullable(),
    url: z.string().nullable(),
    data: z.unknown().nullable(),
    /** sha256 of the input, so a retry with different content is a conflict. */
    contentHash: z.string().length(64),
    /** Present when a newer event of the same kind and key replaces this one. */
    supersedeKey: z.string().nullable(),
    loopId: id.nullable(),
    expiresAt: iso.nullable(),
    published: z.boolean(),
  })
  .strict();
export type RecordEvent = z.infer<typeof recordEventSchema>;

export const loopStateSchema = z.enum(["open", "claimed", "closed"]);
export type LoopState = z.infer<typeof loopStateSchema>;
export const loopOutcomeSchema = z.enum(["done", "dropped", "expired"]);
export type LoopOutcome = z.infer<typeof loopOutcomeSchema>;

export const recordLoopSchema = z
  .object({
    id,
    projectId: id,
    kind: loopKindSchema,
    needs: loopNeedsSchema,
    title: trimmed(RECORD_LIMITS.title),
    state: loopStateSchema,
    openedBy: actorSchema,
    openedAt: iso,
    openEventId: id,
    claim: z.object({ actor: actorSchema, until: iso }).strict().nullable(),
    outcome: loopOutcomeSchema.nullable(),
    closedBy: actorSchema.nullable(),
    closedAt: iso.nullable(),
    evidence: z.array(id).max(20),
    revision: z.number().int().min(1),
    /** Carried from the event that opened it, when that said. */
    severity: severitySchema.optional(),
  })
  .strict();
export type RecordLoop = z.infer<typeof recordLoopSchema>;

export const loopActionSchema = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("claim"),
      minutes: z
        .number()
        .int()
        .min(RECORD_LIMITS.claimMinutes.min)
        .max(RECORD_LIMITS.claimMinutes.max)
        .default(RECORD_LIMITS.claimMinutes.default),
    })
    .strict(),
  z.object({ action: z.literal("release") }).strict(),
  z
    .object({
      action: z.literal("close"),
      outcome: z.enum(["done", "dropped"]),
      evidence: z.array(id).max(20).default([]),
    })
    .strict(),
]);
export type LoopAction = z.infer<typeof loopActionSchema>;

/** What an agent key may do. Publishing and membership are never scopes. */
export const agentScopeSchema = z.enum([
  "read",
  "record",
  "loops",
  "sources",
  "manage",
]);
export type AgentScope = z.infer<typeof agentScopeSchema>;

export const agentKeySchema = z
  .object({
    id,
    holderId: id,
    label: trimmed(60),
    scopes: z.array(agentScopeSchema).min(1),
    /** null means every Project the holder can reach, now and later. */
    projectIds: z.array(id).max(500).nullable(),
    secretHash: z.string().length(64),
    createdAt: iso,
    lastUsedAt: iso.nullable(),
    revokedAt: iso.nullable(),
  })
  .strict();
export type AgentKey = z.infer<typeof agentKeySchema>;

export const agentKeyInputSchema = z
  .object({
    label: trimmed(60),
    scopes: z
      .array(agentScopeSchema)
      .min(1)
      .default(["read", "record", "loops"]),
    projectIds: z.array(id).max(500).nullable().default(null),
  })
  .strict();

export const projectCreateSchema = z
  .object({
    /** The caller's id for this project. Creating it again returns the first. */
    clientId: trimmed(RECORD_LIMITS.clientId).optional(),
    name: trimmed(RECORD_LIMITS.nameLength),
    line: z.string().trim().max(RECORD_LIMITS.lineLength).default(""),
    status: projectStatusSchema.default("active"),
  })
  .strict();

export const projectPatchSchema = z
  .object({
    expectedRevision: z.number().int().min(1),
    name: trimmed(RECORD_LIMITS.nameLength).optional(),
    line: z.string().trim().max(RECORD_LIMITS.lineLength).optional(),
    status: projectStatusSchema.optional(),
    visibility: projectVisibilitySchema.optional(),
  })
  .strict();

export const sourceAttachSchema = z
  .object({
    kind: sourceKindSchema,
    ref: trimmed(500),
    label: z.string().trim().max(120).optional(),
    countsPublicly: z.boolean().default(false),
  })
  .strict();

export const recordEventsRequestSchema = z
  .object({
    events: z.array(eventInputSchema).min(1).max(RECORD_LIMITS.eventsPerWrite),
  })
  .strict();
