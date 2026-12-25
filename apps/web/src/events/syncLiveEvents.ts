import "server-only";

import { createHash } from "node:crypto";

import { unstable_cache } from "next/cache";

import {
  BUNDLED_EVENT_RECORDS,
  isNewerVersion,
  newerEventRecords,
  type EventRecordsVersion,
} from "./liveRecords";
import { EventsArtifactSchema } from "./schema";

import { FirstSeenLedgerSchema } from "@/changes/firstSeen";
import {
  readPointer,
  snapshotSource,
  type SnapshotBackend,
  type SnapshotPointer,
  type SnapshotSource,
} from "@/data/snapshotPointer";
import { isMissingCacheContext } from "@/lib/publicReadCache";

/** Invalidated by POST /api/snapshots/revalidate after a store publish. */
export const LIVE_EVENTS_TAG = "snapshots:events";

/**
 * Safety net if a publish never reaches the revalidate route. The daily
 * refresh also rolls out a new build, which starts with an empty cache, so a
 * day is enough. It must not be shorter: Next gives a page the shortest
 * revalidate of anything it reads, and every jobs page's sidebar counts read
 * this pointer, so at an hour the daily job pages expired hourly and the
 * server re-rendered each about three times a day.
 */
const LIVE_EVENTS_REVALIDATE_SECONDS = 86_400;

type StorageSource = Extract<SnapshotSource, { kind: "storage" }>;

/**
 * Reads the published events file named by `current.json`, checks it against
 * the pointer's checksum and the schema the build parses it with, and returns
 * its records. Null when the store has nothing published yet.
 */
export async function loadPublishedEvents(
  backend: SnapshotBackend,
  named?: SnapshotPointer,
): Promise<EventRecordsVersion | null> {
  const pointer = named ?? (await readPointer(backend));
  if (!pointer) {
    return null;
  }
  const stored = pointer.files.events;
  const ledgerFile = pointer.files.firstSeen;
  // Both files are named by the pointer, so they download together.
  const [body, ledgerBody] = await Promise.all([
    backend.read(stored.key),
    backend.read(ledgerFile.key),
  ]);
  if (!body) {
    throw new Error(`Snapshot ${pointer.version} names a missing events file`);
  }
  const sha256 = createHash("sha256").update(body).digest("hex");
  if (sha256 !== stored.sha256) {
    throw new Error(
      `Snapshot ${pointer.version} events file fails its checksum`,
    );
  }
  const parsed = EventsArtifactSchema.parse(JSON.parse(body.toString("utf8")));
  if (
    !ledgerBody ||
    createHash("sha256").update(ledgerBody).digest("hex") !== ledgerFile.sha256
  ) {
    throw new Error(
      `Snapshot ${pointer.version} first-seen file fails its checksum`,
    );
  }
  const ledger = FirstSeenLedgerSchema.parse(
    JSON.parse(ledgerBody.toString("utf8")),
  );
  return {
    version: pointer.version,
    generatedAt: parsed.generatedAt,
    records: parsed.records,
    firstSeen: ledger.events,
  };
}

/** The records this instance serves: the bundled copy until the store has a newer one. */
let served: EventRecordsVersion = BUNDLED_EVENT_RECORDS;
/** The store version this instance last read, whether or not it serves it. */
let readVersion: string | null = null;

export function resetLiveEventsForTests(): void {
  served = BUNDLED_EVENT_RECORDS;
  readVersion = null;
}

/**
 * The published events, or null when this instance already read the version
 * the pointer names or already serves events as new. The events file is a few
 * megabytes, so it is downloaded and validated once per version per instance,
 * never once per request, and not at all when the build bundled it.
 */
export async function loadUnreadEvents(
  backend: SnapshotBackend,
  pointer: SnapshotPointer | null,
): Promise<EventRecordsVersion | null> {
  if (
    !pointer ||
    pointer.version === readVersion ||
    !isNewerVersion(served, {
      version: pointer.version,
      generatedAt: pointer.eventsGeneratedAt,
    })
  ) {
    return null;
  }
  const published = await loadPublishedEvents(backend, pointer);
  readVersion = pointer.version;
  return published;
}

/**
 * Only the pointer goes through the data cache. The events file itself is
 * over the cache's 2 MB item limit, so caching it failed on every call and
 * each request downloaded and parsed the whole file again.
 */
async function cachedPointer(
  source: StorageSource,
  backend: SnapshotBackend,
): Promise<SnapshotPointer | null> {
  const read = unstable_cache(
    () => readPointer(backend),
    [LIVE_EVENTS_TAG, source.bucket, source.prefix, "pointer"],
    { tags: [LIVE_EVENTS_TAG], revalidate: LIVE_EVENTS_REVALIDATE_SECONDS },
  );
  try {
    return await read();
  } catch (error) {
    if (error instanceof Error && isMissingCacheContext(error)) {
      return readPointer(backend);
    }
    throw error;
  }
}

async function loadFromStorage(
  source: StorageSource,
): Promise<EventRecordsVersion | null> {
  const { firebaseSnapshotBackend } =
    await import("@/data/snapshotStoreFirebase");
  const backend = await firebaseSnapshotBackend(source);
  return loadUnreadEvents(backend, await cachedPointer(source, backend));
}

let inflight: Promise<EventRecordsVersion | null> | null = null;

/**
 * The feeds' records, from the store when it has a newer version than this
 * instance serves. Only `readEventContext` reads events from here, because
 * what Organizations said is not applied yet. Bundled mode loads nothing, and
 * a failed storage read keeps the records already served, so the bundled copy
 * is always the floor.
 */
export async function syncLiveEvents(
  env: Readonly<Record<string, string | undefined>> = process.env,
): Promise<EventRecordsVersion> {
  let source: SnapshotSource;
  try {
    source = snapshotSource(env);
  } catch (error) {
    console.error("Live events: snapshot source misconfigured", error);
    return served;
  }
  if (source.kind !== "storage") {
    return served;
  }
  // Concurrent requests in one instance share one load.
  inflight ??= loadFromStorage(source).finally(() => {
    inflight = null;
  });
  try {
    const published = await inflight;
    if (published) {
      served = newerEventRecords(served, published);
    }
  } catch (error) {
    console.error("Live events: kept the records already served", error);
  }
  return served;
}
