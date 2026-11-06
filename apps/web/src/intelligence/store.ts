import "server-only";

import { recordIdSchema } from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";

import { emptyWorkspace } from "./workspace";
import { WORKSPACE_LIMITS } from "./workspaceContracts";
import {
  workspaceSchema,
  type IntelligenceWorkspace,
} from "./workspaceContracts";

import { isBuilderAccountDisabled } from "@/domain/builderStatus";
import {
  BuildConflict,
  BuildForbidden,
  BuildInvalid,
} from "@/lib/operationErrors";
import { adminDb } from "@/services/firebaseAdmin";

export interface IntelligenceStore {
  read(ownerId: string): Promise<IntelligenceWorkspace>;
  update(
    ownerId: string,
    expectedRevision: number,
    transform: (current: IntelligenceWorkspace) => IntelligenceWorkspace,
    replay?: (current: IntelligenceWorkspace) => boolean,
  ): Promise<IntelligenceWorkspace>;
  defer(ownerId: string, until: Date): Promise<void>;
  due(now: Date, limit: number): Promise<string[]>;
}
export function createIntelligenceStore(
  database: Firestore = adminDb,
  clock: () => Date = () => new Date(),
): IntelligenceStore {
  const owner = (ownerId: string) =>
    database.collection("builders").doc(recordIdSchema.parse(ownerId));
  const ref = (ownerId: string) =>
    owner(ownerId).collection("intelligenceWorkspaces").doc("state");
  return {
    async read(ownerId) {
      return database.runTransaction(async (transaction) => {
        const [account, snapshot] = await Promise.all([
          transaction.get(owner(ownerId)),
          transaction.get(ref(ownerId)),
        ]);
        if (!account.exists || isBuilderAccountDisabled(account.data() ?? {})) {
          throw new BuildForbidden();
        }
        const value = snapshot.exists
          ? workspaceSchema.parse(snapshot.data())
          : emptyWorkspace(ownerId, clock());
        if (value.ownerId !== ownerId) {
          throw new BuildForbidden();
        }
        return value;
      });
    },
    async update(ownerId, expectedRevision, transform, replay) {
      return database.runTransaction(async (transaction) => {
        const [account, snapshot] = await Promise.all([
          transaction.get(owner(ownerId)),
          transaction.get(ref(ownerId)),
        ]);
        if (!account.exists || isBuilderAccountDisabled(account.data() ?? {})) {
          throw new BuildForbidden();
        }
        const current = snapshot.exists
          ? workspaceSchema.parse(snapshot.data())
          : emptyWorkspace(ownerId, clock());
        if (current.ownerId !== ownerId) {
          throw new BuildForbidden();
        }
        if (replay?.(current)) {
          return current;
        }
        if (current.revision !== expectedRevision) {
          throw new BuildConflict();
        }
        const next = workspaceSchema.parse(transform(current));
        if (
          next.ownerId !== ownerId ||
          (next.revision !== current.revision + 1 &&
            JSON.stringify(next) !== JSON.stringify(current))
        ) {
          throw new BuildForbidden();
        }
        if (Buffer.byteLength(JSON.stringify(next)) > 700_000) {
          throw new BuildInvalid(
            "Your saved context exceeds the storage limit. Remove old intentions or clear history.",
          );
        }
        transaction.set(ref(ownerId), next);
        return next;
      });
    },
    async defer(ownerId, until) {
      const reference = ref(ownerId);
      await database.runTransaction(async (transaction) => {
        const snapshot = await transaction.get(reference);
        if (!snapshot.exists) {
          return;
        }
        const state = workspaceSchema.parse(snapshot.data());
        if (state.ownerId !== ownerId) {
          throw new BuildForbidden();
        }
        // Operational scheduling only. Never recreate deleted private state.
        if (state.nextDueAt < until.toISOString()) {
          transaction.update(reference, { nextDueAt: until.toISOString() });
        }
      });
    },
    async due(now, limit) {
      const snapshot = await database
        .collectionGroup("intelligenceWorkspaces")
        .where("nextDueAt", "<=", now.toISOString())
        .orderBy("nextDueAt")
        .limit(Math.max(1, Math.min(limit, WORKSPACE_LIMITS.dueWatches)))
        .get();
      return snapshot.docs.flatMap((document) => {
        const parts = document.ref.path.split("/");
        const parsed = workspaceSchema.safeParse(document.data());
        return parts.length === 4 &&
          parts[0] === "builders" &&
          parts[2] === "intelligenceWorkspaces" &&
          parts[3] === "state" &&
          parsed.success &&
          parsed.data.ownerId === parts[1]
          ? [parsed.data.ownerId]
          : [];
      });
    },
  };
}
