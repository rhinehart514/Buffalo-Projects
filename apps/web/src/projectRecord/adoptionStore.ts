import { actorSchema, eventKindSchema } from "@buffalo/schema";
import type { Auth } from "firebase-admin/auth";
import type {
  DocumentSnapshot,
  Firestore,
  QueryDocumentSnapshot,
} from "firebase-admin/firestore";
import { z } from "zod";

import {
  ADOPTION_WEEKS,
  adoptionReport,
  type AdoptionEvent,
  type AdoptionReport,
  type AdoptionShare,
} from "./adoption";
import { RECORD_COLLECTIONS } from "./collectionsStore";

// Reads what adoption.ts counts. Read-only. Record events come from one
// collection-group query on recordedAt (firestore.indexes.json carries the
// COLLECTION_GROUP index); until that index is deployed the query fails with
// FAILED_PRECONDITION and this reads each project's events instead.

const WEEK_MS = 7 * 86_400_000;
const GET_USERS_LIMIT = 100;
const FAILED_PRECONDITION = 9;

const eventRowSchema = z.object({
  projectId: z.string(),
  kind: eventKindSchema,
  recordedAt: z.string(),
  actor: actorSchema,
  sourceId: z.string().nullable(),
});
const EVENT_FIELDS = ["projectId", "kind", "recordedAt", "actor", "sourceId"];

const membersSchema = z.object({ members: z.record(z.string(), z.string()) });
/** A missing index fails a query with gRPC FAILED_PRECONDITION. */
const errorCodeSchema = z.object({ code: z.number() });
const shareRowSchema = z.object({
  kind: z.string(),
  opens: z.array(z.string()).default([]),
});

export interface AdoptionRead extends AdoptionReport {
  /** How record events were read: the index, or one project at a time. */
  readonly via: "index" | "per-project";
}

function eventsOf(docs: readonly QueryDocumentSnapshot[]): AdoptionEvent[] {
  return docs.flatMap((doc) => {
    const parsed = eventRowSchema.safeParse(doc.data());
    return parsed.success ? [parsed.data] : [];
  });
}

function ownersOf(doc: DocumentSnapshot): string[] {
  const parsed = membersSchema.safeParse(doc.data());
  return parsed.success
    ? Object.entries(parsed.data.members)
        .filter(([, role]) => role === "owner")
        .map(([uid]) => uid)
    : [];
}

async function readEvents(db: Firestore, since: string) {
  const owners = new Map<string, readonly string[]>();
  try {
    const snap = await db
      .collectionGroup(RECORD_COLLECTIONS.events)
      .where("recordedAt", ">=", since)
      .select(...EVENT_FIELDS)
      .get();
    const events = eventsOf(snap.docs);
    const ids = [...new Set(events.map((event) => event.projectId))];
    for (let i = 0; i < ids.length; i += GET_USERS_LIMIT) {
      const refs = ids
        .slice(i, i + GET_USERS_LIMIT)
        .map((id) => db.collection(RECORD_COLLECTIONS.projects).doc(id));
      for (const doc of await db.getAll(...refs)) {
        owners.set(doc.id, ownersOf(doc));
      }
    }
    return { events, owners, via: "index" as const };
  } catch (error) {
    if (errorCodeSchema.safeParse(error).data?.code !== FAILED_PRECONDITION) {
      throw error;
    }
  }
  const projects = await db
    .collection(RECORD_COLLECTIONS.projects)
    .select("members")
    .get();
  const events: AdoptionEvent[] = [];
  for (const project of projects.docs) {
    owners.set(project.id, ownersOf(project));
  }
  for (let i = 0; i < projects.docs.length; i += 20) {
    const snaps = await Promise.all(
      projects.docs.slice(i, i + 20).map((project) =>
        project.ref
          .collection(RECORD_COLLECTIONS.events)
          .where("recordedAt", ">=", since)
          .select(...EVENT_FIELDS)
          .get(),
      ),
    );
    for (const snap of snaps) {
      events.push(...eventsOf(snap.docs));
    }
  }
  return { events, owners, via: "per-project" as const };
}

const linkRowSchema = z.object({
  ownerUid: z.string().min(1),
  opens: z.array(z.string()).default([]),
});

/**
 * Shared projects: the workspace's share links (recordShareLinks, opened at
 * /s/[token]) and older Exchanges of kind "share" under builders/{uid}/exchanges.
 */
async function readShares(db: Firestore): Promise<AdoptionShare[]> {
  const [linkSnap, snap] = await Promise.all([
    db
      .collection(RECORD_COLLECTIONS.shareLinks)
      .select("ownerUid", "opens")
      .get(),
    db.collectionGroup("exchanges").select("kind", "opens").get(),
  ]);
  const links = linkSnap.docs.flatMap((doc) => {
    const parsed = linkRowSchema.safeParse(doc.data());
    return parsed.success
      ? [{ ownerUid: parsed.data.ownerUid, opens: parsed.data.opens }]
      : [];
  });
  const exchanges = snap.docs.flatMap((doc) => {
    const owner = doc.ref.parent.parent;
    const parsed = shareRowSchema.safeParse(doc.data());
    if (
      !owner ||
      owner.parent.id !== "builders" ||
      !parsed.success ||
      parsed.data.kind !== "share"
    ) {
      return [];
    }
    return [{ ownerUid: owner.id, opens: parsed.data.opens }];
  });
  return [...links, ...exchanges];
}

/** Admins among these uids: an `admin` custom claim or an ADMIN_EMAILS address. */
async function adminsAmong(
  auth: Pick<Auth, "getUsers">,
  uids: readonly string[],
  adminEmails: string | undefined,
): Promise<Set<string>> {
  const emails = new Set(
    (adminEmails ?? "")
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  );
  const admins = new Set<string>();
  for (let i = 0; i < uids.length; i += GET_USERS_LIMIT) {
    const result = await auth.getUsers(
      uids.slice(i, i + GET_USERS_LIMIT).map((uid) => ({ uid })),
    );
    for (const user of result.users) {
      if (
        user.customClaims?.["admin"] === true ||
        (user.email && emails.has(user.email.toLowerCase()))
      ) {
        admins.add(user.uid);
      }
    }
  }
  return admins;
}

/** The builder-side numbers for the last eight weeks ending now. Counts only. */
export async function readAdoption(input: {
  readonly db: Firestore;
  readonly auth: Pick<Auth, "getUsers">;
  readonly adminEmails: string | undefined;
  readonly now?: Date;
}): Promise<AdoptionRead> {
  const now = input.now ?? new Date();
  const since = new Date(
    now.getTime() - ADOPTION_WEEKS * WEEK_MS,
  ).toISOString();
  const [{ events, owners, via }, shares] = await Promise.all([
    readEvents(input.db, since),
    readShares(input.db),
  ]);
  const uids = new Set(shares.map((share) => share.ownerUid));
  for (const list of owners.values()) {
    for (const uid of list) {
      uids.add(uid);
    }
  }
  const admins = await adminsAmong(input.auth, [...uids], input.adminEmails);
  return {
    ...adoptionReport({ events, owners, admins, shares, now }),
    via,
  };
}
