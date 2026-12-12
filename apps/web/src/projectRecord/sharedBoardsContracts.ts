import { z } from "zod";

const id = z.string().regex(/^[a-zA-Z0-9_-]{1,128}$/u);
const coord = z.number().finite().min(-100000).max(100000);
const board = { boardId: id };
const item = { ...board, projectId: id };
const inviteRole = z.enum(["reader", "editor"]);
export const boardGrantSchema = z
  .object({ projectId: id, role: z.enum(["viewer", "contributor"]) })
  .strict();
export const boardToken = z.string().regex(/^[a-f0-9]{64}$/u);
export const boardCommandSchema = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("create"),
      name: z.string().trim().min(1).max(80),
      projectIds: z.array(id).max(50),
    })
    .strict(),
  z.object({ action: z.literal("pin"), ...item }).strict(),
  z.object({ action: z.literal("unpin"), ...item }).strict(),
  z
    .object({
      action: z.literal("move"),
      ...item,
      x: coord,
      y: coord,
      revision: z.number().int().nonnegative(),
    })
    .strict(),
  z
    .object({
      action: z.literal("invite"),
      ...board,
      role: inviteRole,
      grants: z.array(boardGrantSchema).max(50),
    })
    .strict(),
  z.object({ action: z.literal("revoke"), ...board, inviteId: id }).strict(),
  z.object({ action: z.literal("accept"), token: boardToken }).strict(),
  z
    .object({
      action: z.literal("access"),
      ...board,
      uid: id,
      role: inviteRole,
      previousRole: inviteRole,
      changes: z
        .array(
          boardGrantSchema.extend({
            role: boardGrantSchema.shape.role.nullable(),
            expected: boardGrantSchema.shape.role.nullable(),
          }),
        )
        .max(150),
    })
    .strict(),
  z.object({ action: z.literal("remove"), ...board, uid: id }).strict(),
  z.object({ action: z.literal("archive"), ...board }).strict(),
]);

export type BoardCommand = z.infer<typeof boardCommandSchema>;
export type BoardGrant = z.infer<typeof boardGrantSchema>;
export type BoardRole = "owner" | z.infer<typeof inviteRole>;
export interface BoardItem {
  projectId: string;
  x: number;
  y: number;
  revision: number;
}
export interface BoardInvite {
  id: string;
  role: Exclude<BoardRole, "owner">;
  expiresAt: string;
  grants: BoardGrant[];
}
export interface SharedBoard {
  id: string;
  name: string;
  role: BoardRole;
  items: BoardItem[];
  members: { uid: string; role: BoardRole }[];
  canArrange: boolean;
  /** Short-lived visibility only. No history, projects or cursor coordinates. */
  present?: { uid: string; until: number }[];
  invites: BoardInvite[];
}
export interface BoardPreview {
  name: string;
  role: Exclude<BoardRole, "owner">;
  projects: (BoardGrant & { name: string })[];
  expiresAt: string;
}
export interface BoardsReply {
  boards: SharedBoard[];
  people: Record<string, string>;
}
export interface BoardReply {
  ok: true;
  boardId: string;
  token?: string;
}

export const boardReviewSchema = z
  .object({ action: z.literal("accessPreview"), ...board })
  .strict();
export interface BoardAccessPreview {
  projects: {
    projectId: string;
    name: string;
    pinned: boolean;
    links: number;
    rights: {
      uid: string;
      grant: BoardGrant["role"] | null;
      retained: BoardGrant["role"] | "owner" | null;
    }[];
  }[];
}

export const boardPresenceSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("appear"), ...board }).strict(),
  z
    .object({
      action: z.literal("renew"),
      ...board,
      lease: z.string().regex(/^[a-f0-9]{64}$/u),
    })
    .strict(),
  z.object({ action: z.literal("hide"), ...board }).strict(),
]);
export type PresenceCommand = z.infer<typeof boardPresenceSchema>;
export type PresenceReply =
  | { lease: string; until: number }
  | { lease: null; until: null };
