import "server-only";

import type { DocumentData } from "firebase-admin/firestore";

import {
  type BringableProject,
  type EventPresence,
  type PresenceInput,
  type PresenceMark,
  presenceId,
  presenceMarkSchema,
} from "./model";
import { PRESENCE_MARKS_COLLECTION } from "./personalData";

import { readEventContext } from "@/events/readContext";
import { eventPath } from "@/lib/pagePaths";
import { readOwnedProjects } from "@/projectRecord/owned";
import { adminDb } from "@/services/firebaseAdmin";

export class PresenceError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** The projects this person owns, from the record: what they can say they'll bring. */
export async function bringableProjects(
  uid: string,
): Promise<BringableProject[]> {
  return (await readOwnedProjects(adminDb, uid)).map((project) => ({
    repo: project.id,
    title: project.name,
    url: project.siteUrl ?? project.repoUrl,
  }));
}

function toMark(data: DocumentData | undefined): PresenceMark {
  return presenceMarkSchema.parse(data);
}

export async function savePresence(
  uid: string,
  input: PresenceInput,
): Promise<PresenceMark> {
  const context = await readEventContext();
  const event = context.events.find(
    (candidate) => candidate.id === input.eventId,
  );
  if (!event) {
    throw new PresenceError("That event isn't listed.", 404);
  }
  const dates = event.occurrenceDates;
  if (!dates.includes(input.date)) {
    throw new PresenceError("That event doesn't happen on that date.", 409);
  }
  let project: BringableProject | null = null;
  if (input.projectRepo) {
    project =
      (await bringableProjects(uid)).find(
        (item) => item.repo === input.projectRepo,
      ) ?? null;
    if (!project) {
      throw new PresenceError("Bring one of your own projects.", 409);
    }
  }
  const ref = adminDb
    .collection(PRESENCE_MARKS_COLLECTION)
    .doc(presenceId(uid, input.eventId, input.date));
  const existing = await ref.get();
  const now = new Date().toISOString();
  const mark: PresenceMark = {
    uid,
    eventId: input.eventId,
    date: input.date,
    eventName: event.name,
    eventPath: eventPath(event.id),
    host: event.host,
    venue: event.venue || null,
    projectRepo: project?.repo ?? null,
    projectTitle: project?.title ?? null,
    projectUrl: project?.url ?? null,
    // Names are never shown (12/8); an older client's opt-in is ignored.
    visible: false,
    createdAt: existing.exists ? toMark(existing.data() ?? {}).createdAt : now,
    updatedAt: now,
  };
  await ref.set(mark);
  return mark;
}

export async function removePresence(
  uid: string,
  eventId: string,
  date: string,
): Promise<void> {
  await adminDb
    .collection(PRESENCE_MARKS_COLLECTION)
    .doc(presenceId(uid, eventId, date))
    .delete();
}

export async function marksFor(uid: string): Promise<PresenceMark[]> {
  const snap = await adminDb
    .collection(PRESENCE_MARKS_COLLECTION)
    .where("uid", "==", uid)
    .limit(500)
    .get();
  return snap.docs.map((doc) => toMark(doc.data()));
}

/**
 * Who is going to one night: a count of everyone, never names. Nothing about
 * a builder is public (12/8), so `people` stays empty for older clients.
 */
export async function eventPresence(
  eventId: string,
  date: string,
): Promise<EventPresence> {
  const snap = await adminDb
    .collection(PRESENCE_MARKS_COLLECTION)
    .where("eventId", "==", eventId)
    .limit(1000)
    .get();
  const going = snap.docs
    .map((doc) => toMark(doc.data()))
    .filter((mark) => mark.date === date).length;
  return { eventId, date, going, people: [] };
}
