import "server-only";

import { randomBytes } from "node:crypto";

import type { DocumentData } from "firebase-admin/firestore";
import { z } from "zod";

import {
  type BringableProject,
  type EventPresence,
  type PresenceInput,
  type PresenceMark,
  presenceId,
  presenceMarkSchema,
  type PublicPresence,
} from "./model";

import { isBuilderAccountDisabled } from "@/domain/builderStatus";
import { publicProfilesOpen } from "@/domain/publicProfiles";
import { eventPath } from "@/events/publicIndex";
import { readEventContext } from "@/events/readContext";
import { readOwnedProjects } from "@/projectRecord/owned";
import { publicBuilderFace } from "@/projectRecord/publicRead";
import { adminDb } from "@/services/firebaseAdmin";

const MARKS = "presenceMarks";
const CALENDARS = "presenceCalendars";
const CALENDAR_OWNERS = "presenceCalendarOwners";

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

const calendarOwnerSchema = z.object({ token: z.string().min(1) });
const calendarSchema = z.object({ uid: z.string().min(1) });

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
    .collection(MARKS)
    .doc(presenceId(uid, input.eventId, input.date));
  const existing = await ref.get();
  const now = new Date().toISOString();
  const mark: PresenceMark = {
    uid,
    eventId: input.eventId,
    date: input.date,
    eventName: event.name,
    eventPath: eventPath(event),
    host: event.host,
    venue: event.venue || null,
    projectRepo: project?.repo ?? null,
    projectTitle: project?.title ?? null,
    projectUrl: project?.url ?? null,
    visible: input.visible,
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
    .collection(MARKS)
    .doc(presenceId(uid, eventId, date))
    .delete();
}

export async function marksFor(uid: string): Promise<PresenceMark[]> {
  const snap = await adminDb
    .collection(MARKS)
    .where("uid", "==", uid)
    .limit(500)
    .get();
  return snap.docs.map((doc) => toMark(doc.data()));
}

interface BuilderFace {
  name: string;
  handle: string | null;
  avatarUrl: string | null;
}

/**
 * Faces for people who opted in, and only when builder pages are open and the
 * builder's own privacy is public. Everyone else is counted, never named.
 */
async function faces(uids: string[]): Promise<Map<string, BuilderFace>> {
  const found = new Map<string, BuilderFace>();
  if (uids.length === 0 || !publicProfilesOpen()) {
    return found;
  }
  const refs = uids.map((uid) => adminDb.collection("builders").doc(uid));
  const docs = await adminDb.getAll(...refs);
  for (const doc of docs) {
    const face = doc.exists ? publicBuilderFace(doc.id, doc.data()) : null;
    if (!face?.name) {
      continue;
    }
    found.set(doc.id, {
      name: face.name,
      // Public presence omits profile handles even when the builder has one.
      handle: null,
      avatarUrl: face.avatarUrl,
    });
  }
  return found;
}

/**
 * Who is going to one night: a count of everyone, and the people who chose
 * to be shown. Someone without a profile name is counted, never named.
 */
export async function eventPresence(
  eventId: string,
  date: string,
): Promise<EventPresence> {
  const snap = await adminDb
    .collection(MARKS)
    .where("eventId", "==", eventId)
    .limit(1000)
    .get();
  const marks = snap.docs
    .map((doc) => toMark(doc.data()))
    .filter((mark) => mark.date === date);
  const shown = marks.filter((mark) => mark.visible);
  const known = await faces(shown.map((mark) => mark.uid));
  const people: PublicPresence[] = shown.flatMap((mark) => {
    const face = known.get(mark.uid);
    return face
      ? [
          {
            ...face,
            project: mark.projectTitle
              ? { title: mark.projectTitle, url: mark.projectUrl }
              : null,
          },
        ]
      : [];
  });
  return { eventId, date, going: marks.length, people };
}

/** The person's private calendar link, made on first ask; rotate replaces it. */
export async function calendarToken(
  uid: string,
  rotate = false,
): Promise<string> {
  const owner = adminDb.collection(CALENDAR_OWNERS).doc(uid);
  const parsed = calendarOwnerSchema.safeParse((await owner.get()).data());
  const current = parsed.success ? parsed.data.token : null;
  if (current && !rotate) {
    return current;
  }
  const token = randomBytes(24).toString("base64url");
  const batch = adminDb.batch();
  if (current) {
    batch.delete(adminDb.collection(CALENDARS).doc(current));
  }
  const createdAt = new Date().toISOString();
  batch.set(adminDb.collection(CALENDARS).doc(token), { uid, createdAt });
  batch.set(owner, { token, createdAt });
  await batch.commit();
  return token;
}

export async function uidForCalendar(token: string): Promise<string | null> {
  if (!/^[\w-]{20,64}$/.test(token)) {
    return null;
  }
  const doc = await adminDb.collection(CALENDARS).doc(token).get();
  const parsed = calendarSchema.safeParse(doc.data());
  if (!parsed.success) {
    return null;
  }
  // A feed never outlives its account: deleting, deleted or disabled builders
  // answer like an unknown link even if a token document was left behind.
  const builder = await adminDb
    .collection("builders")
    .doc(parsed.data.uid)
    .get();
  if (builder.exists && isBuilderAccountDisabled(builder.data() ?? {})) {
    return null;
  }
  return parsed.data.uid;
}
