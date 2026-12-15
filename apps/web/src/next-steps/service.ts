import type { z } from "zod";

import { changedSinceSaved, watchOf } from "./changedSinceSaved";
import {
  savedOpportunitySchema,
  type nextStepMutationSchema,
} from "./contracts";

import {
  getPublicMapObjectInspectors,
  getPublicMapObjectInspector,
} from "@/composition/publicMap";
import { ownsProject } from "@/projectRecord/owned";
import { adminDb } from "@/services/firebaseAdmin";
function outcome<T>(body: T, status = 200) {
  return { body, status };
}
type MapProjection = NonNullable<
  Awaited<ReturnType<typeof getPublicMapObjectInspector>>
>;

function savedOpportunityRecord(projection: MapProjection, savedAt: string) {
  const item = projection.data.item;
  const watched = watchOf(item);
  const record = {
    id: item.id,
    kind: item.kind,
    title: item.title,
    organization: item.organization,
    summary: item.summary,
    location: item.locationLabel,
    facts: [...item.facts],
    href: `/${item.kind === "event" ? "events" : item.kind === "job" ? "jobs" : ""}?item=${encodeURIComponent(item.id)}`,
    savedAt,
    projectId: null,
    note: "",
  };
  // Firestore stores no undefined, so a record with nothing to compare omits the field.
  return watched ? { ...record, watched } : record;
}

export async function loadNextSteps(actorId: string) {
  const home = adminDb.collection("builders").doc(actorId);
  const [intention, saved] = await Promise.all([
    home.collection("privateContext").doc("intention").get(),
    home.collection("savedOpportunities").orderBy("savedAt", "desc").get(),
  ]);
  const items = saved.docs.map((doc) => ({ ...doc.data(), id: doc.id }));
  // Only saves that remembered their facts are compared; older ones say nothing.
  const watching = items.flatMap((item) => {
    const parsed = savedOpportunitySchema.safeParse(item);
    return parsed.success && parsed.data.watched ? [parsed.data] : [];
  });
  const current =
    watching.length > 0
      ? await getPublicMapObjectInspectors(watching.map((item) => item.id))
      : new Map<string, MapProjection>();
  const changed = new Map(
    watching.map((item) => {
      const now = current.get(item.id);
      return [
        item.id,
        now && item.watched
          ? changedSinceSaved(item.watched, now.data.item)
          : [],
      ];
    }),
  );
  return {
    intention: intention.exists
      ? intention.data()
      : { text: "", projectId: null },
    items: items.map((item) => ({
      ...item,
      changed: changed.get(item.id) ?? [],
    })),
  };
}

export async function mutateNextSteps(
  actorId: string,
  body: z.infer<typeof nextStepMutationSchema>,
) {
  const projectId =
    body.action === "restore"
      ? body.item.projectId
      : "projectId" in body
        ? body.projectId
        : null;
  if (projectId) {
    if (!(await ownsProject(adminDb, actorId, projectId))) {
      return outcome({ error: "Choose one of your own projects." }, 404);
    }
  }
  const home = adminDb.collection("builders").doc(actorId);
  if (body.action === "intention") {
    await home
      .collection("privateContext")
      .doc("intention")
      .set({ text: body.text, projectId: body.projectId });
  } else if (body.action === "import-saves") {
    const byId = await getPublicMapObjectInspectors(body.ids);
    const result = await adminDb.runTransaction(async (tx) => {
      const refs = body.ids.map((id) =>
        home.collection("savedOpportunities").doc(id),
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
        const projection = byId.get(id);
        if (!projection) {
          unavailable.push(id);
          continue;
        }
        tx.set(refs[index]!, savedOpportunityRecord(projection, savedAt));
        imported.push(id);
      }
      return { imported, alreadySaved, unavailable };
    });
    return outcome(result);
  } else if (body.action === "restore") {
    const { id, ...record } = body.item;
    const ref = home.collection("savedOpportunities").doc(id);
    // Saved again since the remove? Keep the newer one.
    await adminDb.runTransaction(async (tx) => {
      if ((await tx.get(ref)).exists) {
        return;
      }
      tx.set(ref, { ...record, id });
    });
  } else {
    const ref = home.collection("savedOpportunities").doc(body.id);
    if (body.action === "remove") {
      await ref.delete();
    } else if (body.action === "context") {
      const exists = await adminDb.runTransaction(async (tx) => {
        if (!(await tx.get(ref)).exists) {
          return false;
        }
        tx.update(ref, { projectId: body.projectId, note: body.note });
        return true;
      });
      if (!exists) {
        return outcome({ error: "This item is no longer saved." }, 404);
      }
    } else {
      const projection = await getPublicMapObjectInspector(body.id);
      if (!projection) {
        return outcome({ error: "This listing is no longer available." }, 404);
      }
      // Store public facts at save time; later source removal must not erase a private note.
      await adminDb.runTransaction(async (tx) => {
        if ((await tx.get(ref)).exists) {
          return;
        }
        tx.set(
          ref,
          savedOpportunityRecord(projection, new Date().toISOString()),
        );
      });
    }
  }
  return outcome({ ok: true });
}
