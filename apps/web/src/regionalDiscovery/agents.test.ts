// @vitest-environment node
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { acquireSource } from "./acquire";
import {
  reviewProposal as reviewActualProposal,
  type AgentProposal,
} from "./agents";
const acquire = vi.fn<typeof acquireSource>();
import { RegionalDiscoveryEngine } from "./engine";
import { applyRecipe, recipeSchema, type IntegrationRecipe } from "./recipes";
import { DiscoveryStore } from "./store";

function reviewProposal(
  engine: RegionalDiscoveryEngine,
  proposal: AgentProposal,
) {
  return reviewActualProposal(engine, proposal, { acquire });
}
const source = "https://example.org/api";
const timestamp = "2026-11-04T12:00:00Z";
const recipe: IntegrationRecipe = {
  id: "discovered-custom-api",
  sourceUrl: source,
  version: 1,
  mechanism: "json-path",
  recordsPath: ["items"],
  idField: "key",
  titleField: "label",
  urlField: "permalink",
  typeField: "kind",
  localityFields: ["where"],
};
const cleanups: Array<() => void> = [];
beforeEach(() => {
  acquire.mockReset();
});
afterEach(() => {
  for (const cleanup of cleanups.splice(0).reverse()) {
    cleanup();
  }
});
async function setup() {
  const dir = mkdtempSync(join(tmpdir(), "regional-agent-test-"));
  cleanups.push(() => rmSync(dir, { recursive: true, force: true }));
  const store = new DiscoveryStore(":memory:");
  cleanups.push(() => store.close());
  const engine = new RegionalDiscoveryEngine(
    store,
    { id: "wny-test", name: "WNY test", terms: ["Buffalo"], seeds: [source] },
    join(dir, "blobs"),
  );
  engine.seed();
  await engine.cycle({
    maxSources: 1,
    now: () => Date.parse(timestamp),
    acquire: async (url) => ({
      url,
      status: "ok",
      body: "{}",
      contentType: "application/json",
      observedAt: timestamp,
      requests: 2,
      bytes: 2,
      durationMs: 5,
    }),
    extract: () => ({
      mechanism: "unknown",
      records: [],
      links: [],
      complete: false,
    }),
  });
  const task = store.db.prepare("SELECT id FROM tasks").get()!;
  const observation = store.db.prepare("SELECT id FROM observations").get()!;
  return {
    engine,
    store,
    taskId: String(task["id"]),
    evidenceObservationId: String(observation["id"]),
  };
}
function mockDocument(items: unknown[]) {
  acquire.mockResolvedValue({
    url: source,
    status: "ok",
    body: JSON.stringify({ items }),
    contentType: "application/json",
    observedAt: timestamp,
    requests: 2,
    bytes: 123,
    durationMs: 5,
  });
}

describe("regional integration agent boundary", () => {
  it("permits bounded data selectors and rejects executable recipes, extra authority and unsupported mechanisms", () => {
    expect(recipeSchema.parse(recipe)).toEqual(recipe);
    for (const invalid of [
      { ...recipe, code: "process.exit()" },
      { ...recipe, headers: { Authorization: "secret" } },
      { ...recipe, mechanism: "javascript" },
      { ...recipe, recordsPath: Array.from({ length: 11 }, () => "nested") },
      { ...recipe, id: "../../escaped" },
      { ...recipe, version: 0 },
    ]) {
      expect(recipeSchema.safeParse(invalid).success).toBe(false);
    }
  });

  it("applies source-defined categories without a category allowlist and preserves raw evidence", () => {
    const raw = {
      key: 44,
      label: "Buffalo river sensor calibration",
      kind: "UnexpectedCalibration",
      where: { city: "Buffalo", region: "NY" },
      permalink: "https://example.org/calibration/44",
      unfamiliarField: { result: "source supplied" },
    };
    const extracted = applyRecipe(
      {
        url: source,
        body: JSON.stringify({ items: [raw] }),
        contentType: "application/json",
        observedAt: timestamp,
      },
      recipe,
    );
    expect(extracted.records[0]).toMatchObject({
      externalId: "44",
      type: "UnexpectedCalibration",
      title: raw.label,
      data: raw,
    });
    expect(extracted.records[0]?.localityText).toContain("Buffalo");
    expect(extracted.complete).toBe(false);
  });

  it("requires a pending task and refuses arbitrary observation authority", async () => {
    const { engine, store, taskId, evidenceObservationId } = await setup();
    await expect(
      reviewProposal(engine, {
        action: "source",
        taskId: "invented-task",
        evidenceObservationId,
        url: "https://new.example/feed",
        reason: "a feed",
      }),
    ).rejects.toThrow("pending agent task");
    await expect(
      reviewProposal(engine, {
        action: "source",
        taskId,
        evidenceObservationId: "invented-observation",
        url: "https://new.example/feed",
        reason: "a feed",
      }),
    ).rejects.toThrow("task source");
    expect(
      store.db.prepare("SELECT count(*) AS n FROM sources").get()?.["n"],
    ).toBe(1);
  });

  it("does not accept an observation from another source even when its identifier exists", async () => {
    const { engine, store, taskId } = await setup();
    engine.addSource("https://other.example/feed", null, "test source");
    await engine.cycle({
      maxSources: 1,
      now: () => Date.parse(timestamp),
      acquire: async (url) => ({
        url,
        status: "failed",
        reason: "503",
        httpStatus: 503,
        observedAt: timestamp,
        requests: 1,
        bytes: 0,
        durationMs: 5,
      }),
    });
    const other = store.db
      .prepare("SELECT id FROM observations WHERE source_url=?")
      .get("https://other.example/feed")!;
    await expect(
      reviewProposal(engine, {
        action: "hypothesis",
        taskId,
        evidenceObservationId: String(other["id"]),
        claim: "Potential expansion",
      }),
    ).rejects.toThrow("task source");
  });

  it("adds a source with its observed parent and reason without granting collection/publication authority", async () => {
    const { engine, store, taskId, evidenceObservationId } = await setup();
    const result = await reviewProposal(engine, {
      action: "source",
      taskId,
      evidenceObservationId,
      url: "https://new.example/feed?utm_source=test",
      reason: "Alternate feed identified in the evidence",
    });
    expect(result).toMatchObject({
      accepted: true,
      authority: "acquisition policy still required",
    });
    expect(
      store.db
        .prepare("SELECT parent,depth,reason,status FROM sources WHERE url=?")
        .get("https://new.example/feed"),
    ).toMatchObject({
      parent: source,
      depth: 1,
      reason: "Alternate feed identified in the evidence",
      status: "pending",
    });
    expect(acquire).not.toHaveBeenCalled();
    expect(
      store.db
        .prepare("SELECT status,result FROM tasks WHERE id=?")
        .get(taskId),
    ).toMatchObject({ status: "resolved" });
    await expect(
      reviewProposal(engine, {
        action: "source",
        taskId,
        evidenceObservationId,
        url: "https://another.example/",
        reason: "Retry closed task",
      }),
    ).rejects.toThrow("pending agent task");
  });

  it("keeps inferred possibilities in operator task results without fabricating verified records or entities", async () => {
    const { engine, store, taskId, evidenceObservationId } = await setup();
    const result = await reviewProposal(engine, {
      action: "hypothesis",
      taskId,
      evidenceObservationId,
      claim:
        "An award may imply future recruiting needs; no hiring is established.",
    });
    expect(result).toMatchObject({
      accepted: true,
      status: "inferred",
      publication: "private operator task only",
      evidenceObservationId,
    });
    expect(
      store.db.prepare("SELECT count(*) AS n FROM records").get()?.["n"],
    ).toBe(0);
    expect(
      store.db.prepare("SELECT count(*) AS n FROM entities").get()?.["n"],
    ).toBe(0);
    expect(
      JSON.parse(
        String(
          store.db.prepare("SELECT result FROM tasks WHERE id=?").get(taskId)?.[
            "result"
          ],
        ),
      ).result.status,
    ).toBe("inferred");
  });

  it("validates an integration against fresh evidence before activating its repeatable recipe", async () => {
    const { engine, store, taskId, evidenceObservationId } = await setup();
    mockDocument([
      {
        key: 1,
        label: "Buffalo river sensor calibration",
        where: "Buffalo, NY",
        kind: "UnexpectedCalibration",
      },
    ]);
    const result = await reviewProposal(engine, {
      action: "recipe",
      taskId,
      evidenceObservationId,
      recipe,
    });
    expect(acquire).toHaveBeenCalledWith(source);
    expect(result).toMatchObject({
      accepted: true,
      records: 1,
      inRegion: 1,
      verifiedRuns: 0,
      validationRequests: 2,
    });
    expect(
      store.db
        .prepare("SELECT source_url,verified_runs,observation_id FROM recipes")
        .get(),
    ).toMatchObject({
      source_url: source,
      verified_runs: 0,
      observation_id: evidenceObservationId,
    });
    expect(
      store.db
        .prepare("SELECT next_due FROM sources WHERE url=?")
        .get(source)?.["next_due"],
    ).toBe(0);
    expect(
      store.db.prepare("SELECT count(*) AS n FROM records").get()?.["n"],
    ).toBe(0);
  });

  it("rejects target switching, failed access and nonregional recipes without resolving the pending task", async () => {
    const { engine, store, taskId, evidenceObservationId } = await setup();
    await expect(
      reviewProposal(engine, {
        action: "recipe",
        taskId,
        evidenceObservationId,
        recipe: { ...recipe, sourceUrl: "https://other.example/" },
      }),
    ).rejects.toThrow("task source");
    acquire.mockResolvedValue({
      url: source,
      status: "blocked",
      reason: "robots disallow",
      requests: 1,
      bytes: 0,
      durationMs: 2,
      observedAt: timestamp,
    });
    await expect(
      reviewProposal(engine, {
        action: "recipe",
        taskId,
        evidenceObservationId,
        recipe,
      }),
    ).rejects.toThrow("validation acquisition failed");
    mockDocument([
      { key: 1, label: "Albany calibration", where: "Albany, NY" },
    ]);
    await expect(
      reviewProposal(engine, {
        action: "recipe",
        taskId,
        evidenceObservationId,
        recipe,
      }),
    ).rejects.toThrow("explicit region evidence");
    expect(
      store.db.prepare("SELECT count(*) AS n FROM recipes").get()?.["n"],
    ).toBe(0);
    expect(
      store.db.prepare("SELECT status FROM tasks WHERE id=?").get(taskId)?.[
        "status"
      ],
    ).toBe("pending");
  });
});
