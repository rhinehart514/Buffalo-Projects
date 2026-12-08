import "server-only";

import { randomBytes } from "crypto";

import type { Firestore } from "firebase-admin/firestore";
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
  const snap = await links(db)
    .where("projectId", "==", projectId)
    .limit(1)
    .get();
  return snap.docs[0]?.id ?? null;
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

/** Take the project back: every link to it stops working. */
export async function turnOffShareLink(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
): Promise<void> {
  await ownedProject(db, grant, projectId);
  const snap = await links(db).where("projectId", "==", projectId).get();
  const batch = db.batch();
  for (const doc of snap.docs) {
    batch.delete(doc.ref);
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
  const link = linkSchema.safeParse(snap.data());
  return link.success
    ? { projectId: link.data.projectId, ownerUid: link.data.ownerUid }
    : null;
}
