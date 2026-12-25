import "server-only";

import { randomBytes } from "node:crypto";

import { TEAM_LIMITS, type TeamRole } from "@buffalo/schema";
import type {
  Firestore,
  QueryDocumentSnapshot,
  Transaction,
} from "firebase-admin/firestore";
import { z } from "zod";

import {
  teamInviteSchema,
  teamMemberSchema,
  teamSchema,
  teamTokenSchema,
  type Team,
  type TeamInvite,
  type TeamMember,
} from "./contracts";

import { hashToken } from "@/lib/hashToken";
import { RecordRuleBroken } from "@/projectRecord/core";
import {
  releaseOwnerlessProjects,
  syncTeamProjects,
  unlinkTeam,
} from "@/projectRecord/teamLinksStore";
import { adminDb } from "@/services/firebaseAdmin";
import { DAY_MS } from "@/time/duration";

// teams/{teamId}                     the team's name, its columns and saved views,
//                                    and its join link while it is on
// teamMembers/{teamId}_{uid}         one document per member (account deletion: uid)
// teamInvites/{sha256(token)}        an invite or the join link (account deletion: invitedBy)
// teamValues/{teamId}_{col}_{proj}   what someone wrote in a value column (account deletion: byUid)
// organizationTeams/{orgId}          the one team that speaks for an Organization
// Which projects are in a team lives in the record (projectRecord/teamLinksStore.ts).

const teams = (db: Firestore) => db.collection("teams");
const members = (db: Firestore) => db.collection("teamMembers");
const invites = (db: Firestore) => db.collection("teamInvites");
export const teamValues = (db: Firestore) => db.collection("teamValues");
const organizationTeams = (db: Firestore) => db.collection("organizationTeams");
const memberId = (teamId: string, uid: string) => `${teamId}_${uid}`;
/** 32 url-safe characters; nobody finds a team by guessing one. */
const newToken = () =>
  randomBytes(24)
    .toString("base64url")
    .replace(/[^\w-]/gu, "x");
const organizationTeamSchema = z.object({ teamId: z.string().min(1) });

interface Options {
  db?: Firestore;
  now?: Date;
}

export async function readTeam(
  teamId: string,
  db: Firestore = adminDb,
): Promise<Team | null> {
  const parsed = teamSchema.safeParse({
    ...(await teams(db).doc(teamId).get()).data(),
    id: teamId,
  });
  return parsed.success ? parsed.data : null;
}

export async function teamMembers(
  teamId: string,
  db: Firestore = adminDb,
): Promise<TeamMember[]> {
  const snapshot = await members(db).where("teamId", "==", teamId).get();
  return snapshot.docs.flatMap((doc) => {
    const parsed = teamMemberSchema.safeParse(doc.data());
    return parsed.success ? [parsed.data] : [];
  });
}

/**
 * Everyone on the team is on its projects: brings each project in the
 * team in line with who is on it now, leaving out `without` (someone on their
 * way off, taken off first so they never keep a project after the team).
 */
export async function syncTeam(
  db: Firestore,
  teamId: string,
  { without, now = new Date() }: { without?: string; now?: Date } = {},
): Promise<void> {
  const uids = new Set(
    (await teamMembers(teamId, db))
      .map((member) => member.uid)
      .filter((uid) => uid !== without),
  );
  await syncTeamProjects(db, teamId, uids, now);
}

export async function teamsOf(
  uid: string,
  db: Firestore = adminDb,
): Promise<TeamMember[]> {
  const snapshot = await members(db).where("uid", "==", uid).get();
  return snapshot.docs.flatMap((doc) => {
    const parsed = teamMemberSchema.safeParse(doc.data());
    return parsed.success ? [parsed.data] : [];
  });
}

/**
 * Someone the Organization's record now names (a claim granted, by reply or
 * by review) joins the team that speaks for it, which starts with them when
 * there is none. One team per Organization: the link is written in the same
 * transaction that makes the team, so two grants never make two teams.
 * Joining says nothing about the record itself; grants stay its authority.
 */
export async function joinOrganizationTeam(
  {
    organizationId,
    name,
    uid,
  }: { organizationId: string; name: string; uid: string },
  { db = adminDb, now = new Date() }: Options = {},
): Promise<{ teamId: string; started: boolean }> {
  const link = organizationTeams(db).doc(organizationId);
  const joined = await db.runTransaction(async (tx) => {
    const linked = organizationTeamSchema.safeParse(
      (await tx.get(link)).data(),
    );
    const teamId = linked.success ? linked.data.teamId : null;
    const joinedAt = now.toISOString();
    if (teamId && (await tx.get(teams(db).doc(teamId))).exists) {
      const mine = members(db).doc(memberId(teamId, uid));
      if (!(await tx.get(mine)).exists) {
        tx.set(mine, { teamId, uid, role: "member", joinedAt });
      }
      return { teamId, started: false };
    }
    const ref = teams(db).doc(randomBytes(10).toString("hex"));
    const team = teamSchema.parse({
      id: ref.id,
      name: name.trim().slice(0, 60) || "Organization",
      createdAt: joinedAt,
      organizationId,
    });
    tx.set(ref, {
      name: team.name,
      createdAt: team.createdAt,
      organizationId,
    });
    tx.set(members(db).doc(memberId(ref.id, uid)), {
      teamId: ref.id,
      uid,
      role: "owner",
      joinedAt,
    });
    tx.set(link, { teamId: ref.id, linkedAt: joinedAt });
    return { teamId: ref.id, started: true };
  });
  await syncTeam(db, joined.teamId, { now });
  return joined;
}

/* People and the ways in (docs/product.md, 12/8 and 12/14): an invite the
 * person accepts, or the join link an owner can turn off. Every one of these
 * is a signed-in person's act; the routes refuse keys before reaching here,
 * except `makeInvite`, which a team owner's agent also reaches through
 * buffalo.team_ask (asks.ts). */

/**
 * A person's place on the team that speaks for an Organization, read inside
 * a write: null when it has no team, "outside" when they aren't on it.
 */
export async function organizationPlaceIn(
  tx: Transaction,
  db: Firestore,
  organizationId: string,
  uid: string,
): Promise<{ stamp: string } | "outside" | null> {
  const link = organizationTeamSchema.safeParse(
    (await tx.get(organizationTeams(db).doc(organizationId))).data(),
  ).data;
  if (!link) {
    return null;
  }
  const member = teamMemberSchema.safeParse(
    (await tx.get(members(db).doc(memberId(link.teamId, uid)))).data(),
  ).data;
  return member ? { stamp: `${link.teamId} ${member.joinedAt}` } : "outside";
}

/** A person's place on a team, or null. */
export async function membershipOf(
  db: Firestore,
  teamId: string,
  uid: string,
): Promise<TeamMember | null> {
  return (
    teamMemberSchema.safeParse(
      (await members(db).doc(memberId(teamId, uid)).get()).data(),
    ).data ?? null
  );
}

async function ownerOf(db: Firestore, teamId: string, uid: string) {
  const member = await membershipOf(db, teamId, uid);
  if (!member) {
    throw new RecordRuleBroken("not-found", "Team is unavailable");
  }
  if (member.role !== "owner") {
    throw new RecordRuleBroken("forbidden", "Only a team owner can do this");
  }
  return member;
}

export async function createTeam(
  db: Firestore,
  uid: string,
  name: string,
  now: Date,
): Promise<Team> {
  if ((await teamsOf(uid, db)).length >= TEAM_LIMITS.members) {
    throw new RecordRuleBroken(
      "invalid",
      "Leave a team before starting another",
    );
  }
  const ref = teams(db).doc(randomBytes(10).toString("hex"));
  const team = teamSchema.parse({
    id: ref.id,
    name,
    createdAt: now.toISOString(),
    organizationId: null,
  });
  const batch = db.batch();
  batch.set(ref, {
    name: team.name,
    createdAt: team.createdAt,
    organizationId: null,
  });
  batch.set(members(db).doc(memberId(ref.id, uid)), {
    teamId: ref.id,
    uid,
    role: "owner",
    joinedAt: team.createdAt,
  });
  await batch.commit();
  return team;
}

export async function renameTeam(
  db: Firestore,
  uid: string,
  teamId: string,
  name: string,
): Promise<Team> {
  await ownerOf(db, teamId, uid);
  await teams(db).doc(teamId).update({ name: name.trim() });
  const team = await readTeam(teamId, db);
  if (!team) {
    throw new RecordRuleBroken("not-found", "Team is unavailable");
  }
  return team;
}

/** An invite for one person, one use, for two weeks. The token is shown once. */
export async function makeInvite(
  db: Firestore,
  uid: string,
  teamId: string,
  label: string,
  now: Date,
): Promise<{ token: string; invite: TeamInvite & { id: string } }> {
  await ownerOf(db, teamId, uid);
  const token = newToken();
  const invite = teamInviteSchema.parse({
    teamId,
    invitedBy: uid,
    label,
    reusable: false,
    createdAt: now.toISOString(),
    expiresAt: new Date(
      now.getTime() + TEAM_LIMITS.inviteDays * DAY_MS,
    ).toISOString(),
  });
  const id = hashToken(token);
  await invites(db).doc(id).create(invite);
  return { token, invite: { ...invite, id } };
}

/** Invites still waiting, for the team's owners: who for, by whom, until when. Never a token. */
export async function pendingInvites(
  db: Firestore,
  uid: string,
  teamId: string,
  now: Date,
): Promise<(TeamInvite & { id: string })[]> {
  await ownerOf(db, teamId, uid);
  const snap = await invites(db).where("teamId", "==", teamId).get();
  return snap.docs
    .flatMap((doc) => {
      const invite = teamInviteSchema.safeParse(doc.data()).data;
      return invite &&
        !invite.reusable &&
        invite.expiresAt &&
        Date.parse(invite.expiresAt) > now.getTime()
        ? [{ ...invite, id: doc.id }]
        : [];
    })
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function revokeInvite(
  db: Firestore,
  uid: string,
  teamId: string,
  inviteId: string,
): Promise<void> {
  await ownerOf(db, teamId, uid);
  const ref = invites(db).doc(inviteId);
  const invite = teamInviteSchema.safeParse((await ref.get()).data()).data;
  if (invite?.teamId === teamId && !invite.reusable) {
    await ref.delete();
  }
}

const joinLinkSchema = z.object({ joinLink: teamTokenSchema });

/** The team's join link for its owners, or null when it is off. */
export async function joinLinkOf(
  db: Firestore,
  uid: string,
  teamId: string,
): Promise<string | null> {
  await ownerOf(db, teamId, uid);
  return (
    joinLinkSchema.safeParse((await teams(db).doc(teamId).get()).data()).data
      ?.joinLink ?? null
  );
}

/**
 * Turns the join link on (a new token, which ends any old one) or off. Off
 * deletes it, so the address stops working at once.
 */
export async function setJoinLink(
  db: Firestore,
  uid: string,
  teamId: string,
  on: boolean,
  now: Date,
): Promise<string | null> {
  await ownerOf(db, teamId, uid);
  const teamRef = teams(db).doc(teamId);
  const token = on ? newToken() : null;
  await db.runTransaction(async (tx) => {
    const current = joinLinkSchema.safeParse((await tx.get(teamRef)).data())
      .data?.joinLink;
    if (current) {
      tx.delete(invites(db).doc(hashToken(current)));
    }
    if (token) {
      tx.set(
        invites(db).doc(hashToken(token)),
        teamInviteSchema.parse({
          teamId,
          invitedBy: uid,
          label: "",
          reusable: true,
          createdAt: now.toISOString(),
          expiresAt: null,
        }),
      );
    }
    tx.update(teamRef, { joinLink: token });
  });
  return token;
}

async function inviteFor(db: Firestore, token: string, now: Date) {
  if (!teamTokenSchema.safeParse(token).success) {
    return null;
  }
  const ref = invites(db).doc(hashToken(token));
  const invite = teamInviteSchema.safeParse((await ref.get()).data()).data;
  if (
    !invite ||
    (invite.expiresAt !== null && Date.parse(invite.expiresAt) <= now.getTime())
  ) {
    return null;
  }
  return { ref, invite };
}

/** What someone holding a link sees before saying yes: the team's name, and whether they're on it. */
export async function joinPreview(
  db: Firestore,
  uid: string,
  token: string,
  now: Date,
): Promise<{ teamId: string; name: string; on: boolean }> {
  const found = await inviteFor(db, token, now);
  const team = found ? await readTeam(found.invite.teamId, db) : null;
  if (!found || !team) {
    throw new RecordRuleBroken(
      "not-found",
      "That link was turned off or ran out",
    );
  }
  return {
    teamId: team.id,
    name: team.name,
    on: (await membershipOf(db, team.id, uid)) !== null,
  };
}

/**
 * The person's own yes: they join by an invite (used up) or the join link.
 * Already on the team, nothing changes.
 */
export async function joinTeam(
  db: Firestore,
  uid: string,
  token: string,
  now: Date,
): Promise<{ teamId: string; role: TeamRole }> {
  const found = await inviteFor(db, token, now);
  if (!found) {
    throw new RecordRuleBroken(
      "not-found",
      "That link was turned off or ran out",
    );
  }
  const { teamId } = found.invite;
  const mine = members(db).doc(memberId(teamId, uid));
  const joined = await db.runTransaction(async (tx) => {
    const [teamSnap, inviteSnap, memberSnap, everyone] = await Promise.all([
      tx.get(teams(db).doc(teamId)),
      tx.get(found.ref),
      tx.get(mine),
      tx.get(members(db).where("teamId", "==", teamId)),
    ]);
    if (!teamSnap.exists || !inviteSnap.exists) {
      throw new RecordRuleBroken(
        "not-found",
        "That link was turned off or ran out",
      );
    }
    const current = teamMemberSchema.safeParse(memberSnap.data()).data;
    if (current) {
      return { teamId, role: current.role };
    }
    if (everyone.docs.length >= TEAM_LIMITS.members) {
      throw new RecordRuleBroken(
        "invalid",
        `A team has up to ${TEAM_LIMITS.members} people`,
      );
    }
    if (!found.invite.reusable) {
      tx.delete(found.ref);
    }
    tx.set(mine, {
      teamId,
      uid,
      role: "member",
      joinedAt: now.toISOString(),
    });
    return { teamId, role: "member" as const };
  });
  // On the team is on its projects: they reach them now, and so do their agents.
  await syncTeam(db, teamId, { now });
  return joined;
}

/** An owner makes someone an owner, or a member again. A team keeps one owner. */
export async function setMemberRole(
  db: Firestore,
  uid: string,
  teamId: string,
  target: string,
  role: TeamRole,
): Promise<void> {
  await ownerOf(db, teamId, uid);
  await db.runTransaction(async (tx) => {
    const ref = members(db).doc(memberId(teamId, target));
    const [snap, everyone] = await Promise.all([
      tx.get(ref),
      tx.get(members(db).where("teamId", "==", teamId)),
    ]);
    const member = teamMemberSchema.safeParse(snap.data()).data;
    if (!member) {
      throw new RecordRuleBroken("not-found", "They aren't on this team");
    }
    const owners = everyone.docs.filter((doc) => doc.get("role") === "owner");
    if (role === "member" && member.role === "owner" && owners.length <= 1) {
      throw new RecordRuleBroken(
        "invalid",
        "A team keeps at least one owner; make someone else an owner first",
      );
    }
    tx.update(ref, { role });
  });
}

/**
 * Someone leaves (target is themselves) or an owner takes them off. They lose
 * the team's table at once, and so do their agents; a project that no owner
 * on the team owns goes back to its owners, with what the team wrote about it.
 * The last owner leaves only once someone else owns the team; alone, leaving
 * deletes it.
 */
export async function leaveTeam(
  db: Firestore,
  uid: string,
  teamId: string,
  target: string,
): Promise<{ teamDeleted: boolean }> {
  if (target !== uid) {
    await ownerOf(db, teamId, uid);
  }
  // Off the team's projects first, so nobody keeps one after leaving; if
  // leaving is then refused, they are put back.
  await syncTeam(db, teamId, { without: target });
  let outcome: "alone" | "left";
  try {
    outcome = await leaveTransaction(db, uid, teamId, target);
  } catch (error) {
    await syncTeam(db, teamId);
    throw error;
  }
  if (outcome === "alone") {
    await removeTeam(db, teamId);
    return { teamDeleted: true };
  }
  await releaseProjectsOf(db, teamId);
  return { teamDeleted: false };
}

function leaveTransaction(
  db: Firestore,
  uid: string,
  teamId: string,
  target: string,
): Promise<"alone" | "left"> {
  return db.runTransaction(async (tx) => {
    const ref = members(db).doc(memberId(teamId, target));
    const [snap, everyone] = await Promise.all([
      tx.get(ref),
      tx.get(members(db).where("teamId", "==", teamId)),
    ]);
    const member = teamMemberSchema.safeParse(snap.data()).data;
    if (!member) {
      throw new RecordRuleBroken(
        "not-found",
        target === uid ? "Team is unavailable" : "They aren't on this team",
      );
    }
    const others = everyone.docs.filter((doc) => doc.get("uid") !== target);
    if (others.length === 0) {
      return "alone" as const;
    }
    if (
      member.role === "owner" &&
      !others.some((doc) => doc.get("role") === "owner")
    ) {
      throw new RecordRuleBroken(
        "invalid",
        "Make someone else an owner before you leave, or delete the team",
      );
    }
    tx.delete(ref);
    return "left" as const;
  });
}

/** Projects with no owner left on the team go back to their owners, with their values. */
async function releaseProjectsOf(db: Firestore, teamId: string) {
  const remaining = await teamMembers(teamId, db);
  const released = await releaseOwnerlessProjects(
    db,
    teamId,
    new Set(remaining.map((member) => member.uid)),
  );
  await deleteValues(db, teamId, (doc) =>
    released.includes(String(doc.get("projectId"))),
  );
}

/** What the team wrote, matching `match`; everything when none is given. */
export async function deleteValues(
  db: Firestore,
  teamId: string,
  match: (doc: QueryDocumentSnapshot) => boolean = () => true,
): Promise<void> {
  const snap = await teamValues(db).where("teamId", "==", teamId).get();
  const gone = snap.docs.filter(match);
  for (let i = 0; i < gone.length; i += 400) {
    const batch = db.batch();
    for (const doc of gone.slice(i, i + 400)) {
      batch.delete(doc.ref);
    }
    await batch.commit();
  }
}

/** An owner deletes the team. Its projects go back to their owners, untouched. */
export async function deleteTeam(
  db: Firestore,
  uid: string,
  teamId: string,
): Promise<void> {
  await ownerOf(db, teamId, uid);
  await removeTeam(db, teamId);
}

async function removeTeam(db: Firestore, teamId: string) {
  // Ways in first, so nobody joins a team that is going.
  const ways = await invites(db).where("teamId", "==", teamId).get();
  const people = await members(db).where("teamId", "==", teamId).get();
  const team = await readTeam(teamId, db);
  const link = team?.organizationId
    ? organizationTeams(db).doc(team.organizationId)
    : null;
  const linked =
    link && (await link.get()).get("teamId") === teamId ? [link] : [];
  const refs = [
    ...ways.docs.map((doc) => doc.ref),
    ...people.docs.map((doc) => doc.ref),
    ...linked,
  ];
  for (let i = 0; i < refs.length; i += 400) {
    const batch = db.batch();
    for (const ref of refs.slice(i, i + 400)) {
      batch.delete(ref);
    }
    await batch.commit();
  }
  await unlinkTeam(db, teamId);
  await deleteValues(db, teamId);
  await teams(db).doc(teamId).delete();
}

/**
 * An account being deleted leaves every team. A team it alone owned passes to
 * whoever joined it first; a team it was alone on is deleted. Its projects
 * that no one left on a team owns go back (to nobody else). Their place on
 * each team, invites and values then go with the account (account/deletion.ts).
 */
export async function departTeams(
  db: Firestore,
  uid: string,
): Promise<{ teamsLeft: number; teamsDeleted: number }> {
  let teamsLeft = 0;
  let teamsDeleted = 0;
  for (const membership of await teamsOf(uid, db)) {
    const everyone = await teamMembers(membership.teamId, db);
    const others = everyone
      .filter((member) => member.uid !== uid)
      .sort((a, b) => a.joinedAt.localeCompare(b.joinedAt));
    if (others.length === 0) {
      await removeTeam(db, membership.teamId);
      teamsDeleted += 1;
      continue;
    }
    if (
      membership.role === "owner" &&
      !others.some((member) => member.role === "owner")
    ) {
      await members(db)
        .doc(memberId(membership.teamId, others[0]!.uid))
        .update({ role: "owner" });
    }
    // A join link they turned on goes off with them, as their invites do.
    const ref = teams(db).doc(membership.teamId);
    const link = joinLinkSchema.safeParse((await ref.get()).data()).data;
    if (
      link &&
      (await invites(db).doc(hashToken(link.joinLink)).get()).get(
        "invitedBy",
      ) === uid
    ) {
      await invites(db).doc(hashToken(link.joinLink)).delete();
      await ref.update({ joinLink: null });
    }
    await syncTeam(db, membership.teamId, { without: uid });
    await members(db).doc(memberId(membership.teamId, uid)).delete();
    await releaseProjectsOf(db, membership.teamId);
    teamsLeft += 1;
  }
  return { teamsLeft, teamsDeleted };
}
