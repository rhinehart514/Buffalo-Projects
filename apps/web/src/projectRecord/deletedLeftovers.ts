import type {
  DocumentReference,
  DocumentSnapshot,
  Firestore,
} from "firebase-admin/firestore";

import { projectRef, RECORD_COLLECTIONS } from "./collectionsStore";
import { scopeKey } from "./handoffRules";

/*
 * What deleting a project left behind before its deletion took everything
 * with it: finished handoffs, handoff rules, routes and their records, a
 * team's table values and asks, and the addresses it held. A record counts
 * only when the project it names is gone.
 */

const PROJECT_SCOPE = scopeKey({ kind: "project", id: "" });

/** "p_abc" is a project's scope; a team's names no project. */
const projectOfScope = (key: string) =>
  key.startsWith(PROJECT_SCOPE) ? key.slice(PROJECT_SCOPE.length) : "";

/** Where each kind of leftover names its project. */
const NAMED_BY: readonly {
  readonly collection: string;
  readonly projectOf: (doc: DocumentSnapshot) => string;
}[] = [
  ...[
    RECORD_COLLECTIONS.sourceKeys,
    RECORD_COLLECTIONS.delivered,
    RECORD_COLLECTIONS.handoffRuleAsks,
    "teamValues",
    "teamAsks",
  ].map((collection) => ({
    collection,
    projectOf: (doc: DocumentSnapshot) => String(doc.get("projectId") ?? ""),
  })),
  {
    collection: RECORD_COLLECTIONS.handoffRoutes,
    projectOf: (doc) => projectOfScope(String(doc.get("scopeKey"))),
  },
  {
    collection: RECORD_COLLECTIONS.handoffRules,
    projectOf: (doc) => projectOfScope(doc.id),
  },
  {
    collection: RECORD_COLLECTIONS.handoffRuleRuns,
    projectOf: (doc) => doc.id,
  },
];

const AT_ONCE = 300;

export interface Leftover {
  readonly collection: string;
  readonly projectId: string;
  readonly ref: DocumentReference;
}

/** Everything that names a project that is gone. Reads only. */
export async function findLeftovers(db: Firestore): Promise<Leftover[]> {
  const named = (
    await Promise.all(
      NAMED_BY.map(async ({ collection, projectOf }) =>
        (await db.collection(collection).get()).docs.flatMap((doc) => {
          const projectId = projectOf(doc);
          return projectId ? [{ collection, projectId, ref: doc.ref }] : [];
        }),
      ),
    )
  ).flat();
  const ids = [...new Set(named.map((one) => one.projectId))];
  const gone = new Set<string>();
  for (let from = 0; from < ids.length; from += AT_ONCE) {
    const some = ids.slice(from, from + AT_ONCE);
    const snaps = await db.getAll(...some.map((id) => projectRef(db, id)));
    some.forEach((id, index) => {
      if (!snaps[index]?.exists) {
        gone.add(id);
      }
    });
  }
  return named.filter((one) => gone.has(one.projectId));
}

/** Delete one, unless its project turns out to be there after all. */
export async function removeLeftover(
  db: Firestore,
  { collection, ref, projectId }: Leftover,
): Promise<boolean> {
  return db.runTransaction(async (tx) => {
    const [project, held] = await Promise.all([
      tx.get(projectRef(db, projectId)),
      tx.get(ref),
    ]);
    // An address left behind may have been taken by another project since.
    const now = NAMED_BY.find((one) => one.collection === collection);
    if (project.exists || !held.exists || now?.projectOf(held) !== projectId) {
      return false;
    }
    tx.delete(ref);
    return true;
  });
}
