import { diffRecords } from "@/changes/diff";
import {
  advanceLedger,
  removedKeys,
  type FirstSeenEntries,
  type FirstSeenEntry,
  type FirstSeenLedger,
  type LedgerStep,
} from "@/changes/firstSeen";
import { savedEventAlerts, type SavedEventAlert } from "@/events/changeAlerts";
import {
  diffEvents,
  eventEntryIsHistory,
  eventKey,
  eventRekey,
  type EventChangeSet,
  type EventIdentity,
} from "@/events/eventChanges";
import { eventIdDate } from "@/events/identity";
import type { EventSourceRecord } from "@/events/schema";
import {
  diffJobs,
  type JobChangeSet,
  type JobIdentity,
  type JobRemovalReason,
} from "@/jobs/history/jobChanges";
import { canonicalTitle } from "@/jobs/normalize";
import type { PublishedJob } from "@/jobs/publishedSnapshot";
import { jobKey } from "@/publicData/jobIds";

export interface Snapshot<T> {
  generatedAt: string;
  records: readonly T[];
}

export interface DataChanges {
  jobs: JobChangeSet & { beforeGeneratedAt: string; afterGeneratedAt: string };
  events: EventChangeSet & {
    beforeGeneratedAt: string;
    afterGeneratedAt: string;
  };
  savedEventAlerts: SavedEventAlert[];
}

function latest(...timestamps: string[]): string {
  return timestamps.reduce((left, right) =>
    Date.parse(right) > Date.parse(left) ? right : left,
  );
}

/** The ledger only needs identities, so it can replay snapshots of any age. */
export function ledgerStep<T>(
  before: readonly T[],
  after: readonly T[],
  key: (record: T) => string,
  rekey?: (record: T) => string | null,
): LedgerStep {
  const diff = diffRecords({ before, after, key, rekey, fields: {} });
  return {
    added: diff.added.map(key),
    removed: diff.removed.map(key),
    rekeyed: diff.changed.map((change) => ({
      from: change.previousKey,
      to: change.key,
    })),
  };
}

/**
 * A job's identity across a re-issued ID (`mergeReissuedPostings`): when one
 * posting leaves and one arrives in the same refresh with the same source and
 * title, and no other posting shares that pair, it is the same posting under
 * a new ID and keeps its first-seen date. Shared titles stay unpaired, so a
 * second opening with the same title still reads as new.
 */
export const jobLedgerRekey = (job: JobIdentity): string | null => {
  const title = canonicalTitle(job.title);
  return title === null ? null : `${job.sourceId}\u0000${title}`;
};

export function advanceJobs(
  entries: FirstSeenEntries,
  before: Snapshot<JobIdentity>,
  after: Snapshot<JobIdentity>,
): FirstSeenEntries {
  return advanceLedger(
    entries,
    ledgerStep(before.records, after.records, jobKey, jobLedgerRekey),
    after.generatedAt,
  );
}

/**
 * Events advance like jobs, except that an event which left after its date
 * stays in the ledger for good, labelled with the host and name it was
 * listed under: the lasting record of what each host and series has run.
 */
export function advanceEvents(
  entries: FirstSeenEntries,
  before: Snapshot<EventIdentity>,
  after: Snapshot<EventIdentity>,
): FirstSeenEntries {
  const step = ledgerStep(before.records, after.records, eventKey, eventRekey);
  const next = advanceLedger(
    entries,
    step,
    after.generatedAt,
    eventEntryIsHistory,
  );
  const removed = new Set(step.removed);
  const asOf = after.generatedAt.slice(0, 10);
  for (const record of before.records) {
    const entry = next[record.id];
    const { date } = eventIdDate(record.id);
    const ended = endedFacts(record);
    if (
      entry?.removedAt &&
      removed.has(record.id) &&
      ended &&
      date !== null &&
      date < asOf
    ) {
      next[record.id] = { ...entry, ended };
    }
  }
  return next;
}

/** What an ended event's page keeps: host and name, plus venue and link. */
function endedFacts(record: EventIdentity): FirstSeenEntry["ended"] | null {
  const host = record.host?.trim();
  const name = record.name?.trim();
  if (!host || !name) {
    return null;
  }
  const facts: NonNullable<FirstSeenEntry["ended"]> = { host, name };
  const venue = record.venue?.trim();
  if (venue) {
    facts.venue = venue;
  }
  if (record.sourceUrl) {
    facts.sourceUrl = record.sourceUrl;
  }
  return facts;
}

/**
 * Labels entries that left after their date but were folded without the
 * facts, from an older artifact that still lists them. Only fills a missing
 * `ended`; nothing else in the ledger changes.
 */
export function backfillEndedEntries(
  entries: FirstSeenEntries,
  records: readonly EventIdentity[],
): FirstSeenEntries {
  const next = { ...entries };
  for (const record of records) {
    const entry = next[record.id];
    const { date } = eventIdDate(record.id);
    const ended = endedFacts(record);
    if (
      entry?.removedAt &&
      !entry.ended &&
      ended &&
      date !== null &&
      date < entry.removedAt.slice(0, 10)
    ) {
      next[record.id] = { ...entry, ended };
    }
  }
  return next;
}

/**
 * Typed changes between two committed states of both published artifacts,
 * plus the first-seen ledger advanced to the newer state.
 */
export function computeDataChanges(input: {
  jobs: { before: Snapshot<PublishedJob>; after: Snapshot<PublishedJob> };
  events: {
    before: Snapshot<EventSourceRecord>;
    after: Snapshot<EventSourceRecord>;
  };
  ledger: FirstSeenLedger;
  /** Why each job left, from the refresh report for the newer snapshot. */
  jobRemovalReasons?: ReadonlyMap<string, JobRemovalReason>;
}): { changes: DataChanges; ledger: FirstSeenLedger } {
  const { jobs, events, ledger } = input;
  const eventChanges = diffEvents(
    events.before.records,
    events.after.records,
    events.after.generatedAt.slice(0, 10),
  );
  const changes: DataChanges = {
    jobs: {
      beforeGeneratedAt: jobs.before.generatedAt,
      afterGeneratedAt: jobs.after.generatedAt,
      ...diffJobs(
        jobs.before.records,
        jobs.after.records,
        removedKeys(ledger.jobs),
        input.jobRemovalReasons,
      ),
    },
    events: {
      beforeGeneratedAt: events.before.generatedAt,
      afterGeneratedAt: events.after.generatedAt,
      ...eventChanges,
    },
    savedEventAlerts: savedEventAlerts(eventChanges),
  };
  return {
    changes,
    ledger: {
      updatedAt: latest(
        ledger.updatedAt,
        jobs.after.generatedAt,
        events.after.generatedAt,
      ),
      jobs: advanceJobs(ledger.jobs, jobs.before, jobs.after),
      events: advanceEvents(ledger.events, events.before, events.after),
      liveness: ledger.liveness,
    },
  };
}
