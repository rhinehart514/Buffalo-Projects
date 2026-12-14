import "server-only";

import { TEAM_LIMITS, type RecordProject } from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { RECORD_COLLECTIONS } from "./collectionsStore";
import { RecordRuleBroken, type ActorGrant } from "./core";
import { readReadingsAfterCheck, type ProjectReadings } from "./readings";
import { loadProject } from "./store";

// Which Team a Project is in (docs/product.md, 12/14). One document per
// project, keyed by its id, so a project is in one team at most. Only a person
// who owns the project puts it in a team or takes it out; a team's owner can
// also hand it back. A project stays in a team only while one of its owners
// is on it. Deleting the project deletes the link (store.ts); deleting the
// team returns every project to its owners and touches nothing else of them.

const linkSchema = z.object({
  projectId: z.string().min(1),
  teamId: z.string().min(1),
  linkedAt: z.string(),
});
export type TeamLink = z.infer<typeof linkSchema>;

function links(db: Firestore) {
  return db.collection(RECORD_COLLECTIONS.teamLinks);
}

function ownersOf(project: RecordProject): string[] {
  return Object.entries(project.members).flatMap(([uid, role]) =>
    role === "owner" ? [uid] : [],
  );
}

/**
 * The project, or null only when it is really gone. Any other failure (a
 * timeout, a busy database) is thrown, so a passing error never takes a
 * project out of its team or the values written about it.
 */
async function projectOrGone(
  db: Firestore,
  projectId: string,
): Promise<RecordProject | null> {
  try {
    return await loadProject(db, projectId);
  } catch (error) {
    if (error instanceof RecordRuleBroken && error.code === "not-found") {
      return null;
    }
    throw error;
  }
}

function personOwning(grant: ActorGrant, project: RecordProject) {
  return (
    grant.scopes === "person" &&
    grant.actor.kind === "person" &&
    project.members[grant.principalId] === "owner"
  );
}

/**
 * An owner of the project, who is on the team, puts it in. The team module
 * checks the team side (`onTeam`) before calling; this checks the project.
 */
export async function linkProjectToTeam(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  teamId: string,
  now: Date,
): Promise<TeamLink> {
  const ref = links(db).doc(projectId);
  // The cap is a soft one: two moves at once may both land under it.
  const held = (await teamLinks(db, teamId)).length;
  return db.runTransaction(async (tx) => {
    const project = await loadProject(db, projectId, tx).catch(() => null);
    if (!project || !project.members[grant.principalId]) {
      throw new RecordRuleBroken("not-found", "Project is unavailable");
    }
    if (!personOwning(grant, project)) {
      throw new RecordRuleBroken(
        "forbidden",
        "Only an owner of the project puts it in a team",
      );
    }
    const current = linkSchema.safeParse((await tx.get(ref)).data()).data;
    if (current?.teamId === teamId) {
      return current;
    }
    if (current) {
      throw new RecordRuleBroken(
        "conflict",
        "This project is in another team; take it out of that one first",
      );
    }
    if (held >= TEAM_LIMITS.projects) {
      throw new RecordRuleBroken(
        "invalid",
        `A team holds up to ${TEAM_LIMITS.projects} projects`,
      );
    }
    const link = { projectId, teamId, linkedAt: now.toISOString() };
    tx.set(ref, link);
    return link;
  });
}

/**
 * Takes a project out of a team: an owner of the project, or (`teamOwner`) an
 * owner of the team handing it back. Returns whether it was in the team.
 */
export async function unlinkProjectFromTeam(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  teamId: string,
  { teamOwner }: { teamOwner: boolean },
): Promise<boolean> {
  const ref = links(db).doc(projectId);
  return db.runTransaction(async (tx) => {
    const current = linkSchema.safeParse((await tx.get(ref)).data()).data;
    if (current?.teamId !== teamId) {
      return false;
    }
    if (!teamOwner) {
      const project = await loadProject(db, projectId, tx).catch(() => null);
      if (!project || !personOwning(grant, project)) {
        throw new RecordRuleBroken(
          "forbidden",
          "Only an owner of the project or of the team takes it out",
        );
      }
    }
    tx.delete(ref);
    return true;
  });
}

/** The projects in a team, oldest first. */
export async function teamLinks(
  db: Firestore,
  teamId: string,
): Promise<TeamLink[]> {
  const snap = await links(db).where("teamId", "==", teamId).get();
  return snap.docs
    .flatMap((doc) => linkSchema.safeParse(doc.data()).data ?? [])
    .sort((a, b) => a.linkedAt.localeCompare(b.linkedAt));
}

/** A deleted team returns every project to its owners. */
export async function unlinkTeam(db: Firestore, teamId: string): Promise<void> {
  const snap = await links(db).where("teamId", "==", teamId).get();
  for (let i = 0; i < snap.docs.length; i += 400) {
    const batch = db.batch();
    for (const doc of snap.docs.slice(i, i + 400)) {
      batch.delete(doc.ref);
    }
    await batch.commit();
  }
}

export interface TeamProjectReading {
  readonly project: Pick<RecordProject, "id" | "name" | "line" | "status">;
  readonly readings: ProjectReadings;
}

/**
 * Each project in the team with its readings, for someone the team module has
 * already let read the team. A project none of whose owners is on the team any
 * more goes back to its owners here, and is left out; so is one that is gone.
 * Returns the ids it let go, so the team can drop what it wrote about them.
 */
export async function readTeamProjects(
  db: Firestore,
  teamId: string,
  memberIds: ReadonlySet<string>,
  now: Date,
): Promise<{ rows: TeamProjectReading[]; released: string[] }> {
  const all = await teamLinks(db, teamId);
  const released: string[] = [];
  const rows: TeamProjectReading[] = [];
  const queue = [...all];
  const worker = async () => {
    for (let link = queue.shift(); link; link = queue.shift()) {
      const project = await projectOrGone(db, link.projectId);
      if (!project || !ownersOf(project).some((uid) => memberIds.has(uid))) {
        await links(db).doc(link.projectId).delete();
        released.push(link.projectId);
        continue;
      }
      rows.push({
        project: {
          id: project.id,
          name: project.name,
          line: project.line,
          status: project.status,
        },
        readings: await readReadingsAfterCheck(db, project, now),
      });
    }
  };
  await Promise.all(Array.from({ length: Math.min(6, all.length) }, worker));
  const order = new Map(all.map((link, i) => [link.projectId, i]));
  rows.sort(
    (a, b) => (order.get(a.project.id) ?? 0) - (order.get(b.project.id) ?? 0),
  );
  return { rows, released };
}

/**
 * When someone leaves a team: every project whose owners are no longer on it
 * goes back to them. Returns the ids let go.
 */
export async function releaseOwnerlessProjects(
  db: Firestore,
  teamId: string,
  memberIds: ReadonlySet<string>,
): Promise<string[]> {
  const released: string[] = [];
  for (const link of await teamLinks(db, teamId)) {
    const project = await projectOrGone(db, link.projectId);
    if (!project || !ownersOf(project).some((uid) => memberIds.has(uid))) {
      await links(db).doc(link.projectId).delete();
      released.push(link.projectId);
    }
  }
  return released;
}

/** Whether a project is in this team right now. */
export async function projectInTeam(
  db: Firestore,
  projectId: string,
  teamId: string,
): Promise<boolean> {
  const link = linkSchema.safeParse(
    (await links(db).doc(projectId).get()).data(),
  ).data;
  return link?.teamId === teamId;
}
