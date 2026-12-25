// @vitest-environment node
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  adoptEventRecords,
  BUNDLED_EVENT_RECORDS,
  currentEventRecords,
  resetEventRecordsForTests,
} from "./liveRecords";
import { getPublicEvents } from "./publicIndex";
import {
  loadPublishedEvents,
  loadUnreadEvents,
  resetLiveEventsForTests,
  syncLiveEvents,
} from "./syncLiveEvents";

import {
  directoryBackend,
  publishSnapshots,
  SNAPSHOT_FILES,
  SNAPSHOT_NAMES,
} from "@/composition/publicReadsSnapshots";
import type { SnapshotBackend } from "@/data/snapshotPointer";
import { JOBS_SNAPSHOT_SCHEMA_VERSION } from "@/jobs/schema";

const STORAGE_ENV = {
  SNAPSHOT_SOURCE: "storage",
  SNAPSHOT_BUCKET: "test.invalid",
  FIREBASE_SERVICE_ACCOUNT_BASE64: "e30=",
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
  resetEventRecordsForTests();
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
      join(dir, SNAPSHOT_FILES[name].file),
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

/** One request's sync against `store`, as production runs it. */
function syncFrom(store: SnapshotBackend): Promise<void> {
  return syncLiveEvents(STORAGE_ENV, async () => store);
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

describe("live event records", () => {
  it("serves a newer version and never rolls back to an older one", () => {
    const bundled = currentEventRecords();
    expect(bundled.version).toBe("bundled");

    expect(
      adoptEventRecords({ version: "v-new", generatedAt: LATER, records: [] }),
    ).toBe(true);
    expect(currentEventRecords().version).toBe("v-new");

    expect(adoptEventRecords({ ...bundled, version: "v-old" })).toBe(false);
    expect(currentEventRecords().version).toBe("v-new");
  });

  it("rebuilds the public index when the version changes", () => {
    expect(getPublicEvents().length).toBeGreaterThan(0);
    adoptEventRecords({ version: "v-empty", generatedAt: LATER, records: [] });
    expect(getPublicEvents()).toEqual([]);
    resetEventRecordsForTests();
    expect(getPublicEvents().length).toBeGreaterThan(0);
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
  // different contents: adoption has always refused those.
  it.each([
    ["the version the build bundled", BUNDLED_EVENT_RECORDS.generatedAt],
    ["an older version after a rollback", EARLIER],
  ])("downloads nothing for %s", async (_label, at) => {
    const { store, pointer } = await publishedStore(at);
    const { backend, reads } = countReads(store);
    expect(await loadUnreadEvents(backend, pointer)).toBeNull();
    expect(reads).toEqual([]);
    // What the download would have ended in.
    expect(adoptEventRecords((await loadPublishedEvents(store))!)).toBe(false);
    expect(currentEventRecords().version).toBe("bundled");
  });

  it("reads nothing before anything is published", async () => {
    const { store } = await publishedStore(LATER);
    expect(await loadUnreadEvents(store, null)).toBeNull();
  });
});

describe("syncLiveEvents", () => {
  it("does nothing with bundled snapshots", async () => {
    await syncLiveEvents({});
    expect(currentEventRecords().version).toBe("bundled");
  });

  it("keeps serving the bundled copy when storage is misconfigured", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    await syncLiveEvents({ SNAPSHOT_SOURCE: "storage" });
    expect(currentEventRecords().version).toBe("bundled");
    expect(error).toHaveBeenCalledWith(
      "Live events: snapshot source misconfigured",
      expect.any(Error),
    );
  });

  it("reads only the pointer on a fresh server whose build is current", async () => {
    const { store } = await publishedStore(BUNDLED_EVENT_RECORDS.generatedAt);
    const { backend, reads } = countReads(store);
    await Promise.all([1, 2, 3].map(() => syncFrom(backend)));
    expect(reads).toEqual(["current.json"]);
    expect(currentEventRecords().version).toBe("bundled");
  });

  it("shares one download of a newer version between first requests, then follows the next publish", async () => {
    const { store, pointer } = await publishedStore(LATER);
    const { backend, reads } = countReads(store);
    await Promise.all(
      [1, 2, 3].map(async () => {
        await syncFrom(backend);
        expect(currentEventRecords().version).toBe(pointer.version);
      }),
    );
    expect(reads).toEqual([
      "current.json",
      pointer.files.events.key,
      pointer.files.firstSeen.key,
    ]);

    const next = await publishedStore("2030-01-02T00:00:00.000Z");
    await syncFrom(next.store);
    expect(currentEventRecords().version).toBe(next.pointer.version);
  });

  it("keeps the served events through an outage or a corrupt newer file, then recovers", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { store, pointer } = await publishedStore(LATER);
    const key = pointer.files.events.key;
    for (const read of [
      () => Promise.reject(new Error("storage is down")),
      (wanted: string) =>
        wanted === key
          ? Promise.resolve(Buffer.from("{}"))
          : store.read(wanted),
    ]) {
      await syncFrom({ ...store, read });
      expect(currentEventRecords().version).toBe("bundled");
    }
    expect(error).toHaveBeenCalledTimes(2);

    await syncFrom(store);
    expect(currentEventRecords().version).toBe(pointer.version);
  });
});
