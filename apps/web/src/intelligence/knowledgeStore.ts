import "server-only";

import type { Firestore } from "firebase-admin/firestore";

import { stateHash } from "./identity";
import {
  journalStateSchema,
  reconcileProjection,
  type ProjectionRun,
} from "./journal";
import { fromPublishedBuffalo } from "./sources";

import { calendarDay } from "@/building/calendar";
import { readPublishedBuffalo } from "@/composition/publicReads";
import { adminDb } from "@/services/firebaseAdmin";

export function createKnowledgeStore(database: Firestore = adminDb) {
  const states = database.collection("intelligenceSourceState");
  return {
    async record(run: ProjectionRun, dryRun = true) {
      const ref = states.doc(stateHash(run.sourceId));
      return database.runTransaction(async (transaction) => {
        const prior = await transaction.get(ref);
        const previous = prior.exists
          ? journalStateSchema.parse(prior.data())
          : null;
        const result = reconcileProjection(previous, run);
        if (!dryRun && !result.replay) {
          if (
            Buffer.byteLength(JSON.stringify(result.state)) > 700_000 ||
            Buffer.byteLength(JSON.stringify(result.changes)) > 700_000
          ) {
            throw new Error("Journal document exceeds bounded capacity");
          }
          transaction.set(ref, result.state);
          transaction.set(ref.collection("runs").doc(stateHash(run.runId)), {
            sourceId: run.sourceId,
            runId: run.runId,
            projectedAt: run.projectedAt,
            revision: result.state.revision,
            stateHash: result.state.runHash,
            status: run.status,
            changes: result.changes,
            // A TTL field is supplied, but TTL must be enabled separately before promising expiry.
            expiresAt: new Date(Date.parse(run.projectedAt) + 180 * 86400000),
          });
        }
        return {
          sourceId: run.sourceId,
          revision: result.state.revision,
          changes: result.changes.length,
          status: run.status,
          dryRun,
          replay: result.replay,
        };
      });
    },
    async health() {
      const snapshot = await states.orderBy("__name__").limit(101).get();
      const sources = snapshot.docs.slice(0, 100).map((document) => {
        const state = journalStateSchema.parse(document.data());
        return {
          sourceId: state.sourceId,
          projectedAt: state.projectedAt,
          status: state.status,
          revision: state.revision,
          count: state.records.length,
        };
      });
      return { sources, truncated: snapshot.docs.length > 100 };
    },
    async changes(sourceId: string, before?: string) {
      let query = states
        .doc(stateHash(sourceId))
        .collection("runs")
        .orderBy("projectedAt", "desc")
        .limit(21);
      if (before) {
        query = query.startAfter(before);
      }
      const snapshot = await query.get();
      const records = snapshot.docs
        .slice(0, 20)
        .map((document) => document.data());
      return {
        records,
        nextCursor:
          snapshot.docs.length > 20
            ? (records.at(-1)?.["projectedAt"] as string)
            : null,
        meaning:
          "Changes in the published index, not proof of source closures, new demand, or cancellations. Historical private content is never retained here.",
      };
    },
  };
}
/** Incremental identity/version comparison over the existing Jobs and Events pipeline. */
export async function refreshKnowledge(
  dryRun: boolean,
  now: Date = new Date(),
) {
  const store = createKnowledgeStore();
  const records = fromPublishedBuffalo(readPublishedBuffalo(calendarDay(now)));
  const groups = new Map<string, typeof records>();
  for (const record of records) {
    const sourceId = record.evidence[0]!.sourceId;
    groups.set(sourceId, [...(groups.get(sourceId) ?? []), record]);
  }
  const prior = await store.health();
  // Sources disappearing from the public projection become empty complete projections,
  // not claims that the upstream source disappeared or that its listings closed.
  for (const source of prior.sources) {
    if (!groups.has(source.sourceId)) {
      groups.set(source.sourceId, []);
    }
  }
  const results = [];
  for (const [sourceId, sourceRecords] of [...groups.entries()].slice(0, 100)) {
    results.push(
      await store.record(
        {
          sourceId,
          runId: stateHash([sourceId, now.toISOString()]),
          projectedAt: now.toISOString(),
          status: "complete",
          records: sourceRecords,
        },
        dryRun,
      ),
    );
  }
  return {
    dryRun,
    projectedAt: now.toISOString(),
    sources: results,
    truncated: groups.size > 100 || prior.truncated,
  };
}
