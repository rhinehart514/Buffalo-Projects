import "server-only";

import { randomBytes } from "node:crypto";

import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import {
  teamMemberSchema,
  teamSchema,
  type Team,
  type TeamMember,
} from "./contracts";

import { adminDb } from "@/services/firebaseAdmin";

// teams/{teamId}                 the team's name
// teamMembers/{teamId}_{uid}     one document per member (account deletion: uid)
// organizationTeams/{orgId}      the one team that speaks for an Organization

const teams = (db: Firestore) => db.collection("teams");
const members = (db: Firestore) => db.collection("teamMembers");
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
