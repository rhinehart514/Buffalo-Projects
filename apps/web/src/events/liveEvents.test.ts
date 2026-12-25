// @vitest-environment node
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import { BUNDLED_EVENT_RECORDS, newerEventRecords } from "./liveRecords";
import { eventContextFromSource, readEventContext } from "./readContext";
import {
  loadPublishedEvents,
  loadUnreadEvents,
  resetLiveEventsForTests,
  syncLiveEvents,
} from "./syncLiveEvents";

import {
  directoryBackend,
  publishSnapshots,
  SNAPSHOT_NAMES,
} from "@/composition/publicReadsSnapshots";
import snapshotFiles from "@/data/snapshotFiles.json";
import type { SnapshotBackend } from "@/data/snapshotPointer";
import * as snapshotStorage from "@/data/snapshotStoreFirebase";
import { JOBS_SNAPSHOT_SCHEMA_VERSION } from "@/jobs/schema";
import { bundledEvents } from "@/test/publishedReads";

const STORAGE_ENV = {
  SNAPSHOT_SOURCE: "storage",
  SNAPSHOT_BUCKET: "test.invalid",
  FIREBASE_SERVICE_ACCOUNT_BASE64: "unused",
};
const EARLIER = "2020-01-01T00:00:00.000Z";
const LATER = "2030-01-01T00:00:00.000Z";
const temporary: string[] = [];

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "live-events-"));
  temporary.push(dir);
  return dir;
}

afterEach(() => {
  resetLiveEventsForTests();
  vi.restoreAllMocks();
  for (const dir of temporary.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

/** The smallest valid set of the five published files, generated at `at`. */
function writeData(dir: string, at: string): void {
  const files = {
    jobs: {
      schemaVersion: JOBS_SNAPSHOT_SCHEMA_VERSION,
      generatedAt: at,
      jobs: [],
      coverage: {
        activePostingCount: 0,
        sourceReportedPostingCount: 0,
        checkedPostingCount: 0,
        retainedPostingCount: 0,
        sourceCount: 0,
        healthySourceCount: 0,
        retainedSourceCount: 0,
        failedSourceCount: 0,
      },
      sourceRuns: [],
    },
    descriptions: { schemaVersion: 1, generatedAt: at, descriptions: [] },
    events: { generatedAt: at, records: [] },
    firstSeen: { updatedAt: at, jobs: {}, events: {}, liveness: {} },
    jobHistory: { updatedAt: at, snapshots: [at], jobs: {} },
  };
  for (const name of SNAPSHOT_NAMES) {
    writeFileSync(
      join(dir, snapshotFiles[name]),
      `${JSON.stringify(files[name])}\n`,
    );
  }
}

async function publishedStore(at: string) {
  const dataDir = tempDir();
  const root = tempDir();
  writeData(dataDir, at);
  const store = directoryBackend(root);
  const { pointer } = await publishSnapshots({
    backend: store,
    dataDir,
    runId: "mac-20300101T000000Z",
    now: new Date(at),
  });
  return { store, root, pointer };
}

/** The store, recording every key read from it. */
function countReads(store: SnapshotBackend) {
  const reads: string[] = [];
  const backend: SnapshotBackend = {
    ...store,
    read: (key) => {
      reads.push(key);
      return store.read(key);
    },
  };
  return { backend, reads };
}

/** Syncs `requests` at once against `store`; the version each then serves. */
async function servedFrom(store: SnapshotBackend, requests = 1) {
  vi.spyOn(snapshotStorage, "firebaseSnapshotBackend").mockResolvedValue(store);
  const records = await Promise.all(
    Array.from({ length: requests }, () => syncLiveEvents(STORAGE_ENV)),
  );
  return records.map((served) => served.version);
}

describe("live event records", () => {
  it("serves a newer version and never rolls back to an older one", () => {
    const bundled = BUNDLED_EVENT_RECORDS;
    expect(bundled.version).toBe("bundled");

    const newer = { version: "v-new", generatedAt: LATER, records: [] };
    expect(newerEventRecords(bundled, newer)).toBe(newer);
    expect(newerEventRecords(newer, { ...bundled, version: "v-old" })).toBe(
      newer,
    );
  });

  it("rebuilds the public index when the version changes", () => {
    expect(bundledEvents().length).toBeGreaterThan(0);
    const empty = { version: "v-empty", generatedAt: LATER, records: [] };
    expect(eventContextFromSource(LATER.slice(0, 10), empty).events).toEqual(
      [],
    );
    expect(bundledEvents().length).toBeGreaterThan(0);
  });
});

describe("loadPublishedEvents", () => {
  it("reads the events file the pointer names", async () => {
    const { store, pointer } = await publishedStore(LATER);
    await expect(loadPublishedEvents(store)).resolves.toEqual({
      version: pointer.version,
      generatedAt: LATER,
      records: [],
      firstSeen: {},
    });
  });

  it("rejects first-seen history that does not match the same pointer's checksum", async () => {
    const { store, pointer } = await publishedStore(LATER);
    await store.write(
      pointer.files.firstSeen.key,
      Buffer.from("{}"),
      "application/json",
    );
    await expect(loadPublishedEvents(store)).rejects.toThrow(
      /first-seen file fails its checksum/u,
    );
  });

  it("returns null before anything is published", async () => {
    await expect(
      loadPublishedEvents(directoryBackend(tempDir())),
    ).resolves.toBeNull();
  });

  it("rejects an events file that no longer matches its checksum", async () => {
    const { store, root, pointer } = await publishedStore(LATER);
    const key = pointer.files.events.key;
    const versionDir = join(root, key.slice(0, key.lastIndexOf("/")));
    const file = readdirSync(versionDir).find((name) => key.endsWith(name))!;
    writeFileSync(join(versionDir, file), '{"generatedAt":"x","records":[]}');
    await expect(loadPublishedEvents(store)).rejects.toThrow(/checksum/u);
  });
});

describe("loadUnreadEvents", () => {
  it("downloads a published version once, then only when the pointer moves", async () => {
    const { store, pointer } = await publishedStore(LATER);
    const { backend: counted, reads } = countReads(store);

    const first = await loadUnreadEvents(counted, pointer);
    const again = await loadUnreadEvents(counted, pointer);
    expect(first?.version).toBe(pointer.version);
    expect(again).toBeNull();
    expect(reads).toEqual([
      pointer.files.events.key,
      pointer.files.firstSeen.key,
    ]);

    const moved = await loadUnreadEvents(counted, {
      ...pointer,
      version: `${pointer.version}-next`,
    });
    expect(moved?.version).toBe(`${pointer.version}-next`);
  });

  // The published file holds no records, so equal timestamps here also mean
  // different contents: those have always been refused.
  it.each([
    ["the version the build bundled", BUNDLED_EVENT_RECORDS.generatedAt],
    ["an older version after a rollback", EARLIER],
  ])("downloads nothing for %s", async (_label, at) => {
    const { store, pointer } = await publishedStore(at);
    const { backend, reads } = countReads(store);
    expect(await loadUnreadEvents(backend, pointer)).toBeNull();
    expect(reads).toEqual([]);
    // What the download would have ended in.
    const published = (await loadPublishedEvents(store))!;
    expect(newerEventRecords(BUNDLED_EVENT_RECORDS, published)).toBe(
      BUNDLED_EVENT_RECORDS,
    );
  });

  it("reads nothing before anything is published", async () => {
    const { store } = await publishedStore(LATER);
    expect(await loadUnreadEvents(store, null)).toBeNull();
  });
});

describe("syncLiveEvents", () => {
  it("does nothing with bundled snapshots", async () => {
    expect(await syncLiveEvents({})).toBe(BUNDLED_EVENT_RECORDS);
  });

  it("serves a newer published version, and keeps it when storage then fails", async () => {
    const { store, pointer } = await publishedStore(LATER);
    expect((await readEventContext()).events.length).toBeGreaterThan(0);

    const openStorage = vi
      .spyOn(snapshotStorage, "firebaseSnapshotBackend")
      .mockResolvedValueOnce(store);
    expect(await syncLiveEvents(STORAGE_ENV)).toMatchObject({
      version: pointer.version,
    });
    expect((await readEventContext()).events).toEqual([]);

    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    openStorage.mockRejectedValueOnce(new Error("credentials refused"));
    expect(await syncLiveEvents(STORAGE_ENV)).toMatchObject({
      version: pointer.version,
    });
    expect(error).toHaveBeenCalledOnce();
  });

  it.each(["storage", "invalid"])(
    "keeps serving the bundled copy when SNAPSHOT_SOURCE=%s is misconfigured",
    async (source) => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      expect(await syncLiveEvents({ SNAPSHOT_SOURCE: source })).toBe(
        BUNDLED_EVENT_RECORDS,
      );
      expect(error).toHaveBeenCalledOnce();
    },
  );

  it("reads only the pointer on a fresh server whose build is current", async () => {
    const { store } = await publishedStore(BUNDLED_EVENT_RECORDS.generatedAt);
    const { backend, reads } = countReads(store);
    expect(await servedFrom(backend, 3)).toEqual(Array(3).fill("bundled"));
    expect(reads).toEqual(["current.json"]);
  });

  it("shares one download of a newer version between first requests, then follows the next publish", async () => {
    const { store, pointer } = await publishedStore(LATER);
    const { backend, reads } = countReads(store);
    expect(await servedFrom(backend, 3)).toEqual(
      Array(3).fill(pointer.version),
    );
    expect(reads).toEqual([
      "current.json",
      pointer.files.events.key,
      pointer.files.firstSeen.key,
    ]);

    const next = await publishedStore("2030-01-02T00:00:00.000Z");
    expect(await servedFrom(next.store)).toEqual([next.pointer.version]);
  });

  it("keeps the served events through an outage or a corrupt newer file, then recovers", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { store, pointer } = await publishedStore(LATER);
    const outage = () => Promise.reject(new Error("storage is down"));
    const corrupt = (key: string) =>
      key === pointer.files.events.key
        ? Promise.resolve(Buffer.from("{}"))
        : store.read(key);
    for (const read of [outage, corrupt]) {
      expect(await servedFrom({ ...store, read })).toEqual(["bundled"]);
    }
    expect(error).toHaveBeenCalledTimes(2);
    expect(await servedFrom(store)).toEqual([pointer.version]);
  });
});
