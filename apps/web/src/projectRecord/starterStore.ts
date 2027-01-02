import type { RecordProject } from "@buffalo/schema";
import type { Firestore, Transaction } from "firebase-admin/firestore";
import { z } from "zod";

import { RECORD_COLLECTIONS } from "./collectionsStore";
import { starterOf } from "./core";

/*
 * Who a project's removals and deletion are up to: whoever started it, until
 * they leave; then the owner who has been on it longest. A document is kept
 * only once that has passed on, so someone who left and came back doesn't take
 * it over again. It sits beside the project so an older release, which refuses
 * a field it doesn't know, still reads every project.
 */

const passedSchema = z.object({ projectId: z.string(), uid: z.string() });

type People = Pick<RecordProject, "id" | "members" | "memberIds" | "createdBy">;

const passedRef = (db: Firestore, projectId: string) =>
  db.collection(RECORD_COLLECTIONS.starters).doc(projectId);

/** Who each of these projects' removals and deletion are up to, by project id. */
export async function readStarters(
  db: Firestore,
  projects: readonly People[],
): Promise<Map<string, string | null>> {
  if (projects.length === 0) {
    return new Map();
  }
  const snaps = await db.getAll(
    ...projects.map((project) => passedRef(db, project.id)),
  );
  return new Map(
    projects.map((project, index) => [
      project.id,
      starterOf(
        project,
        passedSchema.safeParse(snaps[index]?.data()).data?.uid ?? null,
      ),
    ]),
  );
}

/**
 * The same for one project inside a write, and what to write when a change of
 * its people takes that person off: the next one is named in the same commit.
 */
export async function starterIn(
  tx: Transaction,
  db: Firestore,
  project: People,
): Promise<{
  readonly uid: string | null;
  readonly passOn: (after: People) => void;
}> {
  const ref = passedRef(db, project.id);
  const passed =
    passedSchema.safeParse((await tx.get(ref)).data()).data?.uid ?? null;
  const uid = starterOf(project, passed);
  return {
    uid,
    passOn: (after) => {
      const next = starterOf(after, passed);
      if (next === null) {
        tx.delete(ref);
      } else if (next !== uid || (passed && !after.members[passed])) {
        tx.set(ref, { projectId: project.id, uid: next });
      }
    },
  };
}
