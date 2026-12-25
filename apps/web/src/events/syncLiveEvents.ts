import "server-only";

import { createHash } from "node:crypto";

import { unstable_cache } from "next/cache";

import {
  adoptEventRecords,
  isNewerThanServed,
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
import { ensureOrganizationRecord } from "@/lib/organizationRecordSync";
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

/** The store version this instance last read, whether or not it was adopted. */
let readVersion: string | null = null;

export function resetLiveEventsForTests(): void {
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
    !isNewerThanServed({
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

type OpenStore = (source: StorageSource) => Promise<SnapshotBackend>;

const openFirebaseStore: OpenStore = async (source) => {
  const { firebaseSnapshotBackend } =
    await import("@/data/snapshotStoreFirebase");
  return firebaseSnapshotBackend(source);
};

async function loadFromStorage(
  source: StorageSource,
  openStore: OpenStore,
): Promise<EventRecordsVersion | null> {
  const backend = await openStore(source);
  return loadUnreadEvents(backend, await cachedPointer(source, backend));
}

let inflight: Promise<EventRecordsVersion | null> | null = null;

/**
 * Loader used by readEventContext to adopt newer published versions.
 * Bundled mode does nothing; a failed storage read keeps the records already
 * served, so the bundled copy is always the floor.
 */
export async function syncLiveEvents(
  env: Readonly<Record<string, string | undefined>> = process.env,
  openStore: OpenStore = openFirebaseStore,
): Promise<void> {
  // What Organizations say about events (and jobs) comes in with the feeds.
  // It never rejects, and it loads alongside the events file: callers only
  // need both settled by the time this returns.
  const organizationRecord = ensureOrganizationRecord();
  try {
    await adoptStoredEvents(env, openStore);
  } finally {
    await organizationRecord;
  }
}

async function adoptStoredEvents(
  env: Readonly<Record<string, string | undefined>>,
  openStore: OpenStore,
): Promise<void> {
  let source: SnapshotSource;
  try {
    source = snapshotSource(env);
  } catch (error) {
    console.error("Live events: snapshot source misconfigured", error);
    return;
  }
  if (source.kind !== "storage") {
    return;
  }
  // Concurrent requests in one instance share one load.
  inflight ??= loadFromStorage(source, openStore).finally(() => {
    inflight = null;
  });
  try {
    const published = await inflight;
    if (published) {
      adoptEventRecords(published);
    }
  } catch (error) {
    console.error("Live events: kept the records already served", error);
  }
}
