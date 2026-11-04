// @vitest-environment node
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { AcquisitionResult, acquireSource } from "./acquire";
import { RegionalDiscoveryEngine, type Region } from "./engine";
import type {
  ExtractedRecord,
  Extraction,
  SourceDocument,
} from "./integrations";
import { DiscoveryStore } from "./store";

const region: Region = {
  id: "test-wny",
  name: "Test WNY",
  terms: ["Buffalo"],
  seeds: ["https://example.org/"],
};
const stamp = "2026-11-04T12:00:00.000Z";
const now = () => Date.parse(stamp);
const cleanups: Array<() => void> = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0).reverse()) {
    cleanup();
  }
});
function setup(persist = false) {
  const dir = mkdtempSync(join(tmpdir(), "regional-engine-test-"));
  cleanups.push(() => rmSync(dir, { recursive: true, force: true }));
  const dbPath = persist ? join(dir, "engine.sqlite") : ":memory:";
  const store = new DiscoveryStore(dbPath);
  cleanups.push(() => {
    try {
      store.close();
    } catch {
      /* Already closed for reopen test. */
    }
  });
  const engine = new RegionalDiscoveryEngine(store, region, join(dir, "blobs"));
  return { dir, dbPath, store, engine };
}
function record(
  url = "https://example.org/activity/1",
  amount = 100,
): ExtractedRecord {
  return {
    externalId: "activity-1",
    type: "UnanticipatedActivity",
    url,
    title: "A Buffalo activity",
    localityText: "Buffalo, NY",
    data: {
      name: "A Buffalo activity",
      amount,
      location: {
        address: { addressLocality: "Buffalo", addressRegion: "NY" },
      },
      organizer: { name: "Example organization", url: "https://org.example/" },
    },
  };
}
function extraction(
  records: ExtractedRecord[] = [],
  links: Extraction["links"] = [],
): Extraction {
  return { mechanism: "test-feed", records, links, complete: false };
}
function acquired(
  url: string,
  body = "evidence",
  extra: Partial<AcquisitionResult> = {},
): AcquisitionResult {
  return {
    url,
    status: "ok",
    body,
    contentType: "application/json",
    observedAt: stamp,
    httpStatus: 200,
    bytes: body.length,
    durationMs: 20,
    requests: 2,
    ...extra,
  };
}
function count(store: DiscoveryStore, table: string): number {
  return Number(
    store.db.prepare(`SELECT count(*) AS n FROM ${table}`).get()?.["n"],
  );
}

describe("durable regional discovery engine", () => {
  it("recursively acquires observed infrastructure and persists its discovery lineage across cycles", async () => {
    const { engine, store } = setup();
    engine.seed();
    const acquire = vi.fn<typeof acquireSource>(async (url: string) =>
      acquired(url),
    );
    const extract = vi.fn((doc: SourceDocument) =>
      doc.url === region.seeds[0]
        ? extraction(
            [],
            [{ url: "https://example.org/feed", reason: "alternate feed" }],
          )
        : extraction([record()]),
    );
    const first = await engine.cycle({ maxSources: 1, now, acquire, extract });
    expect(first.newSources).toBe(1);
    expect(first.newRecords).toBe(0);
    const second = await engine.cycle({ maxSources: 1, now, acquire, extract });
    expect(second.newRecords).toBe(1);
    expect(acquire.mock.calls.map((call) => call[0])).toEqual([
      "https://example.org/",
      "https://example.org/feed",
    ]);
    expect(
      store.db
        .prepare("SELECT parent,depth,reason FROM sources WHERE url=?")
        .get("https://example.org/feed"),
    ).toMatchObject({
      parent: "https://example.org/",
      depth: 1,
      reason: "alternate feed",
    });
    expect(count(store, "observations")).toBe(2);
  });

  it("records first observation, stable recheck and changed evidence without inventing lifecycle events", async () => {
    const { engine, store } = setup();
    engine.seed();
    let amount = 100;
    const acquire = async (url: string) => acquired(url);
    const extract = () => extraction([record(undefined, amount)]);
    const first = await engine.cycle({ maxSources: 1, now, acquire, extract });
    const stable = await engine.cycle({
      maxSources: 1,
      force: true,
      now,
      acquire,
      extract,
    });
    amount = 200;
    const changed = await engine.cycle({
      maxSources: 1,
      force: true,
      now,
      acquire,
      extract,
    });
    expect(first.newRecords).toBe(1);
    expect(stable.unchangedRecords).toBe(1);
    expect(changed.changedRecords).toBe(1);
    expect(count(store, "records")).toBe(1);
    expect(
      store.db
        .prepare("SELECT change_kind FROM versions ORDER BY rowid")
        .all()
        .map((row) => row["change_kind"]),
    ).toEqual(["first-observed", "unchanged", "changed"]);
  });

  it("retains successful observations, versions and graph when a later acquisition fails", async () => {
    const { engine, store } = setup();
    engine.seed();
    await engine.cycle({
      maxSources: 1,
      now,
      acquire: async (url) => acquired(url),
      extract: () => extraction([record()]),
    });
    const failed = await engine.cycle({
      maxSources: 1,
      force: true,
      now,
      acquire: async (url) =>
        acquired(url, "", {
          status: "failed",
          reason: "503 upstream unavailable",
          httpStatus: 503,
          body: undefined,
        }),
    });
    expect(failed.failed).toBe(1);
    expect(failed.changedRecords).toBe(0);
    expect(count(store, "records")).toBe(1);
    expect(count(store, "versions")).toBe(1);
    expect(count(store, "entities")).toBeGreaterThan(0);
    expect(count(store, "edges")).toBeGreaterThan(0);
    expect(
      store.db
        .prepare(
          "SELECT role,reason FROM tasks WHERE role='failure-investigation'",
        )
        .get(),
    ).toMatchObject({
      role: "failure-investigation",
      reason: "503 upstream unavailable",
    });
    expect(
      store.db.prepare("SELECT failures,next_due FROM sources").get(),
    ).toMatchObject({ failures: 1, next_due: now() + 3600000 });
  });

  it("uses 304 conditional rechecks without changing or deleting records", async () => {
    const { engine, store } = setup();
    engine.seed();
    await engine.cycle({
      maxSources: 1,
      now,
      acquire: async (url) =>
        acquired(url, "original", {
          etag: '"version1"',
          lastModified: "Tue, 03 Nov 2026 12:00:00 GMT",
        }),
      extract: () => extraction([record()]),
    });
    const acquire = vi.fn<typeof acquireSource>(async (url: string) =>
      acquired(url, "", {
        status: "not-modified",
        httpStatus: 304,
        body: undefined,
      }),
    );
    const extract = vi.fn(() => extraction());
    const result = await engine.cycle({
      maxSources: 1,
      force: true,
      now,
      acquire,
      extract,
    });
    expect(result.notModified).toBe(1);
    expect(result.newRecords).toBe(0);
    expect(extract).not.toHaveBeenCalled();
    expect(acquire.mock.calls[0]?.[1]).toMatchObject({
      etag: '"version1"',
      lastModified: "Tue, 03 Nov 2026 12:00:00 GMT",
    });
    expect(count(store, "records")).toBe(1);
    expect(count(store, "versions")).toBe(1);
  });

  it("deduplicates syndicated record URLs while retaining observation-level evidence", async () => {
    const { engine, store } = setup();
    engine.addSource("https://one.example/feed", null, "feed");
    engine.addSource("https://two.example/feed", null, "feed");
    const result = await engine.cycle({
      maxSources: 2,
      now,
      acquire: async (url) => acquired(url),
      extract: () => extraction([record()]),
    });
    expect(result.newRecords).toBe(1);
    expect(result.unchangedRecords).toBe(1);
    expect(count(store, "records")).toBe(1);
    expect(count(store, "versions")).toBe(2);
    expect(
      new Set(
        store.db
          .prepare("SELECT source_url FROM observations")
          .all()
          .map((row) => row["source_url"]),
      ).size,
    ).toBe(2);
  });

  it("deduplicates repeated canonical items inside one source observation", async () => {
    const { engine, store } = setup();
    engine.seed();
    const duplicate = { ...record(), externalId: "syndication-copy" };
    const result = await engine.cycle({
      maxSources: 1,
      now,
      acquire: async (url) => acquired(url),
      extract: () => extraction([record(), duplicate]),
    });
    expect(result.newRecords).toBe(1);
    expect(count(store, "records")).toBe(1);
    expect(count(store, "versions")).toBe(1);
  });

  it("does not accept regional hosting or seed provenance as evidence of record locality", async () => {
    const { engine, store } = setup();
    engine.seed();
    const nonlocal = {
      ...record(),
      localityText: "Albany, NY",
      data: { location: "Albany, NY" },
    };
    const result = await engine.cycle({
      maxSources: 1,
      now,
      acquire: async (url) => acquired(url),
      extract: () => extraction([nonlocal]),
    });
    expect(result.outsideRegion).toBe(1);
    expect(result.newRecords).toBe(0);
    expect(count(store, "records")).toBe(0);
  });

  it("reconciles canonical URL matches and labels incomplete-baseline novelty honestly", async () => {
    const { engine } = setup();
    engine.seed();
    engine.setBaseline({
      observedAt: stamp,
      urls: ["https://example.org/activity/1/?utm_campaign=old"],
      entityNames: [],
      counts: { jobs: 1 },
      complete: false,
      limitations: ["Events unavailable"],
    });
    const result = await engine.cycle({
      maxSources: 1,
      now,
      acquire: async (url) => acquired(url),
      extract: () =>
        extraction([
          record(),
          {
            ...record("https://example.org/activity/2"),
            externalId: "activity-2",
          },
        ]),
    });
    expect(result.baselineMatches).toBe(1);
    expect(result.comparisonUnseen).toBe(1);
    expect(result.baselineComplete).toBe(false);
    expect(result.costNote).toContain(
      "not proof of unique real-world information",
    );
    expect(result.monetaryCostUsd).toBeNull();
  });

  it("measures request and byte costs and stores reproducible raw acquisition provenance", async () => {
    const { engine, store } = setup();
    engine.seed();
    const result = await engine.cycle({
      maxSources: 1,
      now,
      acquire: async (url) =>
        acquired(url, "source evidence", {
          bytes: 321,
          requests: 3,
          durationMs: 47,
        }),
      extract: () => extraction([record()]),
    });
    expect(result.requests).toBe(3);
    expect(result.bytes).toBe(321);
    const observation = store.db.prepare("SELECT * FROM observations").get()!;
    expect(observation["run_id"]).toBe(result.runId);
    expect(observation["duration_ms"]).toBe(47);
    expect(
      gunzipSync(readFileSync(String(observation["blob_path"]))).toString(),
    ).toBe("source evidence");
    const version = store.db
      .prepare("SELECT observation_id FROM versions")
      .get();
    expect(version?.["observation_id"]).toBe(observation["id"]);
    expect(
      store.db
        .prepare(
          "SELECT observation_id,evidence_path,status FROM edges LIMIT 1",
        )
        .get(),
    ).toMatchObject({ observation_id: observation["id"], status: "verified" });
  });

  it("reserves exploration capacity and then rewards demonstrated gain per acquisition cost", async () => {
    const { engine, store } = setup();
    for (const name of ["untried", "expensive", "productive"]) {
      engine.addSource(`https://${name}.example/`, null, "region seed");
    }
    store.db
      .prepare(
        "UPDATE sources SET attempts=5,gain=20,cost_ms=100000 WHERE url=?",
      )
      .run("https://expensive.example/");
    store.db
      .prepare("UPDATE sources SET attempts=5,gain=5,cost_ms=100 WHERE url=?")
      .run("https://productive.example/");
    const acquire = vi.fn<typeof acquireSource>(async (url: string) =>
      acquired(url),
    );
    await engine.cycle({
      maxSources: 2,
      now,
      acquire,
      extract: () => extraction(),
    });
    expect(acquire.mock.calls.map((call) => call[0])).toEqual([
      "https://untried.example/",
      "https://productive.example/",
    ]);
  });

  it("retains observations, frontier, recipes and baseline after closing and reopening SQLite", async () => {
    const { engine, store, dbPath, dir } = setup(true);
    engine.seed();
    engine.setBaseline({
      observedAt: stamp,
      urls: [],
      entityNames: [],
      complete: true,
      counts: {},
      limitations: [],
    });
    await engine.cycle({
      maxSources: 1,
      now,
      acquire: async (url) => acquired(url),
      extract: () =>
        extraction([record()], [{ url: "/next", reason: "observed link" }]),
    });
    store.close();
    const reopened = new DiscoveryStore(dbPath);
    cleanups.push(() => reopened.close());
    const restored = new RegionalDiscoveryEngine(
      reopened,
      region,
      join(dir, "blobs"),
    );
    expect(restored.getBaseline()?.complete).toBe(true);
    expect(count(reopened, "records")).toBe(1);
    expect(count(reopened, "sources")).toBe(2);
    expect(
      (
        await restored.cycle({
          maxSources: 1,
          now,
          acquire: async (url) => acquired(url),
          extract: () => extraction(),
        })
      ).attempted,
    ).toBe(1);
  });

  it("rejects concurrent cycles and releases its lease after an acquisition exception", async () => {
    const { engine, store } = setup();
    engine.seed();
    let finish!: (value: AcquisitionResult) => void;
    const first = engine.cycle({
      maxSources: 1,
      now,
      acquire: async () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
      extract: () => extraction(),
    });
    await expect(engine.cycle({ maxSources: 1, now })).rejects.toThrow(
      "already running",
    );
    finish(acquired("https://example.org/"));
    await first;
    expect(
      store.db
        .prepare("SELECT value FROM metadata WHERE key='cycle-lease'")
        .get(),
    ).toBeUndefined();
    const failed = await engine.cycle({
      maxSources: 1,
      force: true,
      now,
      acquire: async () => {
        throw new Error("injected transport crash");
      },
    });
    expect(failed.failed).toBe(1);
    expect(failed.attempted).toBe(1);
    expect(
      store.db
        .prepare("SELECT status,reason FROM observations WHERE run_id=?")
        .get(failed.runId),
    ).toMatchObject({
      status: "failed",
      reason: "injected transport crash",
    });
    const completedRun = store.db
      .prepare("SELECT ended_at,summary FROM runs WHERE id=?")
      .get(failed.runId)!;
    expect(completedRun["ended_at"]).toBe(failed.endedAt);
    expect(JSON.parse(String(completedRun["summary"])).failed).toBe(1);
    expect(
      store.db
        .prepare("SELECT value FROM metadata WHERE key='cycle-lease'")
        .get(),
    ).toBeUndefined();
  });

  it("requires a separate durable state directory for each geography", () => {
    const { engine, store, dir } = setup();
    expect(engine.region.id).toBe(region.id);
    expect(
      () =>
        new RegionalDiscoveryEngine(
          store,
          { ...region, id: "another-region" },
          join(dir, "another"),
        ),
    ).toThrow("separate state directory for each geography");
  });

  it("bounds recursion, frontier growth and redundant task creation", async () => {
    const { engine, store } = setup();
    engine.seed();
    const result = await engine.cycle({
      maxSources: 1,
      maxDepth: 0,
      now,
      acquire: async (url) => acquired(url),
      extract: () => extraction([], [{ url: "/too-deep", reason: "link" }]),
    });
    expect(result.newSources).toBe(0);
    expect(count(store, "sources")).toBe(1);
    expect(engine.addSource("/a", "https://example.org/", "link", 1, 2)).toBe(
      true,
    );
    expect(engine.addSource("/b", "https://example.org/", "link", 1, 2)).toBe(
      true,
    );
    expect(engine.addSource("/c", "https://example.org/", "link", 1, 2)).toBe(
      false,
    );
    expect(
      engine.addSource("/api", "https://example.org/", "discovered API", 1, 2),
    ).toBe(true);
    expect(
      store.db
        .prepare("SELECT count(*) AS n FROM sources WHERE status='deferred'")
        .get()?.["n"],
    ).toBe(1);
    engine.task("https://example.org/", "integration", "same failure", {
      observationId: "a",
    });
    engine.task("https://example.org/", "integration", "same failure", {
      observationId: "b",
    });
    expect(
      store.db
        .prepare(
          "SELECT count(*) AS n FROM tasks WHERE role='integration' AND reason='same failure'",
        )
        .get()?.["n"],
    ).toBe(1);
  });
});
