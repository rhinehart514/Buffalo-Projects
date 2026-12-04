import "server-only";

import { randomBytes } from "node:crypto";

import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import {
  TEAM_INVITE_DAYS,
  TEAM_LIMIT,
  ownerOf,
  teamInviteSchema,
  teamMemberSchema,
  teamSchema,
  type AgentRules,
  type PendingInvite,
  type Team,
  type TeamInvite,
  type TeamMember,
  type UpdateTeamInput,
} from "./contracts";

import {
  BuildConflict,
  BuildForbidden,
  BuildInvalid,
} from "@/lib/operationErrors";
import { issueTeamGrant, revokeTeamGrant } from "@/organizations/teamGrants";
import { adminDb } from "@/services/firebaseAdmin";

// teams/{teamId}                 name and the agent's rules
// teamMembers/{teamId}_{uid}     one document per member (account deletion: uid)
// teamInvites/{token}            a link a member copies and sends themselves
// organizationTeams/{orgId}      the one team that speaks for an Organization

export class TeamNotFound extends BuildInvalid {
  constructor() {
    super("That team doesn't exist.");
  }
}

const teams = (db: Firestore) => db.collection("teams");
const members = (db: Firestore) => db.collection("teamMembers");
const invites = (db: Firestore) => db.collection("teamInvites");
const organizationTeams = (db: Firestore) => db.collection("organizationTeams");
const memberId = (teamId: string, uid: string) => `${teamId}_${uid}`;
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

/** The member record, or a refusal: a team is only readable by its people. */
export async function requireMember(
  teamId: string,
  uid: string,
  db: Firestore = adminDb,
): Promise<{ team: Team; members: TeamMember[]; you: TeamMember }> {
  const team = await readTeam(teamId, db);
  if (!team) {
    throw new TeamNotFound();
  }
  const all = await teamMembers(teamId, db);
  const you = all.find((member) => member.uid === uid);
  if (!you) {
    throw new BuildForbidden("You're not on this team.");
  }
  return { team, members: all, you: roleNow(you, all) };
}

/** A member's role as it stands, with the owner rule applied. */
function roleNow(member: TeamMember, all: readonly TeamMember[]): TeamMember {
  return { ...member, role: ownerOf(all) === member.uid ? "owner" : "member" };
}

export async function createTeam(
  uid: string,
  name: string,
  { db = adminDb, now = new Date() }: Options = {},
): Promise<Team> {
  if ((await teamsOf(uid, db)).length >= TEAM_LIMIT) {
    throw new BuildConflict("That's as many teams as one person can be on.");
  }
  const ref = teams(db).doc(randomBytes(10).toString("hex"));
  const team: Team = teamSchema.parse({
    id: ref.id,
    name,
    createdAt: now.toISOString(),
  });
  const member: TeamMember = {
    teamId: ref.id,
    uid,
    role: "owner",
    joinedAt: now.toISOString(),
  };
  const batch = db.batch();
  batch.set(ref, {
    name: team.name,
    createdAt: team.createdAt,
    agent: team.agent,
    organizationId: null,
  });
  batch.set(members(db).doc(memberId(ref.id, uid)), member);
  await batch.commit();
  return team;
}

export async function updateTeam(
  teamId: string,
  uid: string,
  input: UpdateTeamInput,
  db: Firestore = adminDb,
): Promise<Team> {
  const { team, you } = await requireMember(teamId, uid, db);
  if (you.role !== "owner") {
    throw new BuildForbidden("Only the team's owner can change this.");
  }
  const agent: AgentRules = { ...team.agent, ...input.agent };
  const next: Team = { ...team, name: input.name ?? team.name, agent };
  await teams(db).doc(teamId).set({ name: next.name, agent }, { merge: true });
  return next;
}

export async function createInvite(
  teamId: string,
  uid: string,
  label: string,
  { db = adminDb, now = new Date() }: Options = {},
): Promise<TeamInvite> {
  const { members: all } = await requireMember(teamId, uid, db);
  if (all.length >= TEAM_LIMIT) {
    throw new BuildConflict("This team is full.");
  }
  const invite: TeamInvite = {
    token: randomBytes(18).toString("base64url"),
    teamId,
    invitedBy: uid,
    label,
    createdAt: now.toISOString(),
    expiresAt: new Date(
      now.getTime() + TEAM_INVITE_DAYS * 86_400_000,
    ).toISOString(),
  };
  await invites(db).doc(invite.token).set(invite);
  return invite;
}

/** The invites still waiting on a team, newest first, without their tokens. Members only. */
export async function pendingInvites(
  teamId: string,
  uid: string,
  { db = adminDb, now = new Date() }: Options = {},
): Promise<PendingInvite[]> {
  await requireMember(teamId, uid, db);
  const snapshot = await invites(db).where("teamId", "==", teamId).get();
  const at = now.toISOString();
  return snapshot.docs
    .flatMap((doc) => {
      const parsed = teamInviteSchema.safeParse(doc.data());
      if (!parsed.success || parsed.data.expiresAt < at) {
        return [];
      }
      const { label, invitedBy, createdAt, expiresAt } = parsed.data;
      return [{ label, invitedBy, createdAt, expiresAt }];
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function readInvite(
  token: string,
  db: Firestore = adminDb,
): Promise<TeamInvite | null> {
  const parsed = teamInviteSchema.safeParse(
    (await invites(db).doc(token).get()).data(),
  );
  return parsed.success ? parsed.data : null;
}

/** Joining spends the link: one link, one person. */
export async function acceptInvite(
  token: string,
  uid: string,
  { db = adminDb, now = new Date() }: Options = {},
): Promise<Team> {
  const invite = await readInvite(token, db);
  if (!invite || invite.expiresAt < now.toISOString()) {
    throw new BuildInvalid("That invite has ended. Ask for a new one.");
  }
  const team = await readTeam(invite.teamId, db);
  if (!team) {
    throw new TeamNotFound();
  }
  const all = await teamMembers(invite.teamId, db);
  if (!all.some((member) => member.uid === uid)) {
    if (all.length >= TEAM_LIMIT) {
      throw new BuildConflict("This team is full.");
    }
    await members(db).doc(memberId(invite.teamId, uid)).set({
      teamId: invite.teamId,
      uid,
      role: "member",
      joinedAt: now.toISOString(),
    });
  }
  // Joining an Organization's team lets them work on its record (ADR 0006).
  if (team.organizationId) {
    await issueTeamGrant(
      { organizationId: team.organizationId, teamId: team.id, uid },
      { db, now },
    );
  }
  await invites(db).doc(token).delete();
  return team;
}

/** The owner can remove anyone; anyone can leave. The last person leaving ends the team. */
export async function removeMember(
  teamId: string,
  actor: string,
  target: string,
  db: Firestore = adminDb,
): Promise<void> {
  const { team, you, members: all } = await requireMember(teamId, actor, db);
  if (actor !== target && you.role !== "owner") {
    throw new BuildForbidden("Only the team's owner can remove someone.");
  }
  if (!all.some((member) => member.uid === target)) {
    throw new BuildInvalid("They're not on this team.");
  }
  await members(db).doc(memberId(teamId, target)).delete();
  // Leaving an Organization's team takes back the grant the team gave.
  if (team.organizationId) {
    await revokeTeamGrant(
      { organizationId: team.organizationId, teamId, uid: target },
      { db },
    );
  }
  if (all.length === 1) {
    const batch = db.batch();
    batch.delete(teams(db).doc(teamId));
    // An Organization's team ending frees the Organization for the next claim.
    if (team.organizationId) {
      batch.delete(organizationTeams(db).doc(team.organizationId));
    }
    await batch.commit();
  }
}

/** The team that speaks for an Organization, if one does. */
export async function teamForOrganization(
  organizationId: string,
  db: Firestore = adminDb,
): Promise<string | null> {
  const parsed = organizationTeamSchema.safeParse(
    (await organizationTeams(db).doc(organizationId).get()).data(),
  );
  return parsed.success ? parsed.data.teamId : null;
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
  return db.runTransaction(async (tx) => {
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
      agent: team.agent,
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
}
