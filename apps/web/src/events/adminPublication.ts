import type { Firestore, Transaction } from "firebase-admin/firestore";
import { z } from "zod";

import { EventSourceRecordSchema, type EventSourceRecord } from "./schema";

export const EVENT_RECORDS_COLLECTION = "eventRecords";

export const StoredEventRecordSchema = z.object({
  record: EventSourceRecordSchema,
  updatedBy: z.string().min(1),
  updatedAt: z.iso.datetime(),
});

export function canUseAdminEventId(
  id: string,
  ownedRecords: readonly Pick<EventSourceRecord, "id">[],
  publishedIds: ReadonlySet<string>,
): boolean {
  return (
    ownedRecords.some((record) => record.id === id) || !publishedIds.has(id)
  );
}

/** The caller completes its transaction's reads before staging this write. */
export function writeAdminEventRecord(
  transaction: Transaction,
  db: Firestore,
  record: EventSourceRecord,
  updatedBy: string,
  now: Date,
): EventSourceRecord {
  const stored = StoredEventRecordSchema.parse({
    record,
    updatedBy,
    updatedAt: now.toISOString(),
  });
  transaction.set(
    db.collection(EVENT_RECORDS_COLLECTION).doc(stored.record.id),
    stored,
  );
  return stored.record;
}
