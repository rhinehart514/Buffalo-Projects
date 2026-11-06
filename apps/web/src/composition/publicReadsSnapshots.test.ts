// @vitest-environment node
import { createHash } from "node:crypto";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  directoryBackend,
  ensureBundledSnapshots,
  publishSnapshots,
  pullSnapshots,
  SNAPSHOT_FILES,
  SNAPSHOT_NAMES,
  validateSnapshot,
} from "@/composition/publicReadsSnapshots";
import {
  CURRENT_KEY,
  readPointer,
  snapshotSource,
} from "@/data/snapshotPointer";

import { JOBS_SNAPSHOT_SCHEMA_VERSION } from "@/jobs/schema";

const bundledDataDir = join(__dirname, "../data");
const temporary: string[] = [];

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "snapshot-store-"));
  temporary.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of temporary.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

/** The smallest valid version of each file, generated at `at`. */
function minimalFiles(at: string) {
  return {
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
}

function writeData(
  dir: string,
  at: string,
  overrides: { jobs?: object } = {},
): void {
  const files = { ...minimalFiles(at), ...overrides };
  for (const name of SNAPSHOT_NAMES) {
    writeFileSync(
      join(dir, SNAPSHOT_FILES[name].file),
      `${JSON.stringify(files[name])}\n`,
    );
  }
}

const sha = (path: string) =>
  createHash("sha256").update(readFileSync(path)).digest("hex");

describe("snapshotSource", () => {
  it("defaults to the bundled files", () => {
    expect(snapshotSource({})).toEqual({ kind: "bundled" });
    expect(snapshotSource({ SNAPSHOT_SOURCE: " bundled " })).toEqual({
      kind: "bundled",
    });
  });

  it("reads storage from the Firebase bucket unless one is named", () => {
    const env = {
      SNAPSHOT_SOURCE: "storage",
      NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: "app.appspot.com",
      FIREBASE_SERVICE_ACCOUNT_BASE64: "e30=",
    };
    expect(snapshotSource(env)).toEqual({
      kind: "storage",
      bucket: "app.appspot.com",
      prefix: "public-data/snapshots/",
      credentials: "e30=",
    });
    expect(
      snapshotSource({
        ...env,
        SNAPSHOT_BUCKET: "data-bucket",
        SNAPSHOT_PREFIX: "staging",
      }),
    ).toMatchObject({ bucket: "data-bucket", prefix: "staging/" });
  });

  it("never falls back to bundled data when storage is misconfigured", () => {
    expect(() => snapshotSource({ SNAPSHOT_SOURCE: "storage" })).toThrow(
      /needs SNAPSHOT_BUCKET or NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET and FIREBASE_SERVICE_ACCOUNT_BASE64/u,
    );
    expect(() => snapshotSource({ SNAPSHOT_SOURCE: "blob" })).toThrow(
      /must be "bundled" or "storage"/u,
    );
  });
});

describe("bundled mode", () => {
  it("accepts every committed snapshot, so the backfill can publish them", () => {
    for (const name of SNAPSHOT_NAMES) {
      const body = readFileSync(
        join(bundledDataDir, SNAPSHOT_FILES[name].file),
      );
      expect(() => validateSnapshot(name, body)).not.toThrow();
    }
  });

  it("leaves committed files byte-for-byte alone", () => {
    const before = SNAPSHOT_NAMES.map((name) => {
      const path = join(bundledDataDir, SNAPSHOT_FILES[name].file);
      return [sha(path), statSync(path).mtimeMs];
    });
    const copied = ensureBundledSnapshots({
      dataDir: bundledDataDir,
      seedDir: join(tempDir(), "no-seed"),
    });
    expect(copied).toEqual([]);
    expect(
      SNAPSHOT_NAMES.map((name) => {
        const path = join(bundledDataDir, SNAPSHOT_FILES[name].file);
        return [sha(path), statSync(path).mtimeMs];
      }),
    ).toEqual(before);
  });

  it("copies missing files from the seed and fails when there is none", () => {
    const seedDir = tempDir();
    const dataDir = tempDir();
    writeData(seedDir, "2026-10-20T11:00:00.000Z");
    writeFileSync(join(dataDir, "jobs-snapshot.json"), "{}\n");

    expect(ensureBundledSnapshots({ dataDir, seedDir })).toEqual([
      "job-descriptions.json",
      "buffalo-events.json",
      "first-seen.json",
      "job-history.json",
    ]);
    expect(readFileSync(join(dataDir, "jobs-snapshot.json"), "utf8")).toBe(
      "{}\n",
    );
    expect(() =>
      ensureBundledSnapshots({ dataDir: tempDir(), seedDir: tempDir() }),
    ).toThrow(/Missing snapshot files with no seed copy/u);
  });
});

describe("storage mode", () => {
  it("publishes a version, then pulls it back with a base copy", async () => {
    const store = directoryBackend(tempDir());
    const dataDir = tempDir();
    writeData(dataDir, "2026-10-20T11:00:00.000Z");

    const first = await publishSnapshots({
      backend: store,
      dataDir,
      runId: "mac-20261020T110000Z",
      now: new Date("2026-10-20T11:30:00.000Z"),
    });
    expect(first.changed).toBe(true);
    expect(first.pointer).toMatchObject({
      version: "20261020T110000000Z-mac-20261020T110000Z",
      jobsGeneratedAt: "2026-10-20T11:00:00.000Z",
      eventsGeneratedAt: "2026-10-20T11:00:00.000Z",
      previousVersion: null,
      publishedAt: "2026-10-20T11:30:00.000Z",
    });
    expect(await readPointer(store)).toEqual(first.pointer);

    const pulledInto = tempDir();
    const baseDir = join(tempDir(), "base");
    const pulled = await pullSnapshots({
      backend: store,
      dataDir: pulledInto,
      baseDir,
    });
    expect(pulled.version).toBe(first.pointer.version);
    for (const name of SNAPSHOT_NAMES) {
      const { file } = SNAPSHOT_FILES[name];
      expect(sha(join(pulledInto, file))).toBe(sha(join(dataDir, file)));
      expect(sha(join(baseDir, file))).toBe(sha(join(dataDir, file)));
    }
  });

  it("publishes nothing when the data is unchanged", async () => {
    const root = tempDir();
    const store = directoryBackend(root);
    const dataDir = tempDir();
    writeData(dataDir, "2026-10-20T11:00:00.000Z");
    const first = await publishSnapshots({
      backend: store,
      dataDir,
      runId: "a",
    });
    const again = await publishSnapshots({
      backend: store,
      dataDir,
      runId: "b",
    });
    expect(again).toEqual({
      pointer: first.pointer,
      changed: false,
      pruned: [],
    });
    expect(await store.list("versions/")).toHaveLength(SNAPSHOT_NAMES.length);
  });

  it("keeps the published version readable when an upload is interrupted", async () => {
    const store = directoryBackend(tempDir());
    const dataDir = tempDir();
    writeData(dataDir, "2026-10-20T11:00:00.000Z");
    const first = await publishSnapshots({
      backend: store,
      dataDir,
      runId: "good",
    });
    const before = SNAPSHOT_NAMES.map((name) =>
      sha(join(dataDir, SNAPSHOT_FILES[name].file)),
    );

    writeData(dataDir, "2026-10-21T11:00:00.000Z");
    await expect(
      publishSnapshots({
        backend: {
          ...store,
          write: async (key, body, contentType) => {
            if (key.endsWith("buffalo-events.json")) {
              throw new Error("Upload interrupted");
            }
            await store.write(key, body, contentType);
          },
        },
        dataDir,
        runId: "interrupted",
      }),
    ).rejects.toThrow("Upload interrupted");

    expect(await readPointer(store)).toEqual(first.pointer);
    const target = tempDir();
    expect(await pullSnapshots({ backend: store, dataDir: target })).toEqual(
      first.pointer,
    );
    expect(
      SNAPSHOT_NAMES.map((name) =>
        sha(join(target, SNAPSHOT_FILES[name].file)),
      ),
    ).toEqual(before);
  });

  it("rejects a file that fails its schema before writing anything", async () => {
    const root = tempDir();
    const store = directoryBackend(root);
    const dataDir = tempDir();
    writeData(dataDir, "2026-10-20T11:00:00.000Z", {
      jobs: { schemaVersion: 1, generatedAt: "x", jobs: "nope" },
    });
    await expect(
      publishSnapshots({ backend: store, dataDir, runId: "a" }),
    ).rejects.toThrow(/jobs-snapshot\.json fails its schema/u);
    expect(await store.list("")).toEqual([]);
  });

  it("refuses to roll production back to older data", async () => {
    const store = directoryBackend(tempDir());
    const dataDir = tempDir();
    writeData(dataDir, "2026-10-21T11:00:00.000Z");
    await publishSnapshots({ backend: store, dataDir, runId: "new" });
    writeData(dataDir, "2026-10-20T11:00:00.000Z");
    await expect(
      publishSnapshots({ backend: store, dataDir, runId: "stale" }),
    ).rejects.toThrow(/Refusing to publish jobs generated 2026-10-20/u);
    expect((await readPointer(store))?.runId).toBe("new");
  });

  it("keeps the newest versions and the one it replaced", async () => {
    const store = directoryBackend(tempDir());
    const dataDir = tempDir();
    const versions: string[] = [];
    for (const day of [20, 21, 22, 23]) {
      writeData(dataDir, `2026-10-${day}T11:00:00.000Z`);
      const result = await publishSnapshots({
        backend: store,
        dataDir,
        runId: `run-${day}`,
        keepVersions: 2,
      });
      versions.push(result.pointer.version);
    }
    const kept = new Set(
      (await store.list("versions/")).map((key) => key.split("/")[1]),
    );
    expect([...kept].sort()).toEqual(versions.slice(2));
    expect((await readPointer(store))?.previousVersion).toBe(versions[2]);
  });

  it("refuses a pulled file whose checksum does not match", async () => {
    const root = tempDir();
    const store = directoryBackend(root);
    const dataDir = tempDir();
    writeData(dataDir, "2026-10-20T11:00:00.000Z");
    const { pointer } = await publishSnapshots({
      backend: store,
      dataDir,
      runId: "a",
    });
    writeFileSync(join(root, pointer.files.events.key), '{"tampered":true}');

    const target = tempDir();
    const baseDir = tempDir();
    writeData(target, "2026-10-19T11:00:00.000Z");
    writeData(baseDir, "2026-10-19T11:00:00.000Z");
    const before = [target, baseDir].flatMap((dir) =>
      SNAPSHOT_NAMES.map((name) => sha(join(dir, SNAPSHOT_FILES[name].file))),
    );
    await expect(
      pullSnapshots({ backend: store, dataDir: target, baseDir }),
    ).rejects.toThrow(/Checksum mismatch/u);
    expect(
      [target, baseDir].flatMap((dir) =>
        SNAPSHOT_NAMES.map((name) => sha(join(dir, SNAPSHOT_FILES[name].file))),
      ),
    ).toEqual(before);
  });

  it("explains how to start when the store is empty", async () => {
    const root = tempDir();
    mkdirSync(join(root, "versions"));
    await expect(
      pullSnapshots({ backend: directoryBackend(root), dataDir: tempDir() }),
    ).rejects.toThrow(new RegExp(`No ${CURRENT_KEY}.*backfill`, "u"));
  });
});
