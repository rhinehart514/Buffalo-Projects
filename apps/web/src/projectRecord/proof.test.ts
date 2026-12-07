import { createHash } from "node:crypto";

import {
  canonicalJson,
  proofEvidenceSchema,
  type RecordEvent,
  type RecordSource,
} from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import { buildProof, proofHash } from "./proof";

const ana = { kind: "person" as const, id: "ana" };
const anasAgent = {
  kind: "agent" as const,
  keyId: "k1",
  holderId: "ana",
  label: "claude",
};
const watchJob = { kind: "system" as const, job: "watch" };
function adapter(sourceId: string) {
  return { kind: "source" as const, sourceId, adapter: sourceId };
}
const now = new Date("2026-12-07T12:00:00.000Z");

function source(
  id: string,
  kind: RecordSource["kind"],
  countsPublicly: boolean,
  url: string | null,
): RecordSource {
  return {
    id,
    projectId: "p1",
    kind,
    key: `${kind}:${id}`,
    label: id,
    url,
    countsPublicly,
    attachedBy: ana,
    attachedAt: "2026-11-01T00:00:00.000Z",
  };
}

let n = 0;
function event(overrides: Partial<RecordEvent>): RecordEvent {
  n += 1;
  return {
    id: `e${n}`,
    projectId: "p1",
    kind: "note",
    title: `Event ${n}`,
    body: null,
    at: `2026-12-0${(n % 5) + 1}T10:00:00.000Z`,
    recordedAt: "2026-12-06T10:00:00.000Z",
    actor: ana,
    holderId: "ana",
    sourceId: null,
    url: null,
    data: null,
    contentHash: "0".repeat(64),
    supersedeKey: null,
    loopId: null,
    expiresAt: null,
    published: false,
    ...overrides,
  };
}

const site = source("site", "site", true, "https://kit.example/");
const repo = source("repo", "repo", false, "https://github.com/ana/kit");
const stripe = source("stripe", "store", true, null);

describe("buildProof", () => {
  it("shows public sources and what owners published, and says what it left out", () => {
    const built = buildProof({
      project: {
        id: "p1",
        name: "RodentRadar",
        line: "Home kit",
        updatedAt: "2026-11-01T00:00:00.000Z",
      },
      publicStage: "paid",
      sources: [site, repo, stripe],
      events: [
        event({
          kind: "deploy",
          title: "v1 live",
          sourceId: "site",
          actor: adapter("site"),
        }),
        event({
          kind: "commit",
          title: "Fix checkout",
          sourceId: "repo",
          actor: adapter("repo"),
        }),
        event({
          kind: "check",
          title: "Competitors",
          sourceId: "site",
          data: { name: "competitors", result: "pass", simulated: true },
        }),
        event({
          kind: "order",
          title: "First order",
          sourceId: "stripe",
          actor: adapter("stripe"),
          data: { amount: 195, currency: "USD", live: true },
        }),
        event({ kind: "note", title: "We shipped the kit", published: true }),
        event({ kind: "note", title: "Private musing" }),
        event({ kind: "finding", title: "Not evidence at all" }),
      ],
      now,
    });
    const { statement } = built.proof;
    expect(statement.stage).toBe("paid");
    expect(statement.evidence.map((e) => [e.kind, e.from, e.reaches])).toEqual(
      expect.arrayContaining([
        ["deploy", "source", "live"],
        ["order", "source", "paid"],
        ["note", "owners", null],
      ]),
    );
    expect(statement.evidence).toHaveLength(3);
    expect(built.withheld).toEqual([
      { reason: "private-source", count: 1 },
      { reason: "simulated", count: 1 },
      { reason: "unpublished", count: 1 },
    ]);
    const order = statement.evidence.find((e) => e.kind === "order")!;
    expect(order.recheck.url).toBeNull();
    expect(order.recheck.expect).toContain(
      "Only the owners' own stripe account",
    );
    const note = statement.evidence.find((e) => e.kind === "note")!;
    expect(note.source).toBeNull();
    expect(note.recheck.expect).toContain(
      "their own statement, not a measured fact",
    );
  });

  it("keeps the newest of a superseded check, and hashes the canonical statement", () => {
    const parts = {
      project: {
        id: "p1",
        name: "RodentRadar",
        line: "",
        updatedAt: "2026-11-01T00:00:00.000Z",
      },
      publicStage: "live" as const,
      sources: [site],
      events: [
        event({
          kind: "check",
          title: "Smoke",
          at: "2026-12-01T10:00:00.000Z",
          sourceId: "site",
          actor: watchJob,
          supersedeKey: "check:smoke",
          data: { name: "smoke", result: "fail", simulated: false },
        }),
        event({
          kind: "check",
          title: "Smoke",
          at: "2026-12-05T10:00:00.000Z",
          sourceId: "site",
          actor: watchJob,
          supersedeKey: "check:smoke",
          data: { name: "smoke", result: "pass", simulated: false },
        }),
      ],
      now,
    };
    const { proof } = buildProof(parts);
    expect(proof.statement.evidence).toEqual([
      expect.objectContaining({
        kind: "check",
        from: "check",
        reaches: "live",
        recheck: {
          url: "https://kit.example/",
          expect:
            'It answers, and "smoke" read pass on 2026-12-05. Run it again to compare.',
        },
      }),
    ]);
    const recomputed = createHash("sha256")
      .update(canonicalJson(JSON.parse(JSON.stringify(proof.statement))))
      .digest("hex");
    expect(proof.hash).toBe(recomputed);
    // Read again later, the same evidence gives the same hash; one changed word gives another.
    expect(proof.statement.asOf).toBe("2026-12-06T10:00:00.000Z");
    expect(
      buildProof({ ...parts, now: new Date("2026-12-20T00:00:00.000Z") }).proof
        .hash,
    ).toBe(proof.hash);
    expect(
      proofHash({
        ...proof.statement,
        project: { ...proof.statement.project, name: "RodentRadar 2" },
      }),
    ).not.toBe(proof.hash);
  });

  it("drops expired events and writes keys in one order whatever the input order", () => {
    expect(canonicalJson({ b: 1, a: [true, null, "x"], c: undefined })).toBe(
      '{"a":[true,null,"x"],"b":1}',
    );
    const built = buildProof({
      project: {
        id: "p1",
        name: "RodentRadar",
        line: "",
        updatedAt: "2026-11-01T00:00:00.000Z",
      },
      publicStage: "idea",
      sources: [site],
      events: [
        event({
          kind: "deploy",
          sourceId: "site",
          actor: adapter("site"),
          expiresAt: "2026-12-06T00:00:00.000Z",
        }),
      ],
      now,
    });
    expect(built.proof.statement.evidence).toEqual([]);
    expect(built.withheld).toEqual([]);
  });

  it("never shows what a person or agent wrote as the source's word, nor lets it raise the stage", () => {
    const built = buildProof({
      project: {
        id: "p1",
        name: "RodentRadar",
        line: "",
        updatedAt: "2026-11-01T00:00:00.000Z",
      },
      // What a fold that trusts any sourceId would claim.
      publicStage: "paid",
      sources: [site, stripe],
      events: [
        // An agent names the public site on a private note and a made-up measure.
        event({
          kind: "note",
          title: "Secret plan",
          sourceId: "site",
          actor: anasAgent,
        }),
        event({
          kind: "measure",
          title: "Users",
          sourceId: "site",
          actor: anasAgent,
          data: { name: "users", value: 5000, unit: null },
        }),
        // A passing check an agent typed is not the record's own check.
        event({
          kind: "check",
          title: "Smoke",
          sourceId: "site",
          actor: anasAgent,
          data: { name: "smoke", result: "pass", simulated: false },
        }),
        // Another source's adapter cannot speak for this one.
        event({
          kind: "deploy",
          title: "Borrowed deploy",
          sourceId: "site",
          actor: adapter("stripe"),
        }),
        // A person typing a measure and publishing it: the owners' word, no stage.
        event({
          kind: "measure",
          title: "Customers",
          sourceId: "stripe",
          actor: ana,
          published: true,
          data: { name: "customers", value: 40, unit: null },
        }),
        // Owners publishing a deploy: shown as theirs, reaching nothing.
        event({
          kind: "deploy",
          title: "We deployed",
          actor: anasAgent,
          published: true,
        }),
      ],
      now,
    });
    const { statement } = built.proof;
    expect(statement.evidence.map((e) => e.title).sort()).toEqual([
      "Customers",
      "We deployed",
    ]);
    for (const item of statement.evidence) {
      expect(item).toMatchObject({
        from: "owners",
        source: null,
        reaches: null,
      });
    }
    expect(statement.stage).toBe("idea");
    expect(built.withheld).toEqual([{ reason: "unpublished", count: 4 }]);
    expect(JSON.stringify(statement)).not.toContain("Secret plan");
  });

  it("refuses an evidence item where the owners' word reaches a stage", () => {
    expect(
      proofEvidenceSchema.safeParse({
        id: "e1",
        kind: "deploy",
        title: "We deployed",
        at: "2026-12-01T10:00:00.000Z",
        source: null,
        from: "owners",
        reaches: "live",
        recheck: { url: null, expect: "Theirs." },
      }).success,
    ).toBe(false);
  });
});
