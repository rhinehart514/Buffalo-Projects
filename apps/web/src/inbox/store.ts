import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import {
  InboxMessageSchema,
  type InboxCandidate,
  type InboxMessage,
} from "./contracts";

import { writeAdminEventRecord } from "@/events/adminPublication";
import type { EventSourceRecord } from "@/events/schema";

/**
 * Server-only Firestore persistence for Buffalo Inbox. Messages hold their
 * drafted candidates, so one transaction decides a candidate and the
 * message's status together. Raw content is purged after contentExpiresAt;
 * candidates and their quotes stay as the review record.
 */
export const INBOX_MESSAGES_COLLECTION = "inboxMessages";
export const INBOX_OPT_OUTS_COLLECTION = "inboxOptOuts";

const OptOutSchema = z.strictObject({
  routeKey: z.string().min(1),
  reason: z.string().min(1),
  createdBy: z.string().min(1),
  createdAt: z.iso.datetime(),
});

export type InboxStoreErrorCode = "not_found" | "conflict";

export class InboxStoreError extends Error {
  readonly code: InboxStoreErrorCode;

  constructor(code: InboxStoreErrorCode, message: string) {
    super(message);
    this.name = "InboxStoreError";
    this.code = code;
  }
}

export interface InboxStore {
  exists(id: string): Promise<boolean>;
  /** Creates the message; false when one with this id already exists. */
  create(message: InboxMessage): Promise<boolean>;
  get(id: string): Promise<InboxMessage | null>;
  listOpen(): Promise<InboxMessage[]>;
  /** Applies `change` to the stored message inside one transaction. */
  update(
    id: string,
    change: (message: InboxMessage) => InboxMessage,
  ): Promise<InboxMessage>;
  approve(input: {
    messageId: string;
    candidateId: string;
    record: EventSourceRecord;
    reviewerId: string;
    reason: string;
    now: Date;
  }): Promise<InboxMessage>;
  isOptedOut(routeKey: string): Promise<boolean>;
  optOut(input: {
    routeKey: string;
    reason: string;
    createdBy: string;
    now: Date;
  }): Promise<void>;
  /** Clears content and a find's note past expiry; returns how many messages it purged. */
  purgeExpiredContent(now: Date): Promise<number>;
}

function optOutId(routeKey: string): string {
  return routeKey.replace(/[^a-zA-Z0-9_-]/g, "_");
}

/** Text still held for review that isn't a quote: the content, a find's note. */
function holdsContent({ content, route }: InboxMessage): boolean {
  return content !== null || (route.kind === "find" && route.note !== null);
}

export function decideCandidate(
  message: InboxMessage,
  candidateId: string,
  decision: Pick<
    InboxCandidate,
    "status" | "reviewedAt" | "reviewedBy" | "reviewReason"
  > & { record?: InboxCandidate["record"] },
): InboxMessage {
  const current = message.candidates.find((item) => item.id === candidateId);
  if (!current) {
    throw new InboxStoreError("not_found", "Candidate not found.");
  }
  if (current.status !== "pending") {
    throw new InboxStoreError(
      "conflict",
      `This event was already ${current.status}.`,
    );
  }
  const candidates = message.candidates.map((item) =>
    item.id === candidateId
      ? {
          ...item,
          record: decision.record ?? item.record,
          status: decision.status,
          reviewedAt: decision.reviewedAt,
          reviewedBy: decision.reviewedBy,
          reviewReason: decision.reviewReason,
        }
      : item,
  );
  return {
    ...message,
    candidates,
    status: candidates.every((item) => item.status !== "pending")
      ? "closed"
      : message.status,
    updatedAt: decision.reviewedAt ?? message.updatedAt,
  };
}

export function createInboxStore(db: Firestore): InboxStore {
  const messages = () => db.collection(INBOX_MESSAGES_COLLECTION);
  const optOuts = () => db.collection(INBOX_OPT_OUTS_COLLECTION);
  const byStatus = async (status: InboxMessage["status"]) =>
    (await messages().where("status", "==", status).get()).docs.map((doc) =>
      InboxMessageSchema.parse(doc.data()),
    );

  return {
    async exists(id) {
      return (await messages().doc(id).get()).exists;
    },
    async create(message) {
      const parsed = InboxMessageSchema.parse(message);
      const ref = messages().doc(parsed.id);
      return db.runTransaction(async (transaction) => {
        if ((await transaction.get(ref)).exists) {
          return false;
        }
        transaction.create(ref, parsed);
        return true;
      });
    },
    async get(id) {
      const snapshot = await messages().doc(id).get();
      return snapshot.exists ? InboxMessageSchema.parse(snapshot.data()) : null;
    },
    async listOpen() {
      const [pending, review] = await Promise.all([
        byStatus("pending_extraction"),
        byStatus("in_review"),
      ]);
      return [...pending, ...review].sort((left, right) =>
        right.receivedAt.localeCompare(left.receivedAt),
      );
    },
    async update(id, change) {
      const ref = messages().doc(id);
      return db.runTransaction(async (transaction) => {
        const snapshot = await transaction.get(ref);
        if (!snapshot.exists) {
          throw new InboxStoreError("not_found", "Message not found.");
        }
        const next = InboxMessageSchema.parse(
          change(InboxMessageSchema.parse(snapshot.data())),
        );
        transaction.set(ref, next);
        return next;
      });
    },
    async approve(input) {
      const ref = messages().doc(input.messageId);
      return db.runTransaction(async (transaction) => {
        const snapshot = await transaction.get(ref);
        if (!snapshot.exists) {
          throw new InboxStoreError("not_found", "Message not found.");
        }
        const next = InboxMessageSchema.parse(
          decideCandidate(
            InboxMessageSchema.parse(snapshot.data()),
            input.candidateId,
            {
              status: "approved",
              record: input.record,
              reviewedBy: input.reviewerId,
              reviewedAt: input.now.toISOString(),
              reviewReason: input.reason,
            },
          ),
        );
        writeAdminEventRecord(
          transaction,
          db,
          input.record,
          input.reviewerId,
          input.now,
        );
        transaction.set(ref, next);
        return next;
      });
    },
    async isOptedOut(routeKey) {
      return (await optOuts().doc(optOutId(routeKey)).get()).exists;
    },
    async optOut({ routeKey, reason, createdBy, now }) {
      await optOuts()
        .doc(optOutId(routeKey))
        .set(
          OptOutSchema.parse({
            routeKey,
            reason,
            createdBy,
            createdAt: now.toISOString(),
          }),
        );
    },
    async purgeExpiredContent(now) {
      const at = now.toISOString();
      const all = [
        ...(await byStatus("pending_extraction")),
        ...(await byStatus("in_review")),
        ...(await byStatus("closed")),
      ].filter(
        (message) => holdsContent(message) && message.contentExpiresAt <= at,
      );
      let purged = 0;
      for (const message of all) {
        const ref = messages().doc(message.id);
        const changed = await db.runTransaction(async (transaction) => {
          const snapshot = await transaction.get(ref);
          if (!snapshot.exists) {
            return false;
          }
          const current = InboxMessageSchema.parse(snapshot.data());
          if (!holdsContent(current) || current.contentExpiresAt > at) {
            return false;
          }
          transaction.update(ref, {
            content: null,
            route:
              current.route.kind === "find"
                ? { ...current.route, note: null }
                : current.route,
            updatedAt: at,
          });
          return true;
        });
        if (changed) {
          purged++;
        }
      }
      return purged;
    },
  };
}
