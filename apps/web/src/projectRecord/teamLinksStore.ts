import "server-only";

import {
  recordProjectSchema,
  TEAM_LIMITS,
  type RecordProject,
} from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { RECORD_COLLECTIONS, findProject } from "./collectionsStore";
import { RecordRuleBroken, type ActorGrant } from "./core";
import { prepareMembers } from "./membersStore";
import { deleteProjectTree } from "./projectTreeStore";
import { readReadingsAfterCheck, type ProjectReadings } from "./readings";
import { endKeys, type HeldKey } from "./sourceSecretStore";

// Which Team a Project is in (docs/product.md). One document per
// project, keyed by its id, so a project is in one team at most. Only a person
// who owns the project puts it in a team or takes it out; a team's owner can
// also hand it back. A project stays in a team only while one of its owners
// is on it. Deleting the project deletes the link (store.ts); deleting the
// team returns every project to its owners and touches nothing else of them.
//
// Being on the team is working on its projects: while a project is in
// a team, everyone on the team who isn't already on the project is on it as a
// contributor, and `granted` names them, so leaving the team, taking the
// project out or deleting the team takes away exactly those and nobody the
// project's owners added themselves. `syncTeamAccess` is the one writer.

const linkSchema = z.object({
  projectId: z.string().min(1),
  teamId: z.string().min(1),
  linkedAt: z.string(),
  /** Who is on the project because they are on the team. */
  granted: z.array(z.string().min(1)).default([]),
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
    const project = await findProject(db, projectId, tx);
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
    const link = {
      projectId,
      teamId,
      linkedAt: now.toISOString(),
      granted: [],
    };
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
  return db
    .runTransaction(async (tx) => {
      const current = linkSchema.safeParse((await tx.get(ref)).data()).data;
      if (current?.teamId !== teamId) {
        return false;
      }
      if (!teamOwner) {
        const project = await findProject(db, projectId, tx);
        if (!project || !personOwning(grant, project)) {
          throw new RecordRuleBroken(
            "forbidden",
            "Only an owner of the project or of the team takes it out",
          );
        }
      }
      return true;
    })
    .then(async (wasIn) => {
      if (wasIn) {
        await releaseLink(db, projectId, new Date());
      }
      return wasIn;
    });
}

/**
 * A project leaves its team: the teammates the team put on it come off first,
 * then the link goes, so nobody keeps the project after the team lets it go.
 * One whose owner has gone (a deleted account) and that only the team was on
 * has nobody left, so it is deleted.
 */
export async function releaseLink(
  db: Firestore,
  projectId: string,
  now: Date,
): Promise<void> {
  const link = linkSchema.safeParse(
    (await links(db).doc(projectId).get()).data(),
  ).data;
  const project = link ? await findProject(db, projectId) : null;
  if (
    link &&
    project &&
    Object.entries(project.members).every(
      ([uid, role]) => role === "contributor" && link.granted.includes(uid),
    )
  ) {
    await deleteProjectTree(db, projectId);
  } else {
    await syncTeamAccess(db, projectId, null, now);
  }
  await links(db).doc(projectId).delete();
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
  const now = new Date();
  for (const link of await teamLinks(db, teamId)) {
    await releaseLink(db, link.projectId, now);
  }
}

export interface TeamProjectReading {
  readonly project: Pick<RecordProject, "id" | "name" | "line" | "status">;
  readonly readings: ProjectReadings;
}

/**
 * Settles one project's place as the team is read. One that is gone, or none
 * of whose owners is on the team any more, goes back to its owners: false.
 */
async function staysInTeam(
  db: Firestore,
  link: TeamLink,
  project: RecordProject | null,
  memberIds: ReadonlySet<string>,
  now: Date,
): Promise<boolean> {
  if (!project || !ownersOf(project).some((uid) => memberIds.has(uid))) {
    await releaseLink(db, link.projectId, now);
    return false;
  }
  // A team that held projects before 12/15, or a move that stopped
  // halfway: anyone on the team not yet on the project is put on it. A full
  // project whose team places are all in order has nothing to bring in line.
  const { members } = project;
  const inOrder =
    Object.keys(members).length >= RECORD_PEOPLE &&
    link.granted.every(
      (uid) => memberIds.has(uid) && members[uid] === "contributor",
    );
  if (!inOrder && [...memberIds].some((uid) => !members[uid])) {
    await syncTeamAccess(db, link.projectId, memberIds, now);
  }
  return true;
}

/** Runs `work` on every link, six at a time. */
async function sixAtATime(
  links: readonly TeamLink[],
  work: (link: TeamLink) => Promise<void>,
): Promise<void> {
  const queue = [...links];
  const worker = async () => {
    for (let link = queue.shift(); link; link = queue.shift()) {
      await work(link);
    }
  };
  await Promise.all(Array.from({ length: Math.min(6, queue.length) }, worker));
}

/**
 * Which projects are in the team, oldest first, without their readings: the
 * same ids readTeamProjects gives, settled the same way, from one read of the
 * links and one of the projects.
 */
export async function readTeamProjectIds(
  db: Firestore,
  teamId: string,
  memberIds: ReadonlySet<string>,
  now: Date,
): Promise<string[]> {
  const all = await teamLinks(db, teamId);
  if (!all.length) {
    return [];
  }
  const snaps = await db.getAll(
    ...all.map((link) =>
      db.collection(RECORD_COLLECTIONS.projects).doc(link.projectId),
    ),
  );
  const projects = new Map(
    snaps
      .filter((snap) => snap.exists)
      .map((snap) => [snap.id, recordProjectSchema.parse(snap.data())]),
  );
  const stays = new Set<string>();
  await sixAtATime(all, async (link) => {
    const project = projects.get(link.projectId) ?? null;
    if (await staysInTeam(db, link, project, memberIds, now)) {
      stays.add(link.projectId);
    }
  });
  return all.map((link) => link.projectId).filter((id) => stays.has(id));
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
  await sixAtATime(all, async (link) => {
    const project = await findProject(db, link.projectId);
    const stays = await staysInTeam(db, link, project, memberIds, now);
    if (!project || !stays) {
      released.push(link.projectId);
      return;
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
  });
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
    const project = await findProject(db, link.projectId);
    if (!project || !ownersOf(project).some((uid) => memberIds.has(uid))) {
      await releaseLink(db, link.projectId, new Date());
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

/**
 * Brings who is on a project because of its team in line with the team:
 * `teamMembers` are the uids on the team now (null when the project is in no
 * team, or is leaving one). Someone already on the project is left as they
 * are; a project full at its 20 people takes no more. Idempotent: call it
 * after anything changes who is on a team or which team a project is in.
 * Returns who was added and who was taken off.
 */
export async function syncTeamAccess(
  db: Firestore,
  projectId: string,
  teamMembers: ReadonlySet<string> | null,
  now: Date,
): Promise<{ added: string[]; removed: string[] }> {
  const ref = links(db).doc(projectId);
  let ended: readonly HeldKey[] = [];
  const changed = await db.runTransaction(async (tx) => {
    ended = [];
    const link = linkSchema.safeParse((await tx.get(ref)).data()).data;
    // Only a project that is really gone has no one to take off; any other
    // failure is thrown, so a link never goes while teammates keep the project.
    const project = link ? await findProject(db, projectId, tx) : null;
    if (!project || !link) {
      return { added: [], removed: [] };
    }
    const want = teamMembers ?? new Set<string>();
    const members = { ...project.members };
    const removed = link.granted.filter(
      (uid) => !want.has(uid) && members[uid] === "contributor",
    );
    for (const uid of removed) {
      delete members[uid];
    }
    const added: string[] = [];
    for (const uid of want) {
      if (!members[uid] && Object.keys(members).length < RECORD_PEOPLE) {
        members[uid] = "contributor";
        added.push(uid);
      }
    }
    // Someone the owners have since put on the project themselves, at another
    // role, is theirs now: the team no longer holds their place.
    const granted = [
      ...link.granted.filter(
        (uid) => want.has(uid) && members[uid] === "contributor",
      ),
      ...added,
    ];
    if (!added.length && !removed.length) {
      if (granted.length !== link.granted.length) {
        tx.set(ref, { ...link, granted });
      }
      return { added, removed };
    }
    const { write, held } = await prepareMembers(
      tx,
      db,
      project,
      members,
      removed,
    );
    ended = held;
    tx.set(ref, { ...link, granted: teamMembers ? granted : [] });
    write(
      { kind: "system", job: "team" },
      now,
      added.length
        ? "Teammates joined this project through its team"
        : "Teammates left this project with its team",
    );
    return { added, removed };
  });
  await endKeys(ended);
  return changed;
}

/** syncTeamAccess for every project in a team. */
export async function syncTeamProjects(
  db: Firestore,
  teamId: string,
  teamMembers: ReadonlySet<string>,
  now: Date,
): Promise<void> {
  for (const link of await teamLinks(db, teamId)) {
    await syncTeamAccess(db, link.projectId, teamMembers, now);
  }
}

/** A project's people cap (RECORD_LIMITS.owners, the most memberIds holds). */
const RECORD_PEOPLE = 20;

/** Which team each of these projects is in, by project id; absent when none. */
export async function teamOfProjects(
  db: Firestore,
  projectIds: readonly string[],
): Promise<Map<string, string>> {
  const found = new Map<string, string>();
  if (!projectIds.length) {
    return found;
  }
  const snaps = await db.getAll(
    ...projectIds.map((projectId) => links(db).doc(projectId)),
  );
  for (const snap of snaps) {
    const link = linkSchema.safeParse(snap.data()).data;
    if (link) {
      found.set(link.projectId, link.teamId);
    }
  }
  return found;
}
