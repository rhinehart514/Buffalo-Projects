import "server-only";

import { createHash } from "node:crypto";

import { unstable_cache } from "next/cache";

import { adoptEventRecords, type EventRecordsVersion } from "./liveRecords";
import { EventsArtifactSchema } from "./schema";

import { FirstSeenLedgerSchema } from "@/changes/firstSeen";
import {
  readPointer,
  snapshotSource,
  type SnapshotBackend,
  type SnapshotSource,
} from "@/data/snapshotPointer";

/** Invalidated by POST /api/snapshots/revalidate after a store publish. */
export const LIVE_EVENTS_TAG = "snapshots:events";

/**
 * Safety net if a publish never reaches the revalidate route: pages pick up a
 * new version within the hour anyway. One small read per hour per cache.
 */
const LIVE_EVENTS_REVALIDATE_SECONDS = 3600;

type StorageSource = Extract<SnapshotSource, { kind: "storage" }>;

/**
 * Reads the published events file named by `current.json`, checks it against
 * the pointer's checksum and the schema the build parses it with, and returns
 * its records. Null when the store has nothing published yet.
 */
export async function loadPublishedEvents(
  backend: SnapshotBackend,
): Promise<EventRecordsVersion | null> {
  const pointer = await readPointer(backend);
  if (!pointer) {
    return null;
  }
  const stored = pointer.files.events;
  const body = await backend.read(stored.key);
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
  const ledgerFile = pointer.files.firstSeen;
  const ledgerBody = await backend.read(ledgerFile.key);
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

async function loadFromStorage(
  source: StorageSource,
): Promise<EventRecordsVersion | null> {
  const { firebaseSnapshotBackend } =
    await import("@/data/snapshotStoreFirebase");
  return loadPublishedEvents(await firebaseSnapshotBackend(source));
}

function isMissingCacheContext(error: Error): boolean {
  return /incrementalCache missing|static generation store missing/u.test(
    error.message,
  );
}

let inflight: Promise<EventRecordsVersion | null> | null = null;

async function cachedLoad(
  source: StorageSource,
): Promise<EventRecordsVersion | null> {
  // The events file is ~200 KB, well under the data cache's 2 MB item limit,
  // so each region reads the store once per publish, not once per request.
  const read = unstable_cache(
    () => loadFromStorage(source),
    [LIVE_EVENTS_TAG, source.bucket, source.prefix, "v1"],
    { tags: [LIVE_EVENTS_TAG], revalidate: LIVE_EVENTS_REVALIDATE_SECONDS },
  );
  try {
    return await read();
  } catch (error) {
    if (error instanceof Error && isMissingCacheContext(error)) {
      return loadFromStorage(source);
    }
    throw error;
  }
}

/**
 * Call before reading events in a page, route or tool. In bundled mode it
 * does nothing. In storage mode it adopts the published version when it is
 * newer than this instance's; any failure keeps the records already served,
 * so the bundled copy is always the floor.
 */
export async function syncLiveEvents(
  env: Readonly<Record<string, string | undefined>> = process.env,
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
  inflight ??= cachedLoad(source).finally(() => {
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
