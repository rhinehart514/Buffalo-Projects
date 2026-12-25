import { randomBytes } from "node:crypto";

import {
  recordProjectSchema,
  RECORD_LIMITS,
  memberRoleSchema,
  type MemberRole,
  type RecordProject,
} from "@buffalo/schema";
import type { Firestore, Transaction } from "firebase-admin/firestore";
import { z } from "zod";

import { child, projectRef, RECORD_COLLECTIONS } from "./collectionsStore";
import { RecordRuleBroken, sha256 } from "./core";
import { boardGrantSchema } from "./sharedBoardsContracts";
import type {
  BoardCommand,
  BoardGrant,
  BoardItem,
  BoardReply,
  SharedBoard,
} from "./sharedBoardsContracts";

import { DAY_MS } from "@/time/duration";

/** A board may arrange work, never authorize a read of that work. Board
 * grants are materialized into normal project membership atomically, so the
 * same checks cover agents, private pages, inboxes, previews and tasks. */
const boardSchema = z.object({
  id: z.string(),
  name: z.string(),
  memberIds: z.array(z.string()),
  members: z.array(
    z.object({ uid: z.string(), role: z.enum(["reader", "editor", "owner"]) }),
  ),
  items: z.array(
    z.object({
      projectId: z.string(),
      x: z.number(),
      y: z.number(),
      revision: z.number(),
    }),
  ),
  presence: z
    .array(z.object({ uid: z.string(), until: z.number(), hash: z.string() }))
    .optional(),
  pinnedIds: z.array(z.string()),
  // Retain grants when a project is unpinned, until explicit withdrawal.
  grantedIds: z.array(z.string()),
  invites: z.array(
    z.object({
      id: z.string(),
      role: z.enum(["reader", "editor"]),
      expiresAt: z.string().datetime(),
      grants: z.array(boardGrantSchema),
    }),
  ),
});
type BoardState = z.infer<typeof boardSchema>;
type Projects = Map<string, RecordProject>;
const accessSchema = z.array(
  z.object({
    uid: z.string(),
    direct: memberRoleSchema.nullable(),
    from: z.array(
      z.object({ boardId: z.string(), role: boardGrantSchema.shape.role }),
    ),
  }),
);
type BoardAccess = z.infer<typeof accessSchema>[number];

const missing = () =>
  new RecordRuleBroken("not-found", "This board or invitation is unavailable.");
const denied = () =>
  new RecordRuleBroken("forbidden", "You don't have access to do that.");
const conflict = (message: string) => new RecordRuleBroken("conflict", message);

function boards(db: Firestore) {
  return db.collection(RECORD_COLLECTIONS.boards);
}
function accessRef(db: Firestore, id: string) {
  return child(db, id, RECORD_COLLECTIONS.boardAccess, "grants");
}

function placement(projectId: string, index: number): BoardItem {
  return {
    projectId,
    x: (index % 3) * 380,
    y: Math.floor(index / 3) * 320,
    revision: 1,
  };
}

async function projectsFor(
  tx: Transaction,
  db: Firestore,
  ids: string[],
): Promise<Projects> {
  const projects: Projects = new Map();
  if (!ids.length) {
    return projects;
  }
  for (const doc of await tx.getAll(
    ...[...new Set(ids)].map((id) => projectRef(db, id)),
  )) {
    if (doc.exists) {
      projects.set(doc.id, recordProjectSchema.parse(doc.data()));
    }
  }
  return projects;
}

function canRead(project: RecordProject | undefined, uid: string) {
  return Boolean(project?.memberIds.includes(uid) && project.members[uid]);
}
function owns(project: RecordProject | undefined, uid: string) {
  return canRead(project, uid) && project?.members[uid] === "owner";
}

function viewOf(
  board: BoardState,
  projects: Projects,
  uid: string,
  now: Date,
): SharedBoard {
  const role = board.members.find((m) => m.uid === uid)?.role;
  if (!role) {
    throw missing();
  }
  const shown = board.items.filter((i) =>
    canRead(projects.get(i.projectId), uid),
  );
  const complete = shown.length === board.items.length;
  return {
    id: board.id,
    name: board.name,
    role,
    items: complete ? shown : shown.map((i, n) => placement(i.projectId, n)),
    canArrange: complete && role !== "reader",
    members: board.members,
    invites:
      role === "owner"
        ? board.invites.filter(
            (i) =>
              i.expiresAt > now.toISOString() &&
              i.grants.every((g) => owns(projects.get(g.projectId), uid)),
          )
        : [],
  };
}

function validInvite(
  board: BoardState,
  token: string,
  projects: Projects,
  now: Date,
) {
  const invite = board.invites.find((i) => i.id === sha256(token));
  const owner = board.members.find((m) => m.role === "owner");
  if (
    !owner ||
    !invite ||
    invite.expiresAt <= now.toISOString() ||
    !invite.grants.every(
      (g) =>
        board.items.some((item) => item.projectId === g.projectId) &&
        owns(projects.get(g.projectId), owner.uid),
    )
  ) {
    throw missing();
  }
  return invite;
}

function invitationId(token: string) {
  return token.slice(0, 32);
}

async function loadBoard(
  tx: Transaction,
  db: Firestore,
  id: string,
): Promise<BoardState> {
  const snap = await tx.get(boards(db).doc(id));
  if (!snap.exists) {
    throw missing();
  }
  return boardSchema.parse(snap.data());
}

/** Direct grants never get downgraded by board membership. If two boards
 * grant access, withdrawing one leaves the strongest surviving grant. */
function strongest(row: BoardAccess): MemberRole | null {
  if (row.direct === "owner" || row.direct === "contributor") {
    return row.direct;
  }
  if (row.from.some((g) => g.role === "contributor")) {
    return "contributor";
  }
  return row.from.length ? "viewer" : row.direct;
}

async function readAccess(
  tx: Transaction,
  db: Firestore,
  id: string,
): Promise<BoardAccess[]> {
  const snap = await tx.get(accessRef(db, id));
  return snap.exists ? accessSchema.parse(snap.get("rows")) : [];
}

/** Direct membership changes replace indirect grants for the affected
 * people. A later board removal can never restore an explicitly revoked role. */
export async function forgetBoardGrants(
  tx: Transaction,
  db: Firestore,
  id: string,
  uids: string[],
) {
  const before = await readAccess(tx, db, id);
  const rows = before.filter((r) => !uids.includes(r.uid));
  if (rows.length !== before.length) {
    tx.set(accessRef(db, id), { rows });
  }
}

async function changeGrants(
  tx: Transaction,
  db: Firestore,
  projects: Projects,
  boardId: string,
  now: Date,
  change:
    | { add: BoardGrant[]; uid: string }
    | { remove: string | null }
    | Extract<BoardCommand, { action: "access" }>,
) {
  const values = await Promise.all(
    [...projects].map(async ([id, p]) => ({
      id,
      p,
      rows: await readAccess(tx, db, id),
    })),
  );
  for (const { id, p, rows } of values) {
    const members = { ...p.members };
    if (!("remove" in change)) {
      const grant = ("add" in change ? change.add : change.changes).find(
        (g) => g.projectId === id,
      );
      if (!grant) {
        continue;
      }
      const row = rows.find((r) => r.uid === change.uid) ?? {
        uid: change.uid,
        direct: members[change.uid] ?? null,
        from: [],
      };
      if (!rows.includes(row)) {
        rows.push(row);
      }
      const previous =
        row.from.find((g) => g.boardId === boardId)?.role ?? null;
      if ("expected" in grant && previous !== grant.expected) {
        throw conflict("Access changed. Review it again.");
      }
      row.from = row.from.filter((g) => g.boardId !== boardId);
      if (grant.role) {
        row.from.push({ boardId, role: grant.role });
      }
      const role = strongest(row);
      if (role) {
        members[row.uid] = role;
      } else {
        delete members[row.uid];
      }
    } else {
      let dirty = false;
      for (const row of rows) {
        if (change.remove !== null && change.remove !== row.uid) {
          continue;
        }
        if (!row.from.some((g) => g.boardId === boardId)) {
          continue;
        }
        dirty = true;
        row.from = row.from.filter((g) => g.boardId !== boardId);
        const role = strongest(row);
        if (role) {
          members[row.uid] = role;
        } else {
          delete members[row.uid];
        }
      }
      if (!dirty) {
        continue;
      }
    }
    const memberIds = Object.keys(members);
    if (memberIds.length > RECORD_LIMITS.owners) {
      throw conflict("This project has reached its member limit.");
    }
    tx.set(accessRef(db, id), { rows: rows.filter((r) => r.from.length) });
    tx.update(projectRef(db, id), {
      members,
      memberIds,
      revision: p.revision + 1,
      updatedAt: now.toISOString(),
    });
  }
}

async function createBoard(
  db: Firestore,
  uid: string,
  command: Extract<BoardCommand, { action: "create" }>,
): Promise<BoardReply> {
  const id = randomBytes(16).toString("hex");
  const ids = [...new Set(command.projectIds)];
  return db.runTransaction(async (tx) => {
    const projects = await projectsFor(tx, db, ids);
    if (!ids.every((i) => owns(projects.get(i), uid))) {
      throw denied();
    }
    const board: BoardState = {
      id,
      name: command.name,
      memberIds: [uid],
      members: [{ uid, role: "owner" }],
      items: ids.map(placement),
      pinnedIds: ids,
      grantedIds: [],
      invites: [],
    };
    tx.create(boards(db).doc(id), board);
    return { ok: true, boardId: id };
  });
}

type Edit = Exclude<
  BoardCommand,
  { action: "create" | "accept" | "remove" | "archive" | "access" }
>;
function editBoard(
  board: BoardState,
  cmd: Edit,
  projects: Projects,
  uid: string,
  now: Date,
): string | undefined {
  const view = viewOf(board, projects, uid, now);
  const owner = view.role === "owner";
  if (view.role === "reader") {
    throw denied();
  }
  if (cmd.action === "invite") {
    if (
      !owner ||
      !cmd.grants.every(
        (g) =>
          board.items.some((i) => i.projectId === g.projectId) &&
          owns(projects.get(g.projectId), uid),
      )
    ) {
      throw denied();
    }
    if (
      new Set(cmd.grants.map((g) => g.projectId)).size !== cmd.grants.length
    ) {
      throw conflict("Choose one role per project.");
    }
    if (board.invites.length >= 20) {
      throw conflict("Revoke an invitation before creating another.");
    }
    const token = board.id + randomBytes(16).toString("hex");
    board.invites.push({
      id: sha256(token),
      role: cmd.role,
      grants: cmd.grants,
      expiresAt: new Date(now.getTime() + 7 * DAY_MS).toISOString(),
    });
    return token;
  }
  if (cmd.action === "revoke") {
    if (!owner) {
      throw denied();
    }
    board.invites = board.invites.filter((i) => i.id !== cmd.inviteId);
    return;
  }
  const item = board.items.find((i) => i.projectId === cmd.projectId);
  if (cmd.action === "pin") {
    if (!owns(projects.get(cmd.projectId), uid)) {
      throw denied();
    }
    if (item) {
      return;
    }
    if (board.items.length >= 50) {
      throw conflict("A board holds up to 50 projects.");
    }
    board.items.push(placement(cmd.projectId, board.items.length));
    return;
  }
  if (!item || !canRead(projects.get(cmd.projectId), uid)) {
    throw missing();
  }
  if (cmd.action === "unpin") {
    if (!owns(projects.get(cmd.projectId), uid)) {
      throw denied();
    }
    board.items = board.items.filter((i) => i !== item);
    board.invites = board.invites.filter(
      (i) => !i.grants.some((g) => g.projectId === cmd.projectId),
    );
    return;
  }
  if (!view.canArrange) {
    throw denied();
  }
  if (item.revision !== cmd.revision) {
    throw conflict("This project moved. Reapply your change.");
  }
  Object.assign(item, { x: cmd.x, y: cmd.y, revision: item.revision + 1 });
  return undefined;
}

export async function changeSharedBoard(
  db: Firestore,
  uid: string,
  cmd: BoardCommand,
  now: Date,
): Promise<BoardReply> {
  if (cmd.action === "create") {
    return createBoard(db, uid, cmd);
  }
  const boardId =
    cmd.action === "accept" ? invitationId(cmd.token) : cmd.boardId;
  return db.runTransaction(async (tx) => {
    const ref = boards(db).doc(boardId);
    const board = await loadBoard(tx, db, boardId);
    const me = board.members.find((m) => m.uid === uid);
    if (!me && cmd.action !== "accept") {
      throw missing();
    }
    board.invites = board.invites.filter(
      (i) => i.expiresAt > now.toISOString(),
    );
    if (cmd.action === "access") {
      const target = board.members.find((m) => m.uid === cmd.uid);
      if (me?.role !== "owner" || !target || target.role === "owner") {
        throw denied();
      }
      if (target.role !== cmd.previousRole) {
        throw conflict("The board role changed. Review it again.");
      }
      const ids = cmd.changes.map((g) => g.projectId);
      if (new Set(ids).size !== ids.length) {
        throw conflict("Choose one role per project.");
      }
      const projects = await projectsFor(tx, db, ids);
      for (const grant of cmd.changes) {
        if (
          !owns(projects.get(grant.projectId), uid) ||
          !(
            board.pinnedIds.includes(grant.projectId) ||
            (!grant.role && board.grantedIds.includes(grant.projectId))
          )
        ) {
          throw denied();
        }
      }
      board.grantedIds = [...new Set([...board.grantedIds, ...ids])];
      if (board.grantedIds.length > 100) {
        throw conflict("Start another board to share more projects.");
      }
      await changeGrants(tx, db, projects, boardId, now, cmd);
      target.role = cmd.role;
    } else if (cmd.action === "archive" || cmd.action === "remove") {
      const departing = cmd.action === "archive" ? null : cmd.uid;
      if (me?.role !== "owner" && departing !== uid) {
        throw denied();
      }
      if (
        departing !== null &&
        board.members.find((m) => m.uid === departing)?.role === "owner"
      ) {
        throw denied();
      }
      const projects = await projectsFor(tx, db, board.grantedIds);
      await changeGrants(tx, db, projects, boardId, now, { remove: departing });
      if (departing === null) {
        tx.delete(ref);
        return { ok: true, boardId };
      }
      board.members = board.members.filter((m) => m.uid !== departing);
      board.memberIds = board.memberIds.filter((id) => id !== departing);
      if (board.presence) {
        board.presence = board.presence.filter(
          (entry) => entry.uid !== departing,
        );
      }
    } else {
      const ids = board.items.map((i) => i.projectId);
      if (cmd.action === "pin") {
        ids.push(cmd.projectId);
      }
      const projects = await projectsFor(tx, db, ids);
      if (cmd.action === "accept") {
        if (me) {
          throw conflict("You're already on this board.");
        }
        if (board.memberIds.length >= 50) {
          throw conflict("This board has reached its member limit.");
        }
        const invite = validInvite(board, cmd.token, projects, now);
        board.grantedIds = [
          ...new Set([
            ...board.grantedIds,
            ...invite.grants.map((g) => g.projectId),
          ]),
        ];
        if (board.grantedIds.length > 100) {
          throw conflict("Start another board to share more projects.");
        }
        await changeGrants(tx, db, projects, boardId, now, {
          add: invite.grants,
          uid,
        });
        board.invites = board.invites.filter((i) => i !== invite);
        board.memberIds.push(uid);
        board.members.push({ uid, role: invite.role });
      } else {
        const token = editBoard(board, cmd, projects, uid, now);
        board.pinnedIds = board.items.map((item) => item.projectId);
        tx.set(ref, board);
        return token ? { ok: true, boardId, token } : { ok: true, boardId };
      }
    }
    tx.set(ref, board);
    return { ok: true, boardId };
  });
}

export async function leaveSharedBoards(db: Firestore, uid: string, now: Date) {
  const list = await boards(db).where("memberIds", "array-contains", uid).get();
  for (const doc of list.docs) {
    const board = boardSchema.parse(doc.data());
    const owner = board.members.some(
      (m) => m.uid === uid && m.role === "owner",
    );
    await changeSharedBoard(
      db,
      uid,
      owner
        ? { action: "archive", boardId: doc.id }
        : { action: "remove", boardId: doc.id, uid },
      now,
    );
  }
}

/** Project deletion also removes pending invitations, including stale pins. */
export async function removeBoardPins(db: Firestore, projectId: string) {
  const results = await Promise.all(
    ["pinnedIds", "grantedIds"].map((field) =>
      boards(db).where(field, "array-contains", projectId).get(),
    ),
  );
  for (const id of new Set(
    results.flatMap((list) => list.docs.map((doc) => doc.id)),
  )) {
    await db.runTransaction(async (tx) => {
      const ref = boards(db).doc(id);
      const snap = await tx.get(ref);
      if (!snap.exists) {
        return;
      }
      const board = boardSchema.parse(snap.data());
      tx.update(ref, {
        items: board.items.filter((item) => item.projectId !== projectId),
        pinnedIds: board.pinnedIds.filter((p) => p !== projectId),
        grantedIds: board.grantedIds.filter((p) => p !== projectId),
        invites: board.invites.filter(
          (i) => !i.grants.some((g) => g.projectId === projectId),
        ),
      });
    });
  }
}
