import { recordProjectSchema } from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { projectRef, RECORD_COLLECTIONS } from "./collectionsStore";
import { authorize, RecordRuleBroken, type ActorGrant } from "./core";

/*
 * Whether anything was recorded on a person's projects since a moment: what an
 * open Projects page asks every 45 seconds, and nearly always "no".
 */

const FAILED_PRECONDITION = 9;
const errorCodeSchema = z.object({ code: z.number() });

/**
 * The projects anything was recorded on after `since`, anyone's, from the
 * recordEvents.recordedAt collection-group index: only their ids leave the
 * database. `whole` is false when there were more than `most` records, or the
 * index isn't there, so a project missing here may still have news.
 */
async function recordedOn(
  db: Firestore,
  since: string,
  most: number,
): Promise<{ readonly ids: ReadonlySet<string>; readonly whole: boolean }> {
  try {
    const snap = await db
      .collectionGroup(RECORD_COLLECTIONS.events)
      .where("recordedAt", ">", since)
      .limit(most)
      .select()
      .get();
    return {
      ids: new Set(snap.docs.flatMap((doc) => doc.ref.parent.parent?.id ?? [])),
      whole: snap.docs.length < most,
    };
  } catch (error) {
    if (errorCodeSchema.safeParse(error).data?.code !== FAILED_PRECONDITION) {
      throw error;
    }
    return { ids: new Set(), whole: false };
  }
}

/** Those of these projects the grant may read; the rest are left out. */
async function readable(
  db: Firestore,
  grant: ActorGrant,
  ids: readonly string[],
): Promise<string[]> {
  if (!ids.length) {
    return [];
  }
  const snaps = await db.getAll(...ids.map((id) => projectRef(db, id)));
  return snaps.flatMap((snap) => {
    if (!snap.exists) {
      return [];
    }
    try {
      authorize(grant, recordProjectSchema.parse(snap.data()), "read");
      return [snap.id];
    } catch (error) {
      if (error instanceof RecordRuleBroken) {
        return [];
      }
      throw error;
    }
  });
}

/**
 * Which of these projects recorded anything after `since`, leaving out any the
 * grant may not read. One query answers "nothing" for all of them; only when
 * the whole site recorded more than about two things per project asked about
 * is each project asked on its own, so a busy minute costs at most about
 * twice that.
 */
export async function projectsWithNews(
  db: Firestore,
  grant: ActorGrant,
  projectIds: readonly string[],
  since: string,
): Promise<string[]> {
  const asked = [...new Set(projectIds)];
  if (!asked.length) {
    return [];
  }
  const recorded = await recordedOn(db, since, asked.length * 2 + 1);
  if (recorded.whole) {
    return readable(
      db,
      grant,
      asked.filter((id) => recorded.ids.has(id)),
    );
  }
  const moved = await Promise.all(
    (await readable(db, grant, asked)).map(async (id) => {
      if (recorded.ids.has(id)) {
        return id;
      }
      const snap = await projectRef(db, id)
        .collection(RECORD_COLLECTIONS.events)
        .where("recordedAt", ">", since)
        .limit(1)
        .select()
        .get();
      return snap.empty ? null : id;
    }),
  );
  return moved.filter((id): id is string => id !== null);
}
