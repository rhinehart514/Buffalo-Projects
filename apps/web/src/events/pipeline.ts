import type { EventSourceRecord } from "@/data/buffalo-events";
import {
  canonicalIdentityKey,
  organizationIdentity,
  placeIdentity,
  PUBLIC_IDENTITY_REGISTRY,
  sourceIdentity,
  type OrganizationIdentity,
  type PlaceIdentity,
  type PublicIdentityRegistry,
  type SourceIdentity,
} from "@/publicData/identity";
import {
  validateSourceLedgerRuns,
  type SourceLedgerRun,
} from "@/publicData/sourceLedger";

export interface PublishedEvent extends EventSourceRecord {
  checkedAt: string;
  occurrenceDates: readonly string[];
  seriesId: string;
  source: SourceIdentity;
  organization: OrganizationIdentity;
  place: PlaceIdentity | null;
}

export interface EventsSnapshotCoverage {
  inputRecordCount: number;
  publishedEventCount: number;
  quarantinedRecordCount: number;
  inactiveRecordCount: number;
  sourceCount: number;
  healthySourceCount: number;
  partialSourceCount: number;
  failedSourceCount: number;
  organizationCount: number;
  placeCount: number;
}

export interface PublishedEventsSnapshot {
  schemaVersion: 1;
  generatedAt: string;
  events: PublishedEvent[];
  coverage: EventsSnapshotCoverage;
  sourceRuns: SourceLedgerRun[];
}

function required(value: string, label: string): string {
  const normalized = value.trim();
  if (!normalized) {
    throw new Error(`Event source record requires ${label}`);
  }
  return normalized;
}

function occurrenceDates(value: string): string[] {
  return [
    ...new Set(
      [...value.matchAll(/\b\d{4}-\d{2}-\d{2}\b/g)]
        .map(([date]) => date)
        .filter((day) => {
          const parsed = new Date(`${day}T00:00:00.000Z`);
          return (
            Number.isFinite(parsed.getTime()) &&
            parsed.toISOString().slice(0, 10) === day
          );
        }),
    ),
  ].sort();
}

function eventSeriesId(record: EventSourceRecord): string {
  if (record.sourceSeriesId) {
    return record.sourceSeriesId;
  }
  if (
    record.eventFamily === "WNY Venture Association" &&
    /company presentation forums?/i.test(record.name)
  ) {
    return "wnyva-company-presentation-forum";
  }
  if (record.eventFamily === "Infosec 716" && /\bmeetup\b/i.test(record.name)) {
    return "infosec-716-meetup";
  }
  if (/campus connect happy hour/i.test(record.name)) {
    return "bnmc-campus-connect-happy-hour";
  }
  return (
    canonicalIdentityKey(record.eventFamily || record.name).replace(
      /\s+/g,
      "-",
    ) || record.id
  );
}

function eventPlace(
  venue: string,
  sourceId: string,
  registry: PublicIdentityRegistry,
): PlaceIdentity | null {
  const label = venue.trim();
  if (
    !label ||
    /\b(?:online|virtual|zoom)\b/i.test(label) ||
    /shared with registered participants/i.test(label)
  ) {
    return null;
  }
  return placeIdentity(label, { sourceId }, registry);
}

export function normalizeEventRecord(
  record: EventSourceRecord,
  checkedAt: string,
  registry: PublicIdentityRegistry = PUBLIC_IDENTITY_REGISTRY,
): PublishedEvent {
  const observedAt = record.sourceObservedAt ?? checkedAt;
  if (Number.isNaN(new Date(observedAt).getTime())) {
    throw new Error("Event source record requires a valid checkedAt timestamp");
  }
  const id = required(record.id, "a stable id");
  const host = required(record.host, "a source owner");
  const sourceUrl = required(record.sourceUrl, "an official source URL");
  const dates = occurrenceDates(record.dateOrCadence);
  const source = sourceIdentity(
    host,
    record.collectorSourceUrl ?? sourceUrl,
    registry,
  );
  return {
    ...record,
    id,
    name: required(record.name, "a name"),
    host,
    sourceUrl,
    checkedAt: observedAt,
    occurrenceDates: dates,
    seriesId: eventSeriesId(record),
    source,
    organization: organizationIdentity(host, { sourceId: source.id }, registry),
    place: eventPlace(record.venue, source.id, registry),
  };
}

function inactive(event: PublishedEvent, today: string): boolean {
  if (
    /\b(?:archived?|past|stale|inactive|closed|cancelled|canceled|postponed)\b/i.test(
      event.status,
    )
  ) {
    return true;
  }
  return !event.occurrenceDates.some((date) => date >= today);
}

function reasonFor(quarantined: number, inactiveCount: number): string | null {
  const reasons: string[] = [];
  if (quarantined > 0) {
    reasons.push(
      `${quarantined} invalid source ${quarantined === 1 ? "record" : "records"} quarantined`,
    );
  }
  if (inactiveCount > 0) {
    reasons.push(
      `${inactiveCount} inactive ${inactiveCount === 1 ? "record" : "records"} omitted`,
    );
  }
  return reasons.length > 0 ? reasons.join("; ") : null;
}

export function buildPublishedEventsSnapshot(
  records: readonly EventSourceRecord[],
  options: {
    generatedAt: string;
    today: string;
    registry?: PublicIdentityRegistry;
  },
): PublishedEventsSnapshot {
  const registry = options.registry ?? PUBLIC_IDENTITY_REGISTRY;
  const normalized: PublishedEvent[] = [];
  const sourceGroups = new Map<
    string,
    {
      source: SourceIdentity;
      observed: number;
      quarantined: number;
      events: PublishedEvent[];
    }
  >();
  let quarantinedRecordCount = 0;
  for (const record of records) {
    let source: SourceIdentity | null = null;
    try {
      source = sourceIdentity(
        record.host,
        record.collectorSourceUrl ?? record.sourceUrl,
        registry,
      );
    } catch {
      // A row without a trustworthy source identity remains quarantined
      // globally instead of being attributed to the wrong source owner.
    }
    if (source && !sourceGroups.has(source.id)) {
      sourceGroups.set(source.id, {
        source,
        observed: 0,
        quarantined: 0,
        events: [],
      });
    }
    const group = source ? sourceGroups.get(source.id) : undefined;
    if (group) {
      group.observed += 1;
    }
    try {
      const event = normalizeEventRecord(record, options.generatedAt, registry);
      normalized.push(event);
      group?.events.push(event);
    } catch {
      quarantinedRecordCount += 1;
      if (group) {
        group.quarantined += 1;
      }
    }
  }
  const inactiveRecordCount = normalized.filter((event) =>
    inactive(event, options.today),
  ).length;
  const events = normalized
    .filter((event) => !inactive(event, options.today))
    .sort((left, right) => {
      const leftDate = left.occurrenceDates.find(
        (date) => date >= options.today,
      );
      const rightDate = right.occurrenceDates.find(
        (date) => date >= options.today,
      );
      return (
        (leftDate ?? "9999-12-31").localeCompare(rightDate ?? "9999-12-31") ||
        left.name.localeCompare(right.name)
      );
    });
  const sourceRuns: SourceLedgerRun[] = [...sourceGroups.values()]
    .map((group) => {
      const inactiveCount = group.events.filter((event) =>
        inactive(event, options.today),
      ).length;
      const published = group.events.length - inactiveCount;
      const status: SourceLedgerRun["status"] =
        group.quarantined === group.observed
          ? "failed"
          : group.quarantined > 0
            ? "partial"
            : "healthy";
      const observationTimes = group.events
        .map((event) => event.checkedAt)
        .sort();
      // This ledger describes publication processing, not the collector's live
      // health. Acquisition attempts and retained sources have a separate ledger.
      const observedAt = observationTimes.at(-1) ?? options.generatedAt;
      return {
        sourceId: group.source.id,
        organization: group.source.ownerName,
        collector: group.events.some((event) => event.collectorSourceUrl)
          ? "collected-event-records"
          : "curated-event-records",
        status,
        attemptedAt: observedAt,
        lastSuccessfulAt: group.events.length === 0 ? null : observedAt,
        observed: group.observed,
        published,
        previous: 0,
        reason: reasonFor(group.quarantined, inactiveCount),
      };
    })
    .sort(
      (left, right) =>
        left.organization.localeCompare(right.organization) ||
        left.sourceId.localeCompare(right.sourceId),
    );

  return {
    schemaVersion: 1,
    generatedAt: options.generatedAt,
    events,
    coverage: {
      inputRecordCount: records.length,
      publishedEventCount: events.length,
      quarantinedRecordCount,
      inactiveRecordCount,
      sourceCount: sourceRuns.length,
      healthySourceCount: sourceRuns.filter((run) => run.status === "healthy")
        .length,
      partialSourceCount: sourceRuns.filter((run) => run.status === "partial")
        .length,
      failedSourceCount: sourceRuns.filter((run) => run.status === "failed")
        .length,
      organizationCount: new Set(events.map((event) => event.organization.id))
        .size,
      placeCount: new Set(
        events
          .map((event) => event.place?.id)
          .filter((id): id is string => Boolean(id)),
      ).size,
    },
    sourceRuns,
  };
}

/** Guards committed/runtime snapshots against drift between records and proof. */
export function validatePublishedEventsSnapshot(
  snapshot: PublishedEventsSnapshot,
): string[] {
  const errors = validateSourceLedgerRuns(snapshot.sourceRuns);
  const schemaVersion: unknown = snapshot.schemaVersion;
  if (schemaVersion !== 1) {
    errors.push(`unsupported schemaVersion ${String(schemaVersion)}`);
  }
  if (Number.isNaN(new Date(snapshot.generatedAt).getTime())) {
    errors.push("generatedAt is not a valid timestamp");
  }

  const uniqueEventIds = new Set(snapshot.events.map((event) => event.id));
  if (uniqueEventIds.size !== snapshot.events.length) {
    errors.push("published event ids are not unique");
  }
  if (snapshot.coverage.publishedEventCount !== snapshot.events.length) {
    errors.push("coverage published count does not match events");
  }

  const healthySourceCount = snapshot.sourceRuns.filter(
    (run) => run.status === "healthy",
  ).length;
  const partialSourceCount = snapshot.sourceRuns.filter(
    (run) => run.status === "partial",
  ).length;
  const failedSourceCount = snapshot.sourceRuns.filter(
    (run) => run.status === "failed",
  ).length;
  if (
    snapshot.coverage.sourceCount !== snapshot.sourceRuns.length ||
    snapshot.coverage.healthySourceCount !== healthySourceCount ||
    snapshot.coverage.partialSourceCount !== partialSourceCount ||
    snapshot.coverage.failedSourceCount !== failedSourceCount
  ) {
    errors.push("coverage source counts do not match source runs");
  }

  const sourceIds = new Set(snapshot.sourceRuns.map((run) => run.sourceId));
  const eventsWithoutSourceRuns = snapshot.events.filter(
    (event) => !sourceIds.has(event.source.id),
  ).length;
  if (eventsWithoutSourceRuns > 0) {
    errors.push(
      `${eventsWithoutSourceRuns} published ${eventsWithoutSourceRuns === 1 ? "event does" : "events do"} not have a source run`,
    );
  }
  const publishedFromRuns = snapshot.sourceRuns.reduce(
    (total, run) => total + run.published,
    0,
  );
  if (publishedFromRuns !== snapshot.events.length) {
    errors.push("source run published counts do not match events");
  }

  const organizationCount = new Set(
    snapshot.events.map((event) => event.organization.id),
  ).size;
  const placeCount = new Set(
    snapshot.events
      .map((event) => event.place?.id)
      .filter((id): id is string => Boolean(id)),
  ).size;
  if (
    snapshot.coverage.organizationCount !== organizationCount ||
    snapshot.coverage.placeCount !== placeCount
  ) {
    errors.push("coverage identity counts do not match events");
  }

  return errors;
}

export function assertValidPublishedEventsSnapshot(
  snapshot: PublishedEventsSnapshot,
): void {
  const errors = validatePublishedEventsSnapshot(snapshot);
  if (errors.length > 0) {
    throw new Error(`Invalid events snapshot: ${errors.join("; ")}`);
  }
}
