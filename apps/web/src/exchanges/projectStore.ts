import "server-only";

import type { ProjectReference } from "@buffalo/schema";
import type {
  DocumentSnapshot,
  Firestore,
  Transaction,
} from "firebase-admin/firestore";

import {
  projectExchangeSchema,
  type ProjectExchange,
  type ResponseCommand,
  type ResponseView,
} from "./projectContracts";
import {
  markResponseSeen,
  moveResponse,
  openResponse,
  responseId,
  responseStatus,
  responseView,
} from "./projectCore";
import { attentionRef } from "./store";

import { isBuilderAccountDisabled } from "@/domain/builderStatus";
import { publicProfilesOpen } from "@/domain/publicProfiles";
import {
  BuildConflict,
  BuildForbidden,
  BuildInvalid,
} from "@/lib/operationErrors";
import { readOpenAsk } from "@/projectAsks/service";
import { requireProjectAccess } from "@/projects/authority";
import { projectRelationship } from "@/projects/relationships";
import { adminDb } from "@/services/firebaseAdmin";

// projectExchanges/{sha256(askId, responderId)}   one response to a Project's ask, kept on the Project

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

async function requireActiveAccount(
  transaction: Transaction,
  db: Firestore,
  uid: string,
): Promise<void> {
  const account = await transaction.get(db.collection("builders").doc(uid));
  if (!account.exists || isBuilderAccountDisabled(account.data() ?? {})) {
    throw new BuildForbidden("Account is unavailable");
  }
}

/**
 * Apply one command as the signed-in account. The responder opens, withdraws
 * and looks at their own; the Project's owners and co-owners reply and close.
 * Nothing here grants anything on the Project.
 */
export async function executeResponse(
  actorId: string,
  command: ResponseCommand,
  options: Options = {},
): Promise<ResponseView> {
  const db = options.db ?? adminDb;
  const now = options.now ?? new Date();
  return db.runTransaction(async (transaction) => {
    await requireActiveAccount(transaction, db, actorId);
    if (command.action === "respond") {
      const id = responseId(command.askId, actorId);
      const [existing, ask] = await Promise.all([
        transaction.get(records(db).doc(id)),
        readOpenAsk(command.askId, transaction, now, db),
      ]);
      // While public pages are closed, an ask takes no new replies.
      if (!publicProfilesOpen() || !ask) {
        throw new BuildForbidden();
      }
      const project = await requireProjectAccess(
        transaction,
        ask.project,
        ask.ownerId,
        "owner",
        db,
      );
      if (project.privacy !== "public") {
        throw new BuildForbidden();
      }
      const side = projectRelationship(ask.project.ownerId, project, actorId);
      if (side === "owner" || side === "co_owner") {
        throw new BuildInvalid("You cannot respond to your own ask");
      }
      // Taking a response back leaves the way open to send a new one.
      const earlier = parse(existing);
      if (earlier && responseStatus(earlier) !== "withdrawn") {
        throw new BuildConflict("You already responded to this ask.");
      }
      const next = openResponse(
        {
          id,
          ownerId: ask.project.ownerId,
          projectId: ask.project.projectId,
          askId: ask.id,
          askRevision: ask.revision,
          subject: ask.title,
          responderId: actorId,
          responderName: command.senderName,
          message: command.message,
        },
        now,
      );
      transaction.set(records(db).doc(id), next);
      for (const owner of [
        ask.project.ownerId,
        ...(project.coOwnerIds ?? []),
      ]) {
        transaction.set(attentionRef(owner, db), { at: next.updatedAt });
      }
      return responseView(next);
    }
    const document = await transaction.get(records(db).doc(command.id));
    const current = parse(document);
    if (!current) {
      throw new BuildForbidden();
    }
    if (command.action === "withdraw" || command.action === "seen") {
      if (current.responderId !== actorId) {
        throw new BuildForbidden();
      }
      const next =
        command.action === "withdraw"
          ? moveResponse(current, "responder", "withdrawn", undefined, now)
          : markResponseSeen(current, now);
      transaction.set(records(db).doc(current.id), next);
      return responseView(next);
    }
    await requireProjectAccess(
      transaction,
      { ownerId: current.ownerId, projectId: current.projectId },
      actorId,
      "edit",
      db,
    );
    // Account deletion is a shared-exchange boundary, not just a public-page filter.
    await requireActiveAccount(transaction, db, current.responderId);
    const next = moveResponse(
      current,
      "project",
      command.action === "reply" ? "answered" : "declined",
      command.action === "reply" ? command.message : undefined,
      now,
    );
    transaction.set(records(db).doc(current.id), next);
    transaction.set(attentionRef(current.responderId, db), {
      at: next.updatedAt,
    });
    return responseView(next);
  });
}

function recent(list: ProjectExchange[]): ProjectExchange[] {
  return list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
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

/** One response by the account that sent it, or nothing. */
export async function sentResponseToAsk(
  uid: string,
  askId: string,
  options: Options = {},
): Promise<ResponseView | null> {
  const snapshot = await records(options.db ?? adminDb)
    .doc(responseId(askId, uid))
    .get();
  const found = parse(snapshot);
  return found?.responderId === uid ? responseView(found) : null;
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

/**
 * Every response to one Project's asks, for its owners and co-owners. A
 * collaborator is refused: edit rights are not a seat at what comes in.
 */
export async function listProjectResponses(
  actorId: string,
  reference: ProjectReference,
  options: Options = {},
): Promise<ResponseView[]> {
  const db = options.db ?? adminDb;
  await db.runTransaction((transaction) =>
    requireProjectAccess(transaction, reference, actorId, "edit", db),
  );
  return (await onProject(reference, db))
    .filter((exchange) => responseStatus(exchange) !== "withdrawn")
    .map(responseView);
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
  const coOwned = await db
    .collectionGroup("projects")
    .where("coOwnerIds", "array-contains", uid)
    .get();
  const projects = coOwned.docs.flatMap((doc) => {
    const ownerId = doc.ref.parent.parent?.id;
    return ownerId ? [{ ownerId, projectId: doc.id }] : [];
  });
  const own = await records(db)
    .where("ownerId", "==", uid)
    .limit(LIST_LIMIT)
    .get();
  const shared = await Promise.all(
    projects.map((reference) => onProject(reference, db)),
  );
  return recent(
    [...own.docs.flatMap((doc) => parse(doc) ?? []), ...shared.flat()].filter(
      (exchange) => responseStatus(exchange) !== "withdrawn",
    ),
  );
}
