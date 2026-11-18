// @vitest-environment node
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  directoryBackend,
  publishOptionalSnapshot,
  pullOptionalSnapshot,
  readOptionalPointer,
} from "@/composition/publicReadsSnapshots";
import { CURRENT_KEY } from "@/data/snapshotPointer";
import { IDA_PROJECTS, SLA_PENDING_LICENSES } from "@/publicRecords/sources";

const temporary: string[] = [];

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "optional-snapshot-"));
  temporary.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of temporary.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function publicRecords(at: string) {
  const dataset = (
    source: typeof SLA_PENDING_LICENSES | typeof IDA_PROJECTS,
  ) => ({
    ...source,
    rowsUpdatedAt: null,
    retrievedAt: at,
    ledgerSince: at,
  });
  return {
    schemaVersion: 1,
    generatedAt: at,
    liquorLicenses: { dataset: dataset(SLA_PENDING_LICENSES), records: [] },
    idaProjects: { dataset: dataset(IDA_PROJECTS), records: [] },
  };
}

function write(
  dir: string,
  value:
    | ReturnType<typeof publicRecords>
    | { schemaVersion: number; generatedAt: string },
) {
  writeFileSync(join(dir, "public-records.json"), JSON.stringify(value));
}

describe("optional snapshots in the store", () => {
  it("publishes under its own pointer and never touches the main one", async () => {
    const store = tempDir();
    const data = tempDir();
    const backend = directoryBackend(store);
    write(data, publicRecords("2026-11-17T12:00:00.000Z"));
    const first = await publishOptionalSnapshot({
      backend,
      dataDir: data,
      name: "publicRecords",
      runId: "mac-1",
    });
    expect(first.changed).toBe(true);
    expect(await backend.read(CURRENT_KEY)).toBeNull();
    expect(await readOptionalPointer(backend, "publicRecords")).toEqual(
      first.pointer,
    );
    // The same bytes again publish nothing.
    const again = await publishOptionalSnapshot({
      backend,
      dataDir: data,
      name: "publicRecords",
      runId: "mac-2",
    });
    expect(again).toEqual({ pointer: first.pointer, changed: false });
  });

  it("refuses an older file than the live one", async () => {
    const backend = directoryBackend(tempDir());
    const data = tempDir();
    write(data, publicRecords("2026-11-17T12:00:00.000Z"));
    await publishOptionalSnapshot({
      backend,
      dataDir: data,
      name: "publicRecords",
      runId: "a",
    });
    write(data, publicRecords("2026-11-16T12:00:00.000Z"));
    await expect(
      publishOptionalSnapshot({
        backend,
        dataDir: data,
        name: "publicRecords",
        runId: "b",
      }),
    ).rejects.toThrow(/Refusing to publish/u);
  });

  it("refuses a file that fails its schema", async () => {
    const backend = directoryBackend(tempDir());
    const data = tempDir();
    write(data, { schemaVersion: 1, generatedAt: "2026-11-17T12:00:00.000Z" });
    await expect(
      publishOptionalSnapshot({
        backend,
        dataDir: data,
        name: "publicRecords",
        runId: "a",
      }),
    ).rejects.toThrow(/fails its schema/u);
  });

  it("pulls the live version, and leaves the bundled copy alone when the store has none", async () => {
    const backend = directoryBackend(tempDir());
    const source = tempDir();
    const target = tempDir();
    write(target, publicRecords("2026-11-01T12:00:00.000Z"));
    expect(
      await pullOptionalSnapshot({
        backend,
        dataDir: target,
        name: "publicRecords",
      }),
    ).toBeNull();
    expect(
      JSON.parse(readFileSync(join(target, "public-records.json"), "utf8"))
        .generatedAt,
    ).toBe("2026-11-01T12:00:00.000Z");

    write(source, publicRecords("2026-11-17T12:00:00.000Z"));
    await publishOptionalSnapshot({
      backend,
      dataDir: source,
      name: "publicRecords",
      runId: "a",
    });
    const base = tempDir();
    const pulled = await pullOptionalSnapshot({
      backend,
      dataDir: target,
      name: "publicRecords",
      baseDir: base,
    });
    expect(pulled?.generatedAt).toBe("2026-11-17T12:00:00.000Z");
    for (const dir of [target, base]) {
      expect(readFileSync(join(dir, "public-records.json"), "utf8")).toBe(
        readFileSync(join(source, "public-records.json"), "utf8"),
      );
    }
  });

  it("refuses a stored file whose checksum does not match", async () => {
    const store = tempDir();
    const backend = directoryBackend(store);
    const data = tempDir();
    write(data, publicRecords("2026-11-17T12:00:00.000Z"));
    const { pointer } = await publishOptionalSnapshot({
      backend,
      dataDir: data,
      name: "publicRecords",
      runId: "a",
    });
    writeFileSync(
      join(store, pointer.file.key),
      JSON.stringify(publicRecords("2026-11-18T12:00:00.000Z")),
    );
    await expect(
      pullOptionalSnapshot({
        backend,
        dataDir: tempDir(),
        name: "publicRecords",
      }),
    ).rejects.toThrow(/Checksum mismatch/u);
  });
});
