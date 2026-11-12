import "server-only";

import { randomBytes } from "node:crypto";

import type { Firestore } from "firebase-admin/firestore";

import {
  TEAM_INVITE_DAYS,
  TEAM_LIMIT,
  ownerOf,
  teamInviteSchema,
  teamMemberSchema,
  teamSchema,
  type AgentRules,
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
import { adminDb } from "@/services/firebaseAdmin";

// teams/{teamId}                 name and the agent's rules
// teamMembers/{teamId}_{uid}     one document per member (account deletion: uid)
// teamInvites/{token}            a link a member copies and sends themselves

export class TeamNotFound extends BuildInvalid {
  constructor() {
    super("That team doesn't exist.");
  }
}

const teams = (db: Firestore) => db.collection("teams");
const members = (db: Firestore) => db.collection("teamMembers");
const invites = (db: Firestore) => db.collection("teamInvites");
const memberId = (teamId: string, uid: string) => `${teamId}_${uid}`;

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
    await members(db)
      .doc(memberId(invite.teamId, uid))
      .set({
        teamId: invite.teamId,
        uid,
        role: "member",
        joinedAt: now.toISOString(),
      });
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
  const { you, members: all } = await requireMember(teamId, actor, db);
  if (actor !== target && you.role !== "owner") {
    throw new BuildForbidden("Only the team's owner can remove someone.");
  }
  if (!all.some((member) => member.uid === target)) {
    throw new BuildInvalid("They're not on this team.");
  }
  await members(db).doc(memberId(teamId, target)).delete();
  if (all.length === 1) {
    await teams(db).doc(teamId).delete();
  }
}
