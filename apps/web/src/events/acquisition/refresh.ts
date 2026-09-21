import { createHash } from "node:crypto";

import {
  collectedEventsArtifactSchema,
  type CollectedEvent,
  type CollectedEventsArtifact,
  type EventCollectionResult,
  type EventChange,
} from "./contracts";

function fingerprint(record: CollectedEvent): string {
  const { sourceObservedAt: _observedAt, ...facts } = record;
  return createHash("sha256").update(JSON.stringify(facts)).digest("hex");
}

export function refreshCollectedEvents(
  previous: CollectedEventsArtifact,
  results: readonly EventCollectionResult[],
  generatedAt: string,
): CollectedEventsArtifact {
  collectedEventsArtifactSchema.parse(previous);
  const observations = new Map(
    previous.observations.map((observation) => [
      observation.record.id,
      observation,
    ]),
  );
  const changes = [...previous.changes];
  const runs = new Map(previous.sourceRuns.map((run) => [run.sourceId, run]));
  const seenSources = new Set<string>();
  for (const result of results) {
    if (seenSources.has(result.config.id)) {
      throw new Error("A source may run only once per refresh");
    }
    seenSources.add(result.config.id);
    if (previous.generatedAt && result.observedAt < previous.generatedAt) {
      throw new Error("An older observation cannot overwrite a newer snapshot");
    }
    const prior = previous.observations.filter(
      (observation) => observation.sourceId === result.config.id,
    );
    const seen = new Set(result.events.map((event) => event.record.id));
    const recordChange = (
      kind: EventChange["kind"],
      before: CollectedEvent | null,
      after: CollectedEvent | null,
    ) => {
      const eventId = after?.id ?? before?.id;
      if (!eventId) {
        throw new Error("A change needs a subject");
      }
      const id = createHash("sha256")
        .update(
          JSON.stringify([
            result.config.id,
            eventId,
            kind,
            result.observedAt,
            after ? fingerprint(after) : null,
          ]),
        )
        .digest("hex");
      if (!changes.some((change) => change.id === id)) {
        changes.push({
          id,
          sourceId: result.config.id,
          eventId,
          kind,
          observedAt: result.observedAt,
          before,
          after,
        });
      }
    };
    for (const event of result.events) {
      const existing = observations.get(event.record.id);
      if (existing && existing.sourceId !== result.config.id) {
        throw new Error("Source identity collision");
      }
      if (!existing) {
        recordChange(
          event.record.status === "cancelled" ? "cancelled" : "appeared",
          null,
          event.record,
        );
      } else if (fingerprint(existing.record) !== fingerprint(event.record)) {
        recordChange(
          event.record.status === "cancelled" ? "cancelled" : "updated",
          existing.record,
          event.record,
        );
      }
      observations.set(event.record.id, {
        sourceId: result.config.id,
        externalId: event.externalId,
        firstSeenAt: existing?.firstSeenAt ?? result.observedAt,
        lastSeenAt: result.observedAt,
        record: event.record,
      });
    }
    const mayRemove =
      result.complete &&
      result.errors.length === 0 &&
      (result.events.length > 0 || result.config.allowEmptyComplete);
    const missing = prior.filter(
      (observation) => !seen.has(observation.record.id),
    );
    if (mayRemove) {
      for (const observation of missing) {
        recordChange("left-source", observation.record, null);
        observations.delete(observation.record.id);
      }
    }
    const failed = result.errors.length > 0 && result.events.length === 0;
    runs.set(result.config.id, {
      sourceId: result.config.id,
      organization: result.config.organization,
      attemptedAt: result.observedAt,
      lastSuccessfulAt: failed
        ? (runs.get(result.config.id)?.lastSuccessfulAt ?? null)
        : result.observedAt,
      status: failed
        ? prior.length > 0
          ? "retained"
          : "failed"
        : result.errors.length > 0
          ? "partial"
          : "healthy",
      observed: result.events.length,
      retained: mayRemove ? 0 : missing.length,
      complete: mayRemove,
      errors: [...result.errors],
    });
  }
  return collectedEventsArtifactSchema.parse({
    schemaVersion: 1,
    generatedAt,
    observations: [...observations.values()].sort((left, right) =>
      left.record.id.localeCompare(right.record.id),
    ),
    sourceRuns: [...runs.values()].sort((left, right) =>
      left.sourceId.localeCompare(right.sourceId),
    ),
    changes: changes.sort(
      (left, right) =>
        left.observedAt.localeCompare(right.observedAt) ||
        left.id.localeCompare(right.id),
    ),
  });
}
