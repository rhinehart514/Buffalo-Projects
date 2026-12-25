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
 * Whether anything at all was recorded on the site after `since`, from the
 * recordEvents.recordedAt collection-group index. The database answers 0 or 1,
 * never which project or whose. True when it can't say, so nothing is missed.
 */
async function anythingRecorded(
  db: Firestore,
  since: string,
): Promise<boolean> {
  try {
    const found = await db
      .collectionGroup(RECORD_COLLECTIONS.events)
      .where("recordedAt", ">", since)
      .limit(1)
      .count()
      .get();
    return found.data().count > 0;
  } catch (error) {
    if (errorCodeSchema.safeParse(error).data?.code !== FAILED_PRECONDITION) {
      throw error;
    }
    return true;
  }
}

/** Those of these projects the grant may read; the rest are left out. */
async function readable(
  db: Firestore,
  grant: ActorGrant,
  ids: readonly string[],
): Promise<string[]> {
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
 * grant may not read. When the whole site was quiet that is none of them, for
 * one read. Otherwise each project is authorized before its own events are
 * asked for, so a project the grant can't read is never looked into and costs
 * the same whether or not it moved.
 */
export async function projectsWithNews(
  db: Firestore,
  grant: ActorGrant,
  projectIds: readonly string[],
  since: string,
): Promise<string[]> {
  if (!projectIds.length || !(await anythingRecorded(db, since))) {
    return [];
  }
  const ids = await readable(db, grant, [...new Set(projectIds)]);
  const moved = await Promise.all(
    ids.map(async (id) => {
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
