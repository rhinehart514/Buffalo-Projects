import { z } from "zod";

/** Shipped work counts toward status for this many days. */
export const SHIPPED_WINDOW_DAYS = 14;
/** The team view reads at most this many Projects per request. */
export const MAX_TEAM_PROJECTS = 30;

const id = z.string().min(1).max(256);
const instant = z.string().datetime();

export const memberRoleSchema = z.enum(["owner", "co_owner", "collaborator"]);
export type MemberRole = z.infer<typeof memberRoleSchema>;

export const statusWaitingOnSchema = z.union([
  z.object({ kind: z.literal("member"), builderId: id }).strict(),
  z.object({ kind: z.literal("outside"), label: z.string() }).strict(),
]);
export type StatusWaitingOn = z.infer<typeof statusWaitingOnSchema>;

export const shippedItemSchema = z
  .object({
    kind: z.enum(["entry", "move"]),
    id,
    title: z.string(),
    builderId: id.nullable(),
    at: instant,
  })
  .strict();
export type ShippedItem = z.infer<typeof shippedItemSchema>;

export const inProgressItemSchema = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("move"),
      moveId: id,
      text: z.string(),
      assigneeId: id.nullable(),
      tasked: z.boolean(),
      agent: z
        .object({ runner: z.string(), builderId: id, status: z.string() })
        .strict()
        .nullable(),
    })
    .strict(),
  z
    .object({
      kind: z.literal("agent"),
      sessionId: id,
      builderId: id,
      agent: z.string(),
      summary: z.string(),
      reportedAt: instant,
    })
    .strict(),
]);
export type InProgressItem = z.infer<typeof inProgressItemSchema>;

export const blockedItemSchema = z
  .object({
    moveId: id,
    text: z.string(),
    blockedOn: z.string(),
    assigneeId: id.nullable(),
  })
  .strict();
export type BlockedItem = z.infer<typeof blockedItemSchema>;

export const waitingItemSchema = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("move"),
      moveId: id,
      text: z.string(),
      waitingOn: statusWaitingOnSchema,
      reason: z.string().nullable(),
      assigneeId: id.nullable(),
    })
    .strict(),
  z
    .object({
      kind: z.literal("agentTask"),
      taskId: id,
      moveId: id,
      text: z.string(),
      waitingOn: statusWaitingOnSchema,
      action: z.enum(["start", "review"]),
    })
    .strict(),
]);
export type WaitingItem = z.infer<typeof waitingItemSchema>;

export const memberActivitySchema = z
  .object({
    kind: z.enum(["entry", "agent", "move", "model", "task"]),
    label: z.string(),
    at: instant,
  })
  .strict();
export type MemberActivity = z.infer<typeof memberActivitySchema>;

export const statusMemberSchema = z
  .object({
    builderId: id,
    name: z.string(),
    role: memberRoleSchema,
    /** Present only when this member's profile is public. */
    profileHref: z.string().nullable(),
    lastActivity: memberActivitySchema.nullable(),
  })
  .strict();
export type StatusMember = z.infer<typeof statusMemberSchema>;

export const projectStatusSchema = z
  .object({
    project: z
      .object({ id, ownerId: id, title: z.string(), href: z.string() })
      .strict(),
    viewer: z
      .object({
        builderId: id,
        role: memberRoleSchema,
        /** Owners and co-owners can assign and block any open move. */
        canEditModel: z.boolean(),
      })
      .strict(),
    /** False unless an owner or co-owner is on the Project model allowlist. */
    modelEnabled: z.boolean(),
    modelRevision: z.number().int().min(0).nullable(),
    shipped: z.array(shippedItemSchema),
    inProgress: z.array(inProgressItemSchema),
    blocked: z.array(blockedItemSchema),
    waitingOn: z.array(waitingItemSchema),
    members: z.array(statusMemberSchema),
    /** Items waiting on the viewer: member waits and agent tasks to start or review. */
    needsViewer: z.number().int().min(0),
    /** Open moves assigned to the viewer. */
    assignedToViewer: z.number().int().min(0),
    lastActivityAt: instant.nullable(),
    generatedAt: instant,
  })
  .strict();
export type ProjectStatus = z.infer<typeof projectStatusSchema>;

export const teamStatusSchema = z
  .object({
    projects: z.array(projectStatusSchema),
    /** Projects not read because the viewer is on more than the limit. */
    omitted: z.number().int().min(0),
  })
  .strict();
export type TeamStatus = z.infer<typeof teamStatusSchema>;
