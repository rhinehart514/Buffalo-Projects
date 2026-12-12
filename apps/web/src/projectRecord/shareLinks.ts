import "server-only";

import { randomBytes } from "crypto";

import type { DocumentSnapshot, Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { RECORD_COLLECTIONS } from "./collectionsStore";
import { authorize, RecordRuleBroken, type ActorGrant } from "./core";
import { loadProject } from "./store";

// A share link is how a Project leaves its owner: an unlisted address they
// send to someone, read-only, never listed or indexed. Turning it off deletes
// the link, and the address stops working at once.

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
