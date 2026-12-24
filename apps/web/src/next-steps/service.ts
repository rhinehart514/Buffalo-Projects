import type { z } from "zod";

import { changedSinceSaved } from "./changedSinceSaved";
import {
  savedOpportunitySchema,
  type nextStepMutationSchema,
  type SavedOpportunity,
} from "./contracts";
import { savedPathOf } from "./savedId";
import { savedSources, type SavedSource } from "./savedNow";
import { SAVED_OPPORTUNITIES } from "./savedOwners";

import type { JobsSnapshot } from "@/jobs/organizationRecord";
import { jobStanding } from "@/listings/jobStanding";
import { type ListingReads, readKept } from "@/listings/kept";
import { adminDb } from "@/services/firebaseAdmin";

function outcome<T>(body: T, status = 200) {
  return { body, status };
}

/**
 * What a save is stored with beside its facts. The release before this one
 * reads no save without both, so a rollback would show Saved empty.
 */
const READ_BY_LAST_RELEASE = { projectId: null, note: "" };

/** The public facts a save keeps, so it still lists once its source is gone. */
function savedOpportunityRecord(
  { now, location, summary, watched }: SavedSource,
  savedAt: string,
): SavedOpportunity {
  const { path, ...facts } = now;
  const record: SavedOpportunity = {
    ...facts,
    href: path,
    location,
    summary,
    savedAt,
  };
  // Firestore stores no undefined, so a record with nothing to compare omits the field.
  return watched ? { ...record, watched } : record;
}

const roleClosed = (id: string, at: Date, jobs: JobsSnapshot) =>
  jobStanding({ slug: null, ids: [id] }, at, at, jobs).state === "closed";

/**
 * Everything this person saved, newest first, each against its source now.
 * One that isn't listed now is still here from what the save kept, with what
 * can be said of it, unless its employer has since asked to be left out.
 */
export async function loadNextSteps(
  actorId: string,
  published: ListingReads,
  at: Date,
) {
  const saved = await adminDb
    .collection("builders")
    .doc(actorId)
    .collection(SAVED_OPPORTUNITIES)
    .orderBy("savedAt", "desc")
    .get();
  const items = saved.docs.flatMap((doc) => {
    const item = savedOpportunitySchema.safeParse({
      ...doc.data(),
      id: doc.id,
    }).data;
    return item ? [item] : [];
  });
  const current = await savedSources(
    items.map((item) => item.id),
    at,
  );
  return {
    items: readKept(
      items,
      (item) => ({
        path: savedPathOf(item.id),
        title: item.title,
        organization: item.organization,
        keptAt: item.savedAt,
        date: item.date,
        // A hiring organization's save names the roles it had.
        jobIds:
          item.watched?.kind === "job"
            ? item.watched.openings.map(({ id }) => id)
            : undefined,
      }),
      (item) => current.get(item.id) ?? null,
      at,
      published,
    ).map(({ row: item, now: source, missing }) => ({
      ...item,
      changed:
        source && item.watched
          ? changedSinceSaved(item.watched, source.watched, (id) =>
              roleClosed(id, at, published.jobs),
            )
          : [],
      now: source?.now ?? null,
      missing,
    })),
  };
}

export async function mutateNextSteps(
  actorId: string,
  body: z.infer<typeof nextStepMutationSchema>,
) {
  const home = adminDb.collection("builders").doc(actorId);
  if (body.action === "import-saves") {
    const byId = await savedSources(body.ids, new Date());
    const result = await adminDb.runTransaction(async (tx) => {
      const refs = body.ids.map((id) =>
        home.collection(SAVED_OPPORTUNITIES).doc(id),
      );
      const snapshots = await Promise.all(refs.map((ref) => tx.get(ref)));
      const imported: string[] = [];
      const alreadySaved: string[] = [];
      const unavailable: string[] = [];
      const savedAt = new Date().toISOString();
      for (const [index, id] of body.ids.entries()) {
        if (snapshots[index]?.exists) {
          alreadySaved.push(id);
          continue;
        }
        const source = byId.get(id);
        if (!source) {
          unavailable.push(id);
          continue;
        }
        tx.set(refs[index]!, {
          ...READ_BY_LAST_RELEASE,
          ...savedOpportunityRecord(source, savedAt),
        });
        imported.push(id);
      }
      return { imported, alreadySaved, unavailable };
    });
    return outcome(result);
  } else if (body.action === "restore") {
    const { id, ...record } = body.item;
    const ref = home.collection(SAVED_OPPORTUNITIES).doc(id);
    // Saved again since the remove? Keep the newer one.
    await adminDb.runTransaction(async (tx) => {
      if ((await tx.get(ref)).exists) {
        return;
      }
      tx.set(ref, { ...READ_BY_LAST_RELEASE, ...record, id });
    });
  } else {
    const ref = home.collection(SAVED_OPPORTUNITIES).doc(body.id);
    if (body.action === "remove") {
      await ref.delete();
    } else {
      const at = new Date();
      const source = (await savedSources([body.id], at)).get(body.id);
      if (!source) {
        return outcome({ error: "This listing is no longer available." }, 404);
      }
      // The public facts are kept at save time, so the save outlives its source.
      await adminDb.runTransaction(async (tx) => {
        if ((await tx.get(ref)).exists) {
          return;
        }
        tx.set(ref, {
          ...READ_BY_LAST_RELEASE,
          ...savedOpportunityRecord(source, at.toISOString()),
        });
      });
    }
  }
  return outcome({ ok: true });
}
