import "server-only";

import {
  recordProjectSchema,
  type MemberRole,
  type RecordProject,
} from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { RECORD_COLLECTIONS } from "./collectionsStore";
import {
  authorize,
  changeMembers,
  memberIdsOf,
  RecordRuleBroken,
  type ActorGrant,
} from "./core";
import { writeInternalEvent } from "./eventLogStore";
import { readPeople } from "./people";
import { projectForShareLink } from "./shareLinks";
import { signalJoin } from "./signalStore";
import { readStarters } from "./starterStore";
import { loadProject, projectRef } from "./store";

/*
 * Joining a project takes two yeses. Someone an owner sent the project's link
 * to says they work on it; any owner says yes and they're on it, as an owner.
 * Nobody is added without asking, and nobody asks without the link. Anyone may
 * leave; only whoever started it takes someone else off (`starterOf`).
 */

const askSchema = z.object({
  projectId: z.string().min(1),
  uid: z.string().min(1),
  askedAt: z.string(),
});

export interface JoinAsk {
  readonly uid: string;
  readonly name: string;
  readonly photo: string | null;
  readonly askedAt: string;
}

export interface ProjectPerson {
  readonly uid: string;
  readonly name: string;
  readonly photo: string | null;
  readonly you: boolean;
  /** Everyone who can read it is listed, whoever put them on it. */
  readonly role: MemberRole;
  /** Started it, or took that over: the one who takes others off it and deletes it. */
  readonly starter: boolean;
}

/** Where someone who opened a project's link stands with it. */
export type JoinState = "on" | "asked" | "can-ask";

function askRef(db: Firestore, projectId: string, uid: string) {
  return db.collection(RECORD_COLLECTIONS.joins).doc(`${projectId}_${uid}`);
}

function ownerGrant(grant: ActorGrant, project: RecordProject) {
  if (
    grant.scopes !== "person" ||
    project.members[grant.principalId] !== "owner"
  ) {
    throw new RecordRuleBroken(
      "forbidden",
      "Only someone on the project answers who joins it",
    );
  }
}

/** Reading who asked: an owner, or an owner's agent with read access. */
function ownerReads(grant: ActorGrant, project: RecordProject) {
  authorize(grant, project, "read");
  if (project.members[grant.principalId] !== "owner") {
    throw new RecordRuleBroken(
      "forbidden",
      "Only someone on the project sees who asked to join it",
    );
  }
}

async function linkedProject(db: Firestore, token: string) {
  const link = await projectForShareLink(db, token);
  if (!link) {
    throw new RecordRuleBroken("not-found", "That link was turned off");
  }
  return link.projectId;
}

/** How the person holding this link stands with the project behind it. */
export async function joinStateByLink(
  db: Firestore,
  uid: string,
  token: string,
): Promise<JoinState> {
  const projectId = await linkedProject(db, token);
  const [project, ask] = await Promise.all([
    loadProject(db, projectId),
    askRef(db, projectId, uid).get(),
  ]);
  if (project.members[uid]) {
    return "on";
  }
  return ask.exists ? "asked" : "can-ask";
}

/** "I work on this": the owners are asked, once. */
export async function askToJoin(
  db: Firestore,
  uid: string,
  token: string,
  now: Date,
): Promise<JoinState> {
  const projectId = await linkedProject(db, token);
  const [person] = Object.values(await readPeople([uid]));
  return db.runTransaction(async (tx) => {
    const project = await loadProject(db, projectId, tx);
    if (project.members[uid]) {
      return "on";
    }
    const ref = askRef(db, projectId, uid);
    if ((await tx.get(ref)).exists) {
      return "asked";
    }
    const askedAt = now.toISOString();
    tx.set(ref, { projectId, uid, askedAt });
    signalJoin(tx, db, project, {
      kind: "join-asked",
      // Each ask is its own news: asking again after a no is told again.
      key: `${uid}:${askedAt}`,
      title: `${person?.name ?? "Someone"} works on ${project.name} and asked to join`,
      by: { kind: "person", id: uid },
      now,
    });
    return "asked";
  });
}

/** Who is waiting on a yes: owners and their agents read it; only a person answers. */
export async function readJoinAsks(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
): Promise<{ people: ProjectPerson[]; asks: JoinAsk[] }> {
  const project = await loadProject(db, projectId);
  ownerReads(grant, project);
  const snap = await db
    .collection(RECORD_COLLECTIONS.joins)
    .where("projectId", "==", projectId)
    .limit(50)
    .get();
  const asks = snap.docs.flatMap((doc) => {
    const ask = askSchema.safeParse(doc.data()).data;
    return ask && !project.members[ask.uid] ? [ask] : [];
  });
  const members = project.memberIds.flatMap((uid) => {
    const role = project.members[uid];
    return role ? [{ uid, role }] : [];
  });
  const [names, starters] = await Promise.all([
    readPeople([...members.map(({ uid }) => uid), ...asks.map((a) => a.uid)]),
    readStarters(db, [project]),
  ]);
  const person = (uid: string) => ({
    uid,
    name: names[uid]?.name ?? "Someone",
    photo: names[uid]?.photo ?? null,
  });
  return {
    people: members.map(({ uid, role }) => ({
      ...person(uid),
      role,
      you: uid === grant.principalId,
      starter: uid === starters.get(project.id),
    })),
    asks: asks
      .sort((a, b) => a.askedAt.localeCompare(b.askedAt))
      .map((ask) => ({ ...person(ask.uid), askedAt: ask.askedAt })),
  };
}

/** An owner's answer. Yes puts them on the project as an owner. */
export async function answerJoin(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  uid: string,
  yes: boolean,
  now: Date,
): Promise<"joined" | "declined" | "gone"> {
  const [person] = Object.values(await readPeople([uid]));
  return db.runTransaction(async (tx) => {
    const project = await loadProject(db, projectId, tx);
    ownerGrant(grant, project);
    const ref = askRef(db, projectId, uid);
    const ask = await tx.get(ref);
    if (!ask.exists) {
      return "gone";
    }
    tx.delete(ref);
    if (!yes || project.members[uid]) {
      return project.members[uid] ? "joined" : "declined";
    }
    const members = changeMembers(project, { add: { [uid]: "owner" } });
    const next = recordProjectSchema.parse({
      ...project,
      members,
      memberIds: memberIdsOf(project, members),
      updatedAt: now.toISOString(),
      revision: project.revision + 1,
    });
    tx.set(projectRef(db, projectId), next);
    const name = person?.name ?? "Someone";
    writeInternalEvent(
      tx,
      db,
      projectId,
      grant.actor,
      now,
      "project",
      `${name} joined`,
      `join:${uid}:${next.revision}`,
    );
    signalJoin(tx, db, next, {
      kind: "joined",
      key: `${uid}:${next.revision}`,
      title: `${name} is on ${project.name}`,
      by: grant.actor,
      now,
    });
    return "joined";
  });
}
