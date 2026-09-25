import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import type { EventFeed } from "./feeds";
import { EventSourceRecordSchema, type EventSourceRecord } from "./schema";
import {
  EventSourceSubmissionSchema,
  type EventSourceSubmission,
} from "./sourceContracts";

/**
 * Firestore-backed event data: organizer-submitted sources awaiting or past
 * review, and one-off events written through the admin form. The daily
 * refresh reads approved sources and admin events from here.
 */
export const EVENT_SOURCES_COLLECTION = "eventSources";
export const EVENT_RECORDS_COLLECTION = "eventRecords";

const StoredEventRecordSchema = z.object({
  record: EventSourceRecordSchema,
  updatedBy: z.string().min(1),
  updatedAt: z.iso.datetime(),
});

export type EventSourceStoreErrorCode = "not_found" | "conflict";

export class EventSourceStoreError extends Error {
  readonly code: EventSourceStoreErrorCode;

  constructor(code: EventSourceStoreErrorCode, message: string) {
    super(message);
    this.name = "EventSourceStoreError";
    this.code = code;
  }
}

export interface EventSourceStore {
  /** Creates or replaces a non-approved submission with the same feed id. */
  submit(submission: EventSourceSubmission): Promise<EventSourceSubmission>;
  listForOrganization(organizationId: string): Promise<EventSourceSubmission[]>;
  listPending(): Promise<EventSourceSubmission[]>;
  review(input: {
    id: string;
    decision: "approve" | "reject";
    reviewerId: string;
    reason: string;
    now: Date;
  }): Promise<EventSourceSubmission>;
  listApprovedFeeds(): Promise<EventFeed[]>;
  listEventRecords(): Promise<EventSourceRecord[]>;
  saveEventRecord(
    record: EventSourceRecord,
    updatedBy: string,
    now: Date,
  ): Promise<EventSourceRecord>;
  deleteEventRecord(id: string): Promise<void>;
}

function byCreatedAt(
  left: EventSourceSubmission,
  right: EventSourceSubmission,
): number {
  return left.createdAt.localeCompare(right.createdAt);
}

export function createEventSourceStore(db: Firestore): EventSourceStore {
  // Resolved per call so constructing the store never touches credentials.
  const sources = () => db.collection(EVENT_SOURCES_COLLECTION);
  const records = () => db.collection(EVENT_RECORDS_COLLECTION);
  const submissions = async (
    field: "organizationId" | "status",
    value: string,
  ) =>
    (await sources().where(field, "==", value).get()).docs
      .map((doc) => EventSourceSubmissionSchema.parse(doc.data()))
      .sort(byCreatedAt);

  return {
    async submit(submission) {
      const parsed = EventSourceSubmissionSchema.parse(submission);
      const ref = sources().doc(parsed.feed.id);
      return db.runTransaction(async (transaction) => {
        const existing = await transaction.get(ref);
        if (existing.exists) {
          const previous = EventSourceSubmissionSchema.parse(existing.data());
          if (previous.status === "approved") {
            throw new EventSourceStoreError(
              "conflict",
              "This link is already an approved source.",
            );
          }
          parsed.createdAt = previous.createdAt;
        }
        transaction.set(ref, parsed);
        return parsed;
      });
    },
    listForOrganization: (organizationId) =>
      submissions("organizationId", organizationId),
    listPending: () => submissions("status", "pending"),
    async review({ id, decision, reviewerId, reason, now }) {
      const ref = sources().doc(id);
      return db.runTransaction(async (transaction) => {
        const snapshot = await transaction.get(ref);
        if (!snapshot.exists) {
          throw new EventSourceStoreError("not_found", "Source not found.");
        }
        const current = EventSourceSubmissionSchema.parse(snapshot.data());
        if (current.status !== "pending") {
          throw new EventSourceStoreError(
            "conflict",
            `This source was already ${current.status}.`,
          );
        }
        const at = now.toISOString();
        const reviewed = EventSourceSubmissionSchema.parse({
          ...current,
          status: decision === "approve" ? "approved" : "rejected",
          updatedAt: at,
          reviewedAt: at,
          reviewedBy: reviewerId,
          reviewReason: reason,
        });
        transaction.set(ref, reviewed);
        return reviewed;
      });
    },
    async listApprovedFeeds() {
      return (await submissions("status", "approved")).map((item) => item.feed);
    },
    async listEventRecords() {
      return (await records().get()).docs
        .map((doc) => StoredEventRecordSchema.parse(doc.data()).record)
        .sort((left, right) => left.id.localeCompare(right.id));
    },
    async saveEventRecord(record, updatedBy, now) {
      const stored = StoredEventRecordSchema.parse({
        record,
        updatedBy,
        updatedAt: now.toISOString(),
      });
      await records().doc(stored.record.id).set(stored);
      return stored.record;
    },
    async deleteEventRecord(id) {
      await records().doc(id).delete();
    },
  };
}
