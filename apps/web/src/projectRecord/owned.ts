import {
  recordProjectSchema,
  recordSourceSchema,
  type RecordProject,
} from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";

import { projectRef, RECORD_COLLECTIONS } from "./collectionsStore";

/**
 * The projects one person owns, read from the record. Every surface that asks
 * "which of your projects?" (bringing one to an event, asking about a role,
 * a saved intention, reading postings against your work) reads this list, so
 * there is one answer. Private to that person: callers never show it to
 * anyone else.
 */
export interface OwnedProject {
  readonly id: string;
  readonly name: string;
  readonly line: string;
  readonly status: RecordProject["status"];
  /** The project's own site, when one is attached. */
  readonly siteUrl: string | null;
  /** Its repository, when one is attached. */
  readonly repoUrl: string | null;
}

const OWNED_LIMIT = 200;

async function firstUrl(
  db: Firestore,
  projectId: string,
): Promise<{ siteUrl: string | null; repoUrl: string | null }> {
  const snap = await projectRef(db, projectId)
    .collection(RECORD_COLLECTIONS.sources)
    .get();
  const sources = snap.docs.flatMap((d) => {
    const source = recordSourceSchema.safeParse(d.data()).data;
    return source?.url ? [source] : [];
  });
  return {
    siteUrl: sources.find((s) => s.kind === "site")?.url ?? null,
    repoUrl: sources.find((s) => s.kind === "repo")?.url ?? null,
  };
}

/** Every project this person owns, active ones first, then by name. */
export async function readOwnedProjects(
  db: Firestore,
  uid: string,
): Promise<OwnedProject[]> {
  const snap = await db
    .collection(RECORD_COLLECTIONS.projects)
    .where("memberIds", "array-contains", uid)
    .limit(OWNED_LIMIT)
    .get();
  const owned = snap.docs.flatMap((d) => {
    const project = recordProjectSchema.safeParse(d.data()).data;
    return project && project.members[uid] === "owner" ? [project] : [];
  });
  const rows = await Promise.all(
    owned.map(async (project) => ({
      id: project.id,
      name: project.name,
      line: project.line,
      status: project.status,
      ...(await firstUrl(db, project.id)),
    })),
  );
  const weight = (row: OwnedProject) =>
    row.status === "active" ? 0 : row.status === "paused" ? 1 : 2;
  return rows.sort(
    (a, b) => weight(a) - weight(b) || a.name.localeCompare(b.name),
  );
}

/** Whether this person owns the project with this id. */
export async function ownsProject(
  db: Firestore,
  uid: string,
  projectId: string,
): Promise<boolean> {
  if (!/^[A-Za-z0-9_-]{1,128}$/u.test(projectId)) {
    return false;
  }
  const snap = await projectRef(db, projectId).get();
  const project = snap.exists
    ? recordProjectSchema.safeParse(snap.data()).data
    : undefined;
  return project?.members[uid] === "owner";
}
