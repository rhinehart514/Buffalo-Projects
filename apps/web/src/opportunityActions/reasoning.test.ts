// @vitest-environment node
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";
import { z } from "zod";

import { RegionalDiscoveryEngine } from "../regionalDiscovery/engine";
import { DiscoveryStore } from "../regionalDiscovery/store";

import type { ActionOpportunity, OpportunityVerification } from "./contracts";
import {
  enqueueOpportunityResearch,
  proposeOpportunity,
  verifyOpportunityProposal,
  publishOpportunityProposal,
  reportOpportunityResearch,
} from "./reasoning";

const now = Date.parse("2026-11-04T12:00:00.000Z");
const active: OpportunityVerification = {
  status: "verified",
  checkedAt: new Date(now).toISOString(),
  reasons: [],
  sources: [],
};
const cleanup: Array<() => void> = [];
afterEach(() => {
  for (const fn of cleanup.splice(0).reverse()) {
    fn();
  }
});
function setup() {
  const dir = mkdtempSync(join(tmpdir(), "opportunity-reasoning-"));
  const store = new DiscoveryStore(":memory:");
  const engine = new RegionalDiscoveryEngine(
    store,
    { id: "wny", name: "Western New York", terms: ["Buffalo"], seeds: [] },
    join(dir, "blobs"),
  );
  cleanup.push(
    () => rmSync(dir, { recursive: true, force: true }),
    () => store.close(),
  );
  const add = (id: string, type: string, url: string) => {
    engine.addSource(url, null, "seed");
    store.db
      .prepare("INSERT INTO observations VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .run(
        `obs-${id}`,
        "run",
        url,
        new Date(now).toISOString(),
        "ok",
        200,
        "hash",
        null,
        "json",
        1,
        100,
        20,
        1,
        null,
      );
    store.db
      .prepare("INSERT INTO records VALUES(?,?,?,?,?,?,?,?,?,?,?,?)")
      .run(
        id,
        "wny",
        url,
        url,
        type,
        `Buffalo ${type}`,
        "hash",
        JSON.stringify({ name: `Buffalo ${type}`, year: 2006 }),
        new Date(now).toISOString(),
        new Date(now).toISOString(),
        new Date(now).toISOString(),
        0,
      );
    store.db
      .prepare("INSERT INTO versions VALUES(?,?,?,?,?)")
      .run(id, `obs-${id}`, "hash", "{}", "first-observed");
  };
  add("a", "Unanticipated infrastructure", "https://example.org/a");
  add("b", "Different system", "https://other.example.org/b");
  add("c", "Isolated input", "https://third.example.org/c");
  store.db
    .prepare("INSERT INTO edges VALUES(?,?,?,?,?,?)")
    .run(
      "a",
      "publisher",
      "shared-entity",
      "verified",
      "data.publisher",
      "obs-a",
    );
  store.db
    .prepare("INSERT INTO edges VALUES(?,?,?,?,?,?)")
    .run(
      "b",
      "recipient",
      "shared-entity",
      "verified",
      "data.recipient",
      "obs-b",
    );
  return { engine, store, dir };
}
function candidate(): ActionOpportunity {
  return {
    schemaVersion: 1,
    id: "unexpected-action",
    revision: 1,
    title: "Build a useful tool from public inputs",
    summary:
      "Investigate a source-backed output without claiming buyer demand.",
    region: "Western New York",
    opportunityType: "An unexpected source-defined possibility",
    origin: "build-invitation",
    who: "A builder willing to validate usefulness.",
    actionLabel: "Create a first version",
    expectedOutput: "A working, evidence-linked output.",
    deadline: null,
    validUntil: "2027-01-01T00:00:00.000Z",
    eligibility: [],
    constraints: ["No outreach authorized."],
    hypotheses: ["Whether anyone needs this remains unproved."],
    sources: [
      {
        id: "source-a",
        label: "Public input",
        url: "https://example.org/a",
        checks: [
          {
            kind: "text-includes",
            expected: "Published public input available",
          },
        ],
        facts: ["The source publishes this input."],
        limitations: [],
      },
    ],
    steps: [
      {
        id: "validate",
        title: "Validate the need",
        instruction: "Use authorized research before making claims.",
        evidenceRequired: "An observed response.",
      },
    ],
    skills: [],
    starter: {
      kind: "research-workbook",
      datasets: [],
      questions: ["Who benefits?"],
      notes: [],
    },
    discovery: {
      recordIds: ["a"],
      observationIds: ["obs-a"],
      reasoning:
        "A useful investigation can begin; no demand conclusion is justified.",
    },
  };
}
async function verified(engine: RegionalDiscoveryEngine, value = candidate()) {
  enqueueOpportunityResearch(engine, { limit: 3 });
  proposeOpportunity(engine, value);
  await verifyOpportunityProposal(engine, value.id, {
    verify: async () => active,
    now: () => now,
  });
}

describe("open opportunity reasoning pipeline", () => {
  it("bounds work, preserves unexpected types and only groups evidenced common graph objects", () => {
    const { engine, store } = setup();
    const result = enqueueOpportunityResearch(engine, { limit: 2 });
    expect(result).toMatchObject({ created: 2, crossSource: 1 });
    const tasks = store.db
      .prepare("SELECT evidence FROM tasks WHERE role='opportunity-reasoning'")
      .all()
      .map((row) =>
        z
          .object({
            recordIds: z.array(z.string()),
            records: z.array(z.object({ declaredType: z.string() })),
            constraints: z.array(z.string()),
          })
          .parse(JSON.parse(String(row["evidence"]))),
      );
    const connected = tasks.find((task) => task.recordIds.includes("a"))!;
    expect(connected.recordIds.sort()).toEqual(["a", "b"]);
    expect(connected.records.map((r) => r.declaredType)).toContain(
      "Unanticipated infrastructure",
    );
    expect(connected.constraints.join(" ")).toContain(
      "Historical awards are not open funding",
    );
    expect(
      tasks.find((task) => task.recordIds.includes("c"))?.recordIds,
    ).toEqual(["c"]);
    expect(enqueueOpportunityResearch(engine, { limit: 0 }).created).toBe(0);
    expect(() =>
      enqueueOpportunityResearch(engine, { limit: Number.NaN }),
    ).toThrow("finite");
  });
  it("deduplicates unchanged investigation tasks", () => {
    const { engine, store } = setup();
    enqueueOpportunityResearch(engine, { limit: 3 });
    const count = store.db.prepare("SELECT count(*) n FROM tasks").get()?.["n"];
    enqueueOpportunityResearch(engine, { limit: 3 });
    expect(store.db.prepare("SELECT count(*) n FROM tasks").get()?.["n"]).toBe(
      count,
    );
  });
  it("requires real task, records and related successful observations before proposal persistence", () => {
    const { engine, store } = setup();
    expect(() => proposeOpportunity(engine, candidate())).toThrow("pending");
    enqueueOpportunityResearch(engine, { limit: 3 });
    expect(() =>
      proposeOpportunity(engine, {
        ...candidate(),
        discovery: { ...candidate().discovery, recordIds: ["unknown"] },
      }),
    ).toThrow("Unknown regional");
    expect(() =>
      proposeOpportunity(engine, {
        ...candidate(),
        discovery: { ...candidate().discovery, observationIds: ["obs-c"] },
      }),
    ).toThrow("actual observation");
    expect(() =>
      proposeOpportunity(engine, {
        ...candidate(),
        sources: [
          { ...candidate().sources[0], url: "https://invented.example.org/" },
        ],
      }),
    ).toThrow("Acquire supplementary");
    const result = proposeOpportunity(engine, candidate());
    expect(result.status).toBe("proposed");
    expect(result.publication).toBe("none");
    expect(reportOpportunityResearch(engine).proposals).toHaveLength(1);
    expect(
      store.db.prepare("SELECT status FROM opportunity_proposals").get()?.[
        "status"
      ],
    ).toBe("proposed");
    expect(() => proposeOpportunity(engine, candidate())).toThrow("increase");
  });
  it("resolves prepared work without promoting it and retains revision authority only for that opportunity", () => {
    const { engine, store } = setup();
    enqueueOpportunityResearch(engine, { limit: 3 });
    proposeOpportunity(engine, candidate());
    const resolved = store.db
      .prepare("SELECT result FROM tasks WHERE status='resolved'")
      .all();
    expect(resolved).toHaveLength(1);
    expect(JSON.parse(String(resolved[0]?.["result"]))).toMatchObject({
      opportunityId: candidate().id,
    });
    expect(() =>
      proposeOpportunity(engine, { ...candidate(), id: "unrelated" }),
    ).toThrow("pending");
    expect(
      proposeOpportunity(engine, { ...candidate(), revision: 2 }).status,
    ).toBe("proposed");
  });
  it("records fresh verification failure without publishing", async () => {
    const { engine } = setup();
    enqueueOpportunityResearch(engine, { limit: 3 });
    proposeOpportunity(engine, candidate());
    const result = await verifyOpportunityProposal(engine, candidate().id, {
      verify: async () => ({
        ...active,
        status: "unavailable",
        reasons: ["Source unavailable."],
      }),
      now: () => now,
    });
    expect(result.status).toBe("failed");
    expect(result.publication).toBe("none");
  });
  it("refuses unreviewed or unverified publication and preserves an existing file", async () => {
    const { engine, dir } = setup();
    const outputPath = join(dir, "catalog.json");
    writeFileSync(outputPath, "[]\n");
    enqueueOpportunityResearch(engine, { limit: 3 });
    proposeOpportunity(engine, candidate());
    expect(() =>
      publishOpportunityProposal(engine, candidate().id, {
        reviewed: true,
        outputPath,
        now: () => now,
      }),
    ).toThrow("verified");
    await verifyOpportunityProposal(engine, candidate().id, {
      verify: async () => active,
      now: () => now,
    });
    expect(() =>
      publishOpportunityProposal(engine, candidate().id, {
        reviewed: false,
        outputPath,
        now: () => now,
      }),
    ).toThrow("review");
    expect(readFileSync(outputPath, "utf8")).toBe("[]\n");
  });
  it("rejects stale verification, future-dated verification and deadlines that pass after verification", async () => {
    const { engine, dir, store } = setup();
    await verified(engine);
    const outputPath = join(dir, "catalog.json");
    expect(() =>
      publishOpportunityProposal(engine, candidate().id, {
        reviewed: true,
        outputPath,
        now: () => now + 3600000,
      }),
    ).toThrow("Fresh");
    expect(() =>
      publishOpportunityProposal(engine, candidate().id, {
        reviewed: true,
        outputPath,
        now: () => now - 1,
      }),
    ).toThrow("Fresh");
    const expiring = {
      ...candidate(),
      deadline: new Date(now + 1000).toISOString(),
    };
    store.db
      .prepare("UPDATE opportunity_proposals SET definition=?")
      .run(JSON.stringify(expiring));
    expect(() =>
      publishOpportunityProposal(engine, candidate().id, {
        reviewed: true,
        outputPath,
        now: () => now + 1001,
      }),
    ).toThrow("Expired");
  });
  it("atomically writes only reviewed verified proposals and never performs deployment", async () => {
    const { engine, dir, store } = setup();
    await verified(engine);
    const outputPath = join(dir, "catalog.json");
    writeFileSync(outputPath, "[]\n");
    const result = publishOpportunityProposal(engine, candidate().id, {
      reviewed: true,
      outputPath,
      now: () => now,
    });
    expect(result.publicDeployment).toBe("not performed");
    expect(JSON.parse(readFileSync(outputPath, "utf8"))).toEqual([candidate()]);
    expect(
      store.db.prepare("SELECT status FROM opportunity_proposals").get()?.[
        "status"
      ],
    ).toBe("published");
  });
  it("validates the target catalog before replacement and retains its bytes on failure", async () => {
    const { engine, dir } = setup();
    await verified(engine);
    const outputPath = join(dir, "catalog.json");
    writeFileSync(outputPath, '{"invalid":true}\n');
    expect(() =>
      publishOpportunityProposal(engine, candidate().id, {
        reviewed: true,
        outputPath,
        now: () => now,
      }),
    ).toThrow("catalog array");
    expect(readFileSync(outputPath, "utf8")).toBe('{"invalid":true}\n');
  });
});
