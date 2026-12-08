import "server-only";

import type { ProjectReference } from "@buffalo/schema";
import type { DocumentSnapshot, Firestore } from "firebase-admin/firestore";

import {
  projectExchangeSchema,
  type ProjectExchange,
} from "./projectContracts";
import { responseStatus } from "./projectCore";

import { adminDb } from "@/services/firebaseAdmin";

// projectExchanges/{sha256(askId, responderId)}   one response to a Project's ask, kept on the Project.
// Asks were cut: no new responses are made; the stored ones are still read
// for notices, the workspace and the owner's export.

export const PROJECT_EXCHANGES_COLLECTION = "projectExchanges";
const LIST_LIMIT = 100;

interface Options {
  readonly db?: Firestore;
  readonly now?: Date;
}

const records = (db: Firestore) => db.collection(PROJECT_EXCHANGES_COLLECTION);

function parse(snapshot: DocumentSnapshot): ProjectExchange | null {
  const parsed = projectExchangeSchema.safeParse(snapshot.data());
  return parsed.success && parsed.data.id === snapshot.id ? parsed.data : null;
}

function recent(list: ProjectExchange[]): ProjectExchange[] {
  return list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

async function onProject(
  reference: ProjectReference,
  db: Firestore,
): Promise<ProjectExchange[]> {
  const snapshot = await records(db)
    .where("ownerId", "==", reference.ownerId)
    .where("projectId", "==", reference.projectId)
    .limit(LIST_LIMIT)
    .get();
  return recent(snapshot.docs.flatMap((doc) => parse(doc) ?? []));
}

/** The responses one account sent, newest first. Includes ones they withdrew. */
export async function listSentResponses(
  uid: string,
  options: Options = {},
): Promise<ProjectExchange[]> {
  const snapshot = await records(options.db ?? adminDb)
    .where("responderId", "==", uid)
    .limit(LIST_LIMIT)
    .get();
  return recent(snapshot.docs.flatMap((doc) => parse(doc) ?? []));
}

/**
 * Every response waiting on or settled with the Projects this account owns or
 * co-owns. Raw, for the notice run and the export: callers choose the words.
 */
export async function listIncomingResponses(
  uid: string,
  options: Options = {},
): Promise<ProjectExchange[]> {
  const db = options.db ?? adminDb;
  const [coOwned, own] = await Promise.all([
    db
      .collectionGroup("projects")
      .where("coOwnerIds", "array-contains", uid)
      .get(),
    records(db).where("ownerId", "==", uid).limit(LIST_LIMIT).get(),
  ]);
  const projects = coOwned.docs.flatMap((doc) => {
    const ownerId = doc.ref.parent.parent?.id;
    return ownerId ? [{ ownerId, projectId: doc.id }] : [];
  });
  const shared = await Promise.all(
    projects.map((reference) => onProject(reference, db)),
  );
  return recent(
    [...own.docs.flatMap((doc) => parse(doc) ?? []), ...shared.flat()].filter(
      (exchange) => responseStatus(exchange) !== "withdrawn",
    ),
  );
}
