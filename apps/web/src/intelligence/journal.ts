import { z } from "zod";

import { kindSchema, type IntelligenceRecord } from "./contracts";
import { stateHash } from "./identity";

const pointerSchema = z
  .object({
    id: z.string(),
    domainId: z.string(),
    kind: kindSchema,
    version: z.string(),
    sourceObservedAt: z.string().datetime().nullable(),
  })
  .strict();
export const journalStateSchema = z
  .object({
    sourceId: z.string().min(1).max(240),
    revision: z.number().int().min(1),
    projectedAt: z.string().datetime(),
    runId: z.string(),
    runHash: z.string(),
    status: z.enum(["complete", "partial", "failed"]),
    records: z.array(pointerSchema).max(5000),
  })
  .strict();
export type JournalState = z.infer<typeof journalStateSchema>;
export interface ProjectionRun {
  readonly sourceId: string;
  readonly runId: string;
  readonly projectedAt: string;
  readonly status: "complete" | "partial" | "failed";
  readonly records: readonly IntelligenceRecord[];
}
export interface ProjectionChange {
  readonly recordId: string;
  readonly domainId: string;
  readonly kind: IntelligenceRecord["kind"];
  readonly type:
    | "entered_projection"
    | "changed_projection"
    | "left_projection";
  readonly beforeVersion: string | null;
  readonly afterVersion: string | null;
}
/** Journal public index changes, not assertions that a source closed a job or canceled an event. */
export function reconcileProjection(
  previous: JournalState | null,
  run: ProjectionRun,
) {
  if (
    !run.sourceId ||
    !run.runId ||
    !Number.isFinite(Date.parse(run.projectedAt))
  ) {
    throw new Error("Invalid projection run");
  }
  if (run.records.length > 5000) {
    throw new Error(
      "Source projection exceeds this journal's bounded capacity",
    );
  }
  if (run.status === "failed" && run.records.length) {
    throw new Error("A failed run cannot introduce records");
  }
  const pointers = run.records
    .map((record) => {
      if (
        record.requiresRevalidation ||
        !["job", "event"].includes(record.kind)
      ) {
        throw new Error(
          "Owner-controlled records must not be copied into the source journal",
        );
      }
      const evidence = record.evidence.find(
        (item) => item.sourceId === run.sourceId,
      );
      if (!evidence) {
        throw new Error("Record does not belong to this source");
      }
      return {
        id: record.id,
        domainId: record.domainId,
        kind: record.kind,
        version: record.version,
        sourceObservedAt: evidence.observedAt,
      };
    })
    .sort((a, b) => a.id.localeCompare(b.id));
  if (new Set(pointers.map((item) => item.id)).size !== pointers.length) {
    throw new Error("Duplicate canonical identity in source run");
  }
  const hash = stateHash({
    sourceId: run.sourceId,
    projectedAt: run.projectedAt,
    status: run.status,
    pointers,
  });
  if (previous) {
    if (previous.sourceId !== run.sourceId) {
      throw new Error("Cannot reconcile different source identities");
    }
    if (previous.runId === run.runId) {
      if (previous.runHash !== hash) {
        throw new Error(
          "A run identifier cannot be reused with different data",
        );
      }
      return {
        state: previous,
        changes: [] as ProjectionChange[],
        replay: true,
      };
    }
    if (Date.parse(run.projectedAt) <= Date.parse(previous.projectedAt)) {
      throw new Error("Stale projection run");
    }
  }
  const before = new Map(
    previous?.records.map((record) => [record.id, record]) ?? [],
  );
  const after =
    run.status === "complete"
      ? new Map<string, z.infer<typeof pointerSchema>>()
      : new Map(before);
  const changes: ProjectionChange[] = [];
  for (const record of pointers) {
    const old = before.get(record.id);
    after.set(record.id, record);
    if (!old || old.version !== record.version) {
      changes.push({
        recordId: record.id,
        domainId: record.domainId,
        kind: record.kind,
        type: old ? "changed_projection" : "entered_projection",
        beforeVersion: old?.version ?? null,
        afterVersion: record.version,
      });
    }
  }
  if (run.status === "complete") {
    for (const record of before.values()) {
      if (!after.has(record.id)) {
        changes.push({
          recordId: record.id,
          domainId: record.domainId,
          kind: record.kind,
          type: "left_projection",
          beforeVersion: record.version,
          afterVersion: null,
        });
      }
    }
  }
  const state = journalStateSchema.parse({
    sourceId: run.sourceId,
    revision: (previous?.revision ?? 0) + 1,
    projectedAt: run.projectedAt,
    runId: run.runId,
    runHash: hash,
    status: run.status,
    records: [...after.values()].sort((a, b) => a.id.localeCompare(b.id)),
  });
  return { state, changes, replay: false };
}
