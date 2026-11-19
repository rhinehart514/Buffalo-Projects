// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { AcquisitionResult, acquireSource } from "./acquire";
import { RegionalDiscoveryEngine, type Region } from "./engine";
import {
  extractDocument,
  type ExtractedRecord,
  type Extraction,
} from "./integrations";
import {
  checkPass,
  likelyDuplicates,
  proposeDuplicateResolutions,
  resolveDuplicate,
  restoreFilteredTasks,
  selectBatch,
  triageTasks,
  undoResolution,
} from "./pass";
import { DiscoveryStore } from "./store";
import {
  failureRule,
  isListingSource,
  isWorthReadingDatasetCategory,
  isWorthReadingType,
  socrataDatasetId,
} from "./worthReading";

const region: Region = {
  id: "test-wny",
  name: "Test WNY",
  terms: ["Buffalo"],
  seeds: ["https://example.org/"],
};
const stamp = "2026-11-19T12:00:00.000Z";
const now = () => Date.parse(stamp);
const cleanups: Array<() => void> = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0).reverse()) {
    cleanup();
  }
});
function setup() {
  const dir = mkdtempSync(join(tmpdir(), "regional-pass-test-"));
  cleanups.push(() => rmSync(dir, { recursive: true, force: true }));
  const store = new DiscoveryStore(":memory:");
  cleanups.push(() => store.close());
  const engine = new RegionalDiscoveryEngine(store, region, join(dir, "blobs"));
  return { dir, store, engine };
}
function record(type: string, id: string, title = `Buffalo ${id}`) {
  return {
    externalId: id,
    type,
    url: `https://example.org/${id}`,
    title,
    localityText: "Buffalo, NY",
    data: { name: title },
  } satisfies ExtractedRecord;
}
function extraction(records: ExtractedRecord[] = []): Extraction {
  return { mechanism: "test-feed", records, links: [], complete: false };
}
function acquired(
  url: string,
  extra: Partial<AcquisitionResult> = {},
): AcquisitionResult {
  return {
    url,
    status: "ok",
    body: "evidence",
    contentType: "application/json",
    observedAt: stamp,
    httpStatus: 200,
    bytes: 8,
    durationMs: 20,
    requests: 1,
    ...extra,
  };
}
function tasks(store: DiscoveryStore, status = "pending") {
  return store.db
    .prepare("SELECT role,source_url FROM tasks WHERE status=? ORDER BY role")
    .all(status);
}

describe("the worth-reading rule", () => {
  it("names municipal service requests and page furniture as out, and keeps unanticipated types", () => {
    expect(isWorthReadingType("Lead Paint Inspection (Req_Serv)")).toBe(false);
    expect(isWorthReadingType("https://schema.org/BreadcrumbList")).toBe(false);
    expect(isWorthReadingType("WebPage")).toBe(false);
    expect(isWorthReadingType("JobPosting")).toBe(true);
    expect(isWorthReadingType("MusicEvent")).toBe(true);
    expect(isWorthReadingType("Unanticipated infrastructure")).toBe(true);
  });

  it("sets aside open-data categories that hold street and service data", () => {
    expect(isWorthReadingDatasetCategory("Quality of Life")).toBe(false);
    expect(isWorthReadingDatasetCategory("Transportation")).toBe(false);
    expect(
      isWorthReadingDatasetCategory("Economic & Neighborhood Development"),
    ).toBe(true);
    expect(isWorthReadingDatasetCategory(undefined)).toBe(true);
    expect(
      socrataDatasetId(
        "https://data.buffalony.gov/resource/kx7h-247x.json?$limit=100",
      ),
    ).toBe("kx7h-247x");
    expect(
      socrataDatasetId("https://data.ny.gov/api/views/fu56-qujc.json"),
    ).toBe("fu56-qujc");
  });

  it("does not follow catalog datasets in an out category", () => {
    const row = (id: string, category: string) => ({
      resource: { id, columns_field_name: ["name"] },
      metadata: { domain: "data.buffalony.gov" },
      classification: { domain_category: category },
    });
    const result = extractDocument({
      url: "https://data.buffalony.gov/api/catalog/v1",
      contentType: "application/json",
      observedAt: stamp,
      body: JSON.stringify({
        resultSetSize: 2,
        results: [
          row("kx7h-247x", "Quality of Life"),
          row("xu7s-vsr5", "Economic & Neighborhood Development"),
        ],
      }),
    });
    const datasets = result.links.map((link) => socrataDatasetId(link.url));
    expect(datasets).toContain("xu7s-vsr5");
    expect(datasets).not.toContain("kx7h-247x");
  });

  it("keeps registry sources and careers or events listings worth searching", () => {
    expect(isListingSource("https://careers.rich.com/", 0)).toBe(true);
    expect(isListingSource("https://www.graham-mfg.com/careers", 1)).toBe(true);
    expect(
      isListingSource("https://example.icims.com/jobs/search?q=tonawanda", 1),
    ).toBe(true);
    expect(isListingSource("https://jobs.lever.co/acme/458016dc-7600", 1)).toBe(
      false,
    );
  });

  it("investigates failed reads only from sources that mattered", () => {
    const base = {
      url: "https://employer.example/careers",
      reason: "HTTP 404",
      depth: 0,
      observations: 0,
    };
    expect(failureRule(base)).toBeNull();
    expect(failureRule({ ...base, reason: "robots_disallowed" })).toMatch(
      /robots/,
    );
    expect(failureRule({ ...base, httpStatus: 429 })).toMatch(/429/);
    expect(
      failureRule({ ...base, url: "https://www.linkedin.com/company/x" }),
    ).toMatch(/social/);
    expect(failureRule({ ...base, depth: 2 })).toMatch(/never produced/);
    expect(failureRule({ ...base, depth: 2, observations: 3 })).toBeNull();
  });
});

describe("the engine applies the rule", () => {
  it("makes no review work from a source that states only service requests", async () => {
    const { engine, store } = setup();
    const dataset = "https://data.example.gov/resource/abcd-1234.json";
    engine.addSource(dataset, "https://data.example.gov/", "linked page", 1);
    const summary = await engine.cycle({
      now,
      acquire: async (url) => acquired(url),
      extract: () =>
        extraction([record("Lead Paint Inspection (Req_Serv)", "lead-1")]),
      urls: [dataset],
    });
    expect(summary.newRecords).toBe(1);
    expect(tasks(store)).toEqual([]);
    expect(
      store.db.prepare("SELECT gain FROM sources WHERE url=?").get(dataset),
    ).toMatchObject({ gain: 0 });
  });

  it("makes review work from a source that states a role", async () => {
    const { engine, store } = setup();
    engine.seed();
    await engine.cycle({
      maxSources: 1,
      now,
      acquire: async (url) => acquired(url),
      extract: () => extraction([record("JobPosting", "role-1")]),
    });
    expect(tasks(store).map((task) => task["role"])).toEqual([
      "relationship-discovery",
      "source-discovery",
    ]);
  });

  it("parks a source that answers 429 for 7 days without making a task", async () => {
    const { engine, store } = setup();
    engine.seed();
    await engine.cycle({
      maxSources: 1,
      now,
      acquire: async (url) =>
        acquired(url, {
          status: "failed",
          body: undefined,
          httpStatus: 429,
          reason: "HTTP 429",
        }),
    });
    expect(tasks(store)).toEqual([]);
    const due = Number(
      store.db
        .prepare("SELECT next_due FROM sources WHERE url=?")
        .get(region.seeds[0]!)?.["next_due"],
    );
    expect(due).toBe(now() + 7 * 86_400_000);
  });

  it("re-reads exactly the named sources and skips unknown ones", async () => {
    const { engine } = setup();
    engine.seed();
    engine.addSource("https://example.org/feed", null, "feed");
    const acquire = vi.fn<typeof acquireSource>(async (url) => acquired(url));
    const summary = await engine.cycle({
      now,
      acquire,
      extract: () => extraction(),
      urls: [
        "https://example.org/feed",
        "https://unknown.example/",
        "https://example.org/",
      ],
    });
    expect(summary.attempted).toBe(2);
    expect(acquire.mock.calls.map((call) => call[0])).toEqual([
      "https://example.org/feed",
      "https://example.org/",
    ]);
  });
});

describe("the daily pass", () => {
  function insertTask(
    store: DiscoveryStore,
    id: string,
    sourceUrl: string,
    role: string,
    reason: string,
    evidence = "{}",
  ) {
    store.db
      .prepare(
        "INSERT INTO tasks(id,source_url,role,reason,evidence,created_at) VALUES(?,?,?,?,?,?)",
      )
      .run(id, sourceUrl, role, reason, evidence, stamp);
  }

  it("filters the backlog the rule rejects, keeps the rest, and can put it all back", () => {
    const { engine, store, dir } = setup();
    engine.addSource("https://employer.example/careers", null, "registry");
    engine.addSource(
      "https://deep.example/page",
      "https://employer.example/careers",
      "linked page",
      2,
    );
    engine.addSource(
      "https://data.buffalony.gov/resource/kx7h-247x.json",
      null,
      "Socrata dataset API from catalog identity",
    );
    // A stored catalog page says kx7h-247x is Quality of Life data.
    mkdirSync(join(dir, "blobs"), { recursive: true });
    const blob = join(dir, "blobs", "catalog.txt.gz");
    writeFileSync(
      blob,
      gzipSync(
        JSON.stringify({
          results: [
            {
              resource: { id: "kx7h-247x" },
              classification: { domain_category: "Quality of Life" },
            },
          ],
        }),
      ),
    );
    store.db
      .prepare(
        "INSERT INTO observations (id,run_id,source_url,observed_at,status,blob_path,complete,bytes,duration_ms,requests) VALUES(?,?,?,?,?,?,?,?,?,?)",
      )
      .run(
        "obs-catalog",
        "run",
        "https://data.buffalony.gov/api/catalog/v1",
        stamp,
        "ok",
        blob,
        1,
        1,
        1,
        1,
      );
    insertTask(
      store,
      "keep-failure",
      "https://employer.example/careers",
      "failure-investigation",
      "HTTP 404",
    );
    insertTask(
      store,
      "robots",
      "https://employer.example/careers",
      "failure-investigation",
      "robots_disallowed",
    );
    insertTask(
      store,
      "deep-failure",
      "https://deep.example/page",
      "failure-investigation",
      "HTTP 404",
    );
    insertTask(
      store,
      "lead-paint",
      "https://data.buffalony.gov/resource/kx7h-247x.json",
      "source-discovery",
      "Investigate",
    );

    const dryRun = triageTasks(engine, false);
    expect(dryRun.kept).toEqual({ "failure-investigation": 1 });
    expect(Object.values(dryRun.filtered).reduce((a, b) => a + b, 0)).toBe(3);
    expect(dryRun.deferredSources).toBe(1);
    expect(tasks(store)).toHaveLength(4);

    triageTasks(engine, true);
    expect(tasks(store)).toEqual([
      {
        role: "failure-investigation",
        source_url: "https://employer.example/careers",
      },
    ]);
    expect(tasks(store, "filtered")).toHaveLength(3);
    expect(
      store.db
        .prepare("SELECT status,last_error FROM sources WHERE url=?")
        .get("https://data.buffalony.gov/resource/kx7h-247x.json"),
    ).toMatchObject({
      status: "deferred",
      last_error: "worth-reading: Quality of Life",
    });

    expect(restoreFilteredTasks(engine)).toEqual({ tasks: 3, sources: 1 });
    expect(tasks(store)).toHaveLength(4);
  });

  it("resolves likely duplicates without deleting them, undoes, and checks the pass", async () => {
    const { engine, store } = setup();
    engine.seed();
    engine.setBaseline({
      observedAt: stamp,
      urls: [],
      entityNames: [],
      recordTitles: ["software engineer"],
      counts: {},
      complete: true,
      limitations: [],
    });
    await engine.cycle({
      maxSources: 1,
      now,
      acquire: async (url) => acquired(url),
      extract: () =>
        extraction([record("JobPosting", "role-1", "Software Engineer")]),
    });
    const [duplicate] = likelyDuplicates(engine);
    expect(duplicate).toMatchObject({ title: "Software Engineer" });
    const recordId = String(duplicate!["id"]);

    const batch = selectBatch(engine, { now: new Date(Date.parse(stamp) - 1) });
    expect(batch.taskIds).toHaveLength(1);
    expect(checkPass(engine, batch).pass).toBe(false);

    resolveDuplicate(engine, {
      recordId,
      decision: "same",
      sameAs: "https://buffaloprojects.com/jobs/software-engineer",
      reason: "Same employer, title and location",
    });
    expect(likelyDuplicates(engine)).toEqual([]);
    expect(
      store.db.prepare("SELECT 1 FROM records WHERE id=?").get(recordId),
    ).toBeTruthy();
    store.db
      .prepare("UPDATE tasks SET status='resolved' WHERE id=?")
      .run(batch.taskIds[0]!);
    expect(checkPass(engine, batch)).toMatchObject({ pass: true });

    expect(undoResolution(engine, recordId)).toBe(true);
    expect(likelyDuplicates(engine)).toHaveLength(1);
    expect(() =>
      resolveDuplicate(engine, {
        recordId: "missing",
        decision: "different",
        reason: "x",
      }),
    ).toThrow(/No record/);
  });

  it("proposes decisions for likely duplicates from the live index", async () => {
    const { engine } = setup();
    engine.seed();
    engine.setBaseline({
      observedAt: stamp,
      urls: [],
      entityNames: [],
      recordTitles: ["open skating", "software engineer"],
      counts: {},
      complete: true,
      limitations: [],
    });
    const skate = (id: string, dtstart: string) => ({
      ...record("VEVENT", id, "Open Skating"),
      data: { summary: "Open Skating", dtstart },
    });
    await engine.cycle({
      maxSources: 1,
      now,
      acquire: async (url) => acquired(url),
      extract: () =>
        extraction([
          skate("past", "2025-01-10T15:00:00Z"),
          skate("listed", "2026-11-23T15:00:00Z"),
          skate("later", "2027-03-01T15:00:00Z"),
          {
            ...record("JobPosting", "role", "Software Engineer"),
            data: { hiringOrganization: { name: "Acme" } },
          },
        ]),
    });
    const live = {
      events: vi.fn(async (_query: string, from: string) =>
        from <= "2026-11-23"
          ? [
              {
                id: "open-skating-2026-11-23",
                name: "Open Skating",
                startDate: "2026-11-23",
              },
              {
                id: "open-skating-2027-02-17",
                name: "Open Skating",
                startDate: "2027-02-17",
              },
            ].filter((event) => event.startDate >= from)
          : [],
      ),
      jobs: vi.fn(async () => [
        {
          id: "acme:1",
          title: "Software Engineer",
          employer: "Acme",
          url: "https://acme.example/jobs/1",
        },
      ]),
    };
    const { resolutions, review } = await proposeDuplicateResolutions(
      engine,
      live,
      "2026-11-19",
    );
    expect(review).toEqual([]);
    expect(
      resolutions.map((resolution) => [
        resolution.decision,
        "sameAs" in resolution ? resolution.sameAs : null,
      ]),
    ).toEqual(
      expect.arrayContaining([
        ["different", null],
        ["same", "https://buffaloprojects.com/events/open-skating-2026-11-23"],
        ["different", null],
        ["same", "https://acme.example/jobs/1"],
      ]),
    );
    expect(resolutions).toHaveLength(4);
    expect(
      resolutions.find((resolution) =>
        resolution.reason.includes("2027-03-01"),
      ),
    ).toMatchObject({ decision: "different" });
  });
});
