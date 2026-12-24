import { randomUUID } from "node:crypto";

import {
  RECORD_LIMITS,
  recordProjectSchema,
  type RecordProject,
} from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import {
  projectRef,
  RECORD_COLLECTIONS,
  findProject,
} from "./collectionsStore";
import { authorize, RecordRuleBroken, sha256, type ActorGrant } from "./core";
import { writeInternalEvent } from "./eventLogStore";
import { loadProject } from "./store";

// Back burner and fork (docs/product.md, 12/14). A project on the back burner
// is stored as status "paused": its record stays, the nightly read skips it
// (read/refresh.ts), and it leaves the main table. Forking starts a new
// project from one: the owners' notes come along; sources, evidence and
// members never do, so its Stage starts at Idea. Each fork keeps a link to
// where it came from, in its own collection beside the project so a release
// that predates forks still reads every project.

export const forkInputSchema = z
  .object({
    /** The caller's id for this fork. Forking again with it returns the first. */
    clientId: z.string().trim().min(1).max(RECORD_LIMITS.clientId).optional(),
    name: z.string().trim().min(1).max(RECORD_LIMITS.nameLength).optional(),
  })
  .strict();
export type ForkInput = z.infer<typeof forkInputSchema>;

const lineageDocSchema = z.object({
  childId: z.string(),
  parentId: z.string(),
  at: z.string(),
});

export interface LineageLink {
  readonly id: string;
  readonly name: string;
  readonly at: string;
}

export interface ProjectLineage {
  /** Where it was forked from; null when it wasn't, or the reader can't read that one. */
  readonly from: LineageLink | null;
  /** Projects forked from it that the reader can read, newest first. */
  readonly forks: readonly LineageLink[];
}

/**
 * A person starts a new project from one they own. The owners' kept notes
 * are copied; sources, evidence and members are not. A person's act: a key
 * never forks.
 */
export async function forkProject(
  db: Firestore,
  grant: ActorGrant,
  fromId: string,
  input: ForkInput,
  now: Date,
): Promise<RecordProject> {
  if (grant.actor.kind !== "person") {
    throw new RecordRuleBroken(
      "forbidden",
      "Only a person forks a project; record a note saying why it should be forked",
    );
  }
  const id = input.clientId
    ? `p${sha256(`${grant.principalId}\nfork\n${input.clientId}`).slice(0, 31)}`
    : randomUUID().replace(/-/gu, "");
  return db.runTransaction(async (tx) => {
    const parent = await loadProject(db, fromId, tx);
    authorize(grant, parent, "manage");
    if (parent.members[grant.principalId] !== "owner") {
      throw new RecordRuleBroken("forbidden", "Only an owner forks a project");
    }
    const existing = await tx.get(projectRef(db, id));
    if (existing.exists) {
      const project = recordProjectSchema.parse(existing.data());
      authorize(grant, project, "read");
      return project;
    }
    const at = now.toISOString();
    const fork = recordProjectSchema.parse({
      id,
      name: input.name ?? parent.name,
      line: parent.line,
      status: "active",
      visibility: "private",
      members: { [grant.principalId]: "owner" },
      memberIds: [grant.principalId],
      createdAt: at,
      createdBy: grant.actor,
      updatedAt: at,
      revision: 1,
      brief: {
        version: 1,
        lines: parent.brief.lines.filter((line) => line.state === "kept"),
        boundaries: {},
      },
    });
    tx.create(projectRef(db, id), fork);
    tx.create(db.collection(RECORD_COLLECTIONS.lineage).doc(id), {
      childId: id,
      parentId: parent.id,
      at,
    });
    writeInternalEvent(
      tx,
      db,
      id,
      grant.actor,
      now,
      "project",
      `Forked from ${parent.name}`,
      `fork-of:${parent.id}`,
    );
    writeInternalEvent(
      tx,
      db,
      parent.id,
      grant.actor,
      now,
      "project",
      `Forked into ${fork.name}`,
      `fork:${id}`,
    );
    return fork;
  });
}

async function readable(
  db: Firestore,
  grant: ActorGrant,
  id: string,
  at: string,
): Promise<LineageLink | null> {
  const project = await findProject(db, id);
  if (!project) {
    return null;
  }
  try {
    authorize(grant, project, "read");
  } catch {
    return null;
  }
  return { id: project.id, name: project.name, at };
}

/** Where a project came from and what was forked from it, as far as the reader may read. */
export async function readLineage(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
): Promise<ProjectLineage> {
  const project = await loadProject(db, projectId);
  authorize(grant, project, "read");
  const lineage = db.collection(RECORD_COLLECTIONS.lineage);
  const [mine, children] = await Promise.all([
    lineage.doc(projectId).get(),
    lineage.where("parentId", "==", projectId).limit(100).get(),
  ]);
  const up = mine.exists ? lineageDocSchema.safeParse(mine.data()).data : null;
  const [from, forks] = await Promise.all([
    up ? readable(db, grant, up.parentId, up.at) : Promise.resolve(null),
    Promise.all(
      children.docs.map((doc) => {
        const link = lineageDocSchema.safeParse(doc.data()).data;
        return link
          ? readable(db, grant, link.childId, link.at)
          : Promise.resolve(null);
      }),
    ),
  ]);
  return {
    from,
    forks: forks
      .filter((link): link is LineageLink => link !== null)
      .sort((a, b) => b.at.localeCompare(a.at)),
  };
}
