import "server-only";

import type { OwnedRecord } from "@buffalo/schema";
import type { Firestore, Transaction } from "firebase-admin/firestore";
import type { z } from "zod";

import { isBuilderAccountDisabled } from "@/domain/builderStatus";
import {
  BuildConflict,
  BuildForbidden,
  BuildInvalid,
} from "@/lib/operationErrors";
import { adminDb } from "@/services/firebaseAdmin";

/** Collection access stays lazy so importing a route never requires service credentials. */
export function createOwnedStore<T extends OwnedRecord>(
  collection: string,
  schema: z.ZodType<T>,
  database: Firestore = adminDb,
) {
  const records = () => database.collection(collection);
  return {
    async get(id: string): Promise<T | null> {
      const document = await records().doc(id).get();
      if (!document.exists) {
        return null;
      }
      const parsed = schema.safeParse(document.data());
      return parsed.success && parsed.data.id === document.id
        ? parsed.data
        : null;
    },
    async listOwner(ownerId: string): Promise<T[]> {
      const snapshot = await records()
        .where("ownerId", "==", ownerId)
        .limit(100)
        .get();
      return snapshot.docs.flatMap((document) => {
        const parsed = schema.safeParse(document.data());
        return parsed.success &&
          parsed.data.id === document.id &&
          parsed.data.ownerId === ownerId
          ? [parsed.data]
          : [];
      });
    },
    async mutate(
      id: string,
      actorId: string,
      expectedRevision: number,
      update: (current: T | null, transaction: Transaction) => T | Promise<T>,
    ): Promise<T> {
      return database.runTransaction(async (transaction) => {
        const [document, actor] = await Promise.all([
          transaction.get(records().doc(id)),
          transaction.get(database.collection("builders").doc(actorId)),
        ]);
        if (!actor.exists || isBuilderAccountDisabled(actor.data() ?? {})) {
          throw new BuildForbidden("Account is unavailable");
        }
        const current = document.exists ? schema.parse(document.data()) : null;
        if (current && (current.id !== id || current.ownerId !== actorId)) {
          throw new BuildForbidden("Record is unavailable");
        }
        if ((current?.revision ?? 0) !== expectedRevision) {
          throw new BuildConflict(
            "This record changed. Reload before editing.",
          );
        }
        const next = schema.parse(await update(current, transaction));
        if (
          next.id !== id ||
          next.ownerId !== actorId ||
          next.revision !== expectedRevision + 1 ||
          (current && next.createdAt !== current.createdAt)
        ) {
          throw new BuildInvalid("Record identity cannot change");
        }
        transaction.set(records().doc(id), next);
        return next;
      });
    },
  };
}

export function createPublishedStore<
  T extends OwnedRecord & { publication: "draft" | "published" | "withdrawn" },
>(collection: string, schema: z.ZodType<T>, database: Firestore = adminDb) {
  const records = () => database.collection(collection);
  return {
    ...createOwnedStore(collection, schema, database),
    async listPublished(
      after: string | null = null,
    ): Promise<{ records: T[]; nextCursor: string | null }> {
      let query = records()
        .where("publication", "==", "published")
        .orderBy("__name__")
        .limit(51);
      if (after) {
        query = query.startAfter(after);
      }
      const snapshot = await query.get();
      const page = snapshot.docs.slice(0, 50);
      return {
        records: page.flatMap((document) => {
          const parsed = schema.safeParse(document.data());
          return parsed.success && parsed.data.id === document.id
            ? [parsed.data]
            : [];
        }),
        nextCursor:
          snapshot.docs.length > 50 ? (page.at(-1)?.id ?? null) : null,
      };
    },
  };
}
