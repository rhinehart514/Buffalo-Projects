import "server-only";

import { randomBytes } from "crypto";

import {
  handoffArtifactSchema,
  SHARED_NOTE_LIMITS,
  type SharedNoteInput,
} from "@buffalo/schema";
import type { DocumentSnapshot, Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { RECORD_COLLECTIONS, findProject } from "./collectionsStore";
import { authorize, RecordRuleBroken, type ActorGrant } from "./core";
import { loadProject } from "./store";

import { todayIso } from "@/time/buffaloDate";

// A share link is how a Project leaves its owner: an unlisted address they
// send to someone, read-only, never listed or indexed. Turning it off deletes
// the link, and the address stops working at once.
//
// A shared note is a link that opens one note about a project and
// never the project. It lives in the same collection, so deleting the
// account or the project takes it too, under `result` (which every release
// since 12/12 refuses to open as a project):
//
// recordShareLinks/{token}  { projectId, ownerUid, createdAt,
//                             result: { kind: "note", text, links, by } }

const linkSchema = z.object({
  projectId: z.string().min(1),
  ownerUid: z.string().min(1),
  createdAt: z.string(),
});

/**
 * The whole-project link this document holds, or null. A document that
 * names a result, whatever the value, opens one result at most and never
 * the project: nothing here reads it, counts it or lets it ask to join.
 */
function projectLink(doc: DocumentSnapshot) {
  if (doc.get("result") !== undefined) {
    return null;
  }
  return linkSchema.safeParse(doc.data()).data ?? null;
}

/** 32 url-safe characters; nobody finds a project by guessing one. */
const tokenSchema = z.string().regex(/^[\w-]{32}$/u);

function links(db: Firestore) {
  return db.collection(RECORD_COLLECTIONS.shareLinks);
}

async function ownedProject(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
) {
  const project = await loadProject(db, projectId);
  authorize(grant, project, "members");
  if (
    grant.scopes !== "person" ||
    project.members[grant.principalId] !== "owner"
  ) {
    throw new RecordRuleBroken(
      "forbidden",
      "Only an owner shares a project by link",
    );
  }
  return project;
}

/** The project's live link token, or null when it has none. */
export async function shareLinkOf(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
): Promise<string | null> {
  await ownedProject(db, grant, projectId);
  const snap = await links(db).where("projectId", "==", projectId).get();
  return snap.docs.find((row) => projectLink(row))?.id ?? null;
}

/** Turn the link on; the same link comes back while it stays on. */
export async function turnOnShareLink(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  now: Date,
): Promise<string> {
  const held = await shareLinkOf(db, grant, projectId);
  if (held) {
    return held;
  }
  const token = randomBytes(24).toString("base64url");
  await links(db).doc(token).set({
    projectId,
    ownerUid: grant.principalId,
    createdAt: now.toISOString(),
  });
  return token;
}

/** Withdraw the whole-project link. Result links are managed separately. */
export async function turnOffShareLink(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
): Promise<void> {
  await ownedProject(db, grant, projectId);
  const snap = await links(db).where("projectId", "==", projectId).get();
  const batch = db.batch();
  for (const doc of snap.docs) {
    if (projectLink(doc)) {
      batch.delete(doc.ref);
    }
  }
  await batch.commit();
}

/** What a link opens, or null for one that never existed or was turned off. */
export async function projectForShareLink(
  db: Firestore,
  token: string,
): Promise<{ readonly projectId: string; readonly ownerUid: string } | null> {
  const parsed = tokenSchema.safeParse(token);
  if (!parsed.success) {
    return null;
  }
  const snap = await links(db).doc(parsed.data).get();
  const link = projectLink(snap);
  return link ? { projectId: link.projectId, ownerUid: link.ownerUid } : null;
}

/** Opens closer together than this are one visit. */
const SAME_VISIT_MS = 30 * 60_000;
/** The newest opens kept on a link. */
const OPENS_KEPT = 400;
const opensSchema = z.object({ opens: z.array(z.string()).default([]) });

/**
 * Someone had the shared project in front of them: count one open on the
 * link, unless the last one was moments ago. False for a link that is off,
 * and for a reader who works on the project: only someone else's open counts.
 */
export async function recordShareLinkOpen(
  db: Firestore,
  token: string,
  now: Date,
  readerUid: string | null = null,
): Promise<boolean> {
  const parsed = tokenSchema.safeParse(token);
  if (!parsed.success) {
    return false;
  }
  const ref = links(db).doc(parsed.data);
  return db.runTransaction(async (transaction) => {
    const snap = await transaction.get(ref);
    const data = snap.data();
    const link = projectLink(snap);
    if (!link) {
      return false;
    }
    if (readerUid) {
      const project = await loadProject(db, link.projectId);
      if (
        readerUid === link.ownerUid ||
        project.members[readerUid] !== undefined
      ) {
        return false;
      }
    }
    const opens = opensSchema.parse(data).opens;
    const last = opens.at(-1);
    if (last && now.getTime() - Date.parse(last) < SAME_VISIT_MS) {
      return false;
    }
    transaction.update(ref, {
      opens: [...opens, now.toISOString()].slice(-OPENS_KEPT),
    });
    return true;
  });
}

/* Shared notes: one note about a project, without the project. */

const noteSchema = z.object({
  projectId: z.string().min(1),
  ownerUid: z.string().min(1),
  createdAt: z.string(),
  result: z.object({
    kind: z.literal("note"),
    text: z.string().min(1),
    links: z.array(handoffArtifactSchema).default([]),
    /** The last Buffalo day it opens; null opens until it's turned off. */
    endsOn: z.iso.date().nullable().default(null),
    /** A person, or an agent by the label its person gave it. */
    by: z.discriminatedUnion("kind", [
      z.object({ kind: z.literal("person") }),
      z.object({ kind: z.literal("agent"), label: z.string() }),
    ]),
  }),
});
type StoredNote = z.infer<typeof noteSchema>;

/** One shared note, as its project's owners see it. */
export interface SharedNoteRead {
  readonly token: string;
  readonly text: string;
  readonly links: StoredNote["result"]["links"];
  readonly by: StoredNote["result"]["by"];
  readonly createdAt: string;
  readonly endsOn: string | null;
}

/** What someone with a note's link sees: the note and the project's name, nothing else. */
export interface SharedNotePage extends Omit<SharedNoteRead, "token"> {
  readonly projectName: string;
}

const noteOf = (doc: DocumentSnapshot) =>
  noteSchema.safeParse(doc.data()).data ?? null;

/** Past the last Buffalo day it opens. */
const isOver = (note: StoredNote, today: string) =>
  note.result.endsOn !== null && note.result.endsOn < today;

/**
 * Share a note about a project by link. An owner, or their agent with the
 * record scope, shares one; the link is shown to them to send themselves.
 */
export async function shareNote(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  input: SharedNoteInput,
  now: Date,
): Promise<SharedNoteRead> {
  const project = await loadProject(db, projectId);
  authorize(grant, project, "record");
  if (project.members[grant.principalId] !== "owner") {
    throw new RecordRuleBroken(
      "forbidden",
      `Only an owner of ${project.name} shares a note about it; ask them`,
    );
  }
  const today = todayIso(now);
  const endsOn = input.endsOn ?? null;
  if (endsOn && endsOn < today) {
    throw new RecordRuleBroken("invalid", "Pick a day that hasn’t passed");
  }
  const held = await links(db).where("projectId", "==", projectId).get();
  const notes = held.docs.flatMap((doc) => {
    const note = noteOf(doc);
    return note ? [{ ref: doc.ref, over: isOver(note, today) }] : [];
  });
  // A link past its day opens nothing, so its words needn't be kept.
  await Promise.all(
    notes.filter(({ over }) => over).map(({ ref }) => ref.delete()),
  );
  if (
    notes.filter(({ over }) => !over).length >= SHARED_NOTE_LIMITS.perProject
  ) {
    throw new RecordRuleBroken(
      "invalid",
      `${project.name} has ${SHARED_NOTE_LIMITS.perProject} shared notes; turn some off first`,
    );
  }
  const token = randomBytes(24).toString("base64url");
  const by: StoredNote["result"]["by"] =
    grant.actor.kind === "agent"
      ? { kind: "agent", label: grant.actor.label }
      : { kind: "person" };
  const createdAt = now.toISOString();
  await links(db)
    .doc(token)
    .set({
      projectId,
      ownerUid: grant.principalId,
      createdAt,
      result: {
        kind: "note",
        text: input.text,
        links: input.links,
        endsOn,
        by,
      },
    } satisfies StoredNote);
  return { token, text: input.text, links: input.links, by, createdAt, endsOn };
}

/** A project's shared notes that still open, newest first, for its owners and their agents. */
export async function sharedNotesOf(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  today = todayIso(),
): Promise<SharedNoteRead[]> {
  const project = await loadProject(db, projectId);
  authorize(grant, project, "read");
  if (project.members[grant.principalId] !== "owner") {
    return [];
  }
  const held = await links(db).where("projectId", "==", projectId).get();
  return held.docs
    .flatMap((doc) => {
      const note = noteOf(doc);
      return note && !isOver(note, today)
        ? [
            {
              token: doc.id,
              text: note.result.text,
              links: note.result.links,
              by: note.result.by,
              createdAt: note.createdAt,
              endsOn: note.result.endsOn,
            },
          ]
        : [];
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Turn one shared note off: its link stops opening at once. */
export async function turnOffSharedNote(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  token: string,
): Promise<void> {
  const project = await loadProject(db, projectId);
  authorize(grant, project, "record");
  if (project.members[grant.principalId] !== "owner") {
    throw new RecordRuleBroken(
      "forbidden",
      `Only an owner of ${project.name} turns its shared notes off`,
    );
  }
  if (!tokenSchema.safeParse(token).success) {
    return;
  }
  const ref = links(db).doc(token);
  const note = noteOf(await ref.get());
  if (note?.projectId === projectId) {
    await ref.delete();
  }
}

/** What a note's link opens, or null when it is off, over or its project is gone. */
export async function noteForShareLink(
  db: Firestore,
  token: string,
  today = todayIso(),
): Promise<SharedNotePage | null> {
  if (!tokenSchema.safeParse(token).success) {
    return null;
  }
  const note = noteOf(await links(db).doc(token).get());
  if (!note || isOver(note, today)) {
    return null;
  }
  const project = await findProject(db, note.projectId);
  if (!project) {
    return null;
  }
  return {
    projectName: project.name,
    text: note.result.text,
    links: note.result.links,
    by: note.result.by,
    createdAt: note.createdAt,
    endsOn: note.result.endsOn,
  };
}
