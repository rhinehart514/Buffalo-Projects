// @vitest-environment node
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { afterEach, describe, expect, it } from "vitest";

import { RegionalDiscoveryEngine } from "./engine";
import { stableHash } from "./graph";
import type { JsonValue } from "./integrations";
import { rebuildProjections } from "./reindex";
import { DiscoveryStore } from "./store";

const cleanups: Array<() => void> = [];
afterEach(() => {
  cleanups
    .splice(0)
    .reverse()
    .forEach((cleanup) => cleanup());
});
function setup() {
  const dir = mkdtempSync(join(tmpdir(), "discovery-reindex-"));
  cleanups.push(() => rmSync(dir, { recursive: true, force: true }));
  const store = new DiscoveryStore(":memory:");
  cleanups.push(() => store.close());
  const engine = new RegionalDiscoveryEngine(
    store,
    { id: "wny", name: "WNY", terms: ["Buffalo"], seeds: [] },
    dir,
  );
  function observation(
    source: string,
    payload: JsonValue,
    at: string,
    mechanism = "json",
    responseUrl?: string,
  ) {
    engine.addSource(source, null, "test");
    const body = JSON.stringify(payload);
    const hash = stableHash(body);
    const path = join(dir, `${hash}.txt.gz`);
    writeFileSync(path, gzipSync(body));
    const id = randomUUID();
    store.db.prepare("INSERT INTO runs(id,started_at) VALUES(?,?)").run(id, at);
    store.db
      .prepare("INSERT INTO observations VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .run(
        id,
        id,
        source,
        at,
        "ok",
        200,
        hash,
        path,
        mechanism,
        1,
        body.length,
        1,
        1,
        null,
      );
    if (responseUrl) {
      store.db.exec(
        "CREATE TABLE IF NOT EXISTS observation_context(observation_id TEXT PRIMARY KEY,response_url TEXT NOT NULL,content_type TEXT NOT NULL)",
      );
      store.db
        .prepare("INSERT INTO observation_context VALUES(?,?,?)")
        .run(id, responseUrl, "application/json");
    }
    return { id, path };
  }
  return { store, engine, observation };
}
const sourceA = "https://publisher.example/feed";
const sourceB = "https://syndication.example/feed";
const activity = "https://publisher.example/activity/1";
const raw = (amount = 100) => [
  {
    "@id": activity,
    "@type": "UnexpectedActivity",
    name: "Buffalo expansion",
    amount,
    location: "Buffalo, NY",
    organizer: { name: "Lab", url: "https://lab.example/" },
  },
];

describe("observation-backed projection rebuilding", () => {
  it("reconciles old IDs and compares changes inside each source, preserving immutable acquisition history", () => {
    const { store, engine, observation } = setup();
    engine.setBaseline({
      observedAt: "2026-11-04T09:00:00Z",
      urls: [activity + "?utm_source=baseline"],
      entityNames: [],
      complete: false,
      counts: {},
      limitations: ["API cap"],
    });
    observation(sourceA, raw(), "2026-11-04T10:00:00Z");
    observation(sourceB, raw(101), "2026-11-04T10:01:00Z");
    observation(sourceA, raw(), "2026-11-04T10:02:00Z");
    observation(sourceA, raw(102), "2026-11-04T10:03:00Z");
    store.db
      .prepare("INSERT INTO records VALUES(?,?,?,?,?,?,?,?,?,?,?,?)")
      .run(
        "obsolete-id",
        "wny",
        sourceA,
        activity,
        "Legacy",
        "Old duplicate",
        "old",
        "{}",
        "[]",
        "old",
        "old",
        0,
      );
    engine.task(sourceA, "integration", "preserve task", {});
    const result = rebuildProjections(engine);
    expect(result).toMatchObject({
      observations: 4,
      records: 1,
      versions: 4,
      entities: 2,
      edges: 12,
    });
    expect(
      store.db
        .prepare("SELECT change_kind FROM versions ORDER BY rowid")
        .all()
        .map((r) => r["change_kind"]),
    ).toEqual(["first-observed", "corroborating", "unchanged", "changed"]);
    expect(
      store.db.prepare("SELECT id FROM records WHERE id='obsolete-id'").get(),
    ).toBeUndefined();
    expect(
      store.db
        .prepare("SELECT baseline_match,first_seen,last_seen FROM records")
        .get(),
    ).toMatchObject({
      baseline_match: 1,
      first_seen: "2026-11-04T10:00:00Z",
      last_seen: "2026-11-04T10:03:00Z",
    });
    expect(
      store.db.prepare("SELECT count(*) AS n FROM tasks").get()?.["n"],
    ).toBe(1);
    expect(
      store.db.prepare("SELECT count(*) AS n FROM runs").get()?.["n"],
    ).toBe(4);
    expect(rebuildProjections(engine)).toEqual({ ...result, newSources: 0 });
  });

  it("discovers newly supported infrastructure links from retained raw evidence without fetching", () => {
    const { store, engine, observation } = setup();
    observation(
      "https://api.us.socrata.com/api/catalog/v1?search_context=data.buffalony.gov",
      {
        results: [
          {
            resource: { id: "abcd-1234", name: "Buffalo dataset" },
            metadata: { domain: "data.buffalony.gov" },
          },
        ],
      },
      "2026-11-04T10:00:00Z",
    );
    const replay = rebuildProjections(engine);
    expect(replay.newSources).toBeGreaterThanOrEqual(2);
    expect(
      store.db
        .prepare(
          "SELECT parent FROM sources WHERE url LIKE '%/api/views/abcd-1234.json%'",
        )
        .get()?.["parent"],
    ).toBe(
      "https://api.us.socrata.com/api/catalog/v1?search_context=data.buffalony.gov",
    );
    expect(rebuildProjections(engine).newSources).toBe(0);
  });

  it("rolls the entire rebuild back when retained evidence is missing or corrupt", () => {
    const { store, engine, observation } = setup();
    observation(sourceA, raw(), "2026-11-04T10:00:00Z");
    rebuildProjections(engine);
    const before = store.db.prepare("SELECT * FROM records").all();
    const broken = observation(sourceA, raw(200), "2026-11-04T11:00:00Z");
    rmSync(broken.path);
    expect(() => rebuildProjections(engine)).toThrow(
      "Cannot replay observation",
    );
    expect(store.db.prepare("SELECT * FROM records").all()).toEqual(before);
    expect(
      store.db.prepare("SELECT count(*) AS n FROM versions").get()?.["n"],
    ).toBe(1);
    writeFileSync(broken.path, gzipSync("{}"));
    expect(() => rebuildProjections(engine)).toThrow(
      "evidence hash does not match",
    );
    expect(store.db.prepare("SELECT * FROM records").all()).toEqual(before);
  });

  it("refuses an active lease and excludes people and out-of-region records", () => {
    const { store, engine, observation } = setup();
    observation(
      sourceA,
      [
        { ...raw()[0], "@type": "Person" },
        {
          ...raw()[0],
          "@id": "https://example.org/chicago",
          name: "Chicago activity",
          location: "Chicago, IL",
        },
      ],
      "2026-11-04T10:00:00Z",
    );
    store.db
      .prepare("INSERT INTO metadata VALUES('cycle-lease',?)")
      .run(JSON.stringify({ until: Date.now() + 60000 }));
    expect(() => rebuildProjections(engine)).toThrow("cycle is running");
    store.db.prepare("DELETE FROM metadata WHERE key='cycle-lease'").run();
    expect(rebuildProjections(engine)).toMatchObject({
      observations: 1,
      records: 0,
      entities: 0,
      edges: 0,
    });
  });

  it("uses exact retained recipe versions and refuses a missing recipe", () => {
    const { store, engine, observation } = setup();
    const obs = observation(
      sourceA,
      {
        payload: [
          { ref: "1", headline: "Unexpected Buffalo output", city: "Buffalo" },
        ],
      },
      "2026-11-04T10:00:00Z",
      "recipe:learned:v1",
    );
    expect(() => rebuildProjections(engine)).toThrow(
      "requires a missing recipe",
    );
    const recipe = {
      id: "learned",
      sourceUrl: sourceA,
      version: 1,
      mechanism: "json-path",
      recordsPath: ["payload"],
      idField: "ref",
      titleField: "headline",
      localityFields: ["city"],
    };
    store.db
      .prepare("INSERT INTO recipes VALUES(?,?,?,?,?,?)")
      .run("learned", sourceA, 1, JSON.stringify(recipe), obs.id, 0);
    expect(rebuildProjections(engine)).toMatchObject({
      records: 1,
      versions: 1,
    });
    expect(
      store.db.prepare("SELECT verified_runs FROM recipes").get()?.[
        "verified_runs"
      ],
    ).toBe(0);
  });

  it("retains recorded response URLs and content headers when context is available", () => {
    const { store, engine, observation } = setup();
    const redirected = "https://publisher.example/canonical";
    observation(
      sourceA,
      [{ id: "row-1", title: "Buffalo discovery", location: "Buffalo" }],
      "2026-11-04T10:00:00Z",
      "json",
      redirected,
    );
    rebuildProjections(engine);
    expect(
      store.db.prepare("SELECT canonical_url FROM records").get()?.[
        "canonical_url"
      ],
    ).toBe(redirected);
    const metadata = store.db
      .prepare("SELECT value FROM metadata WHERE key='projection-reindex'")
      .get();
    expect(JSON.parse(String(metadata?.["value"])).inferredContexts).toBe(0);
  });
});
