import { createHash } from "node:crypto";

import {
  canonicalJson,
  type RecordEvent,
  type RecordSource,
} from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import { buildProof, proofHash } from "./proof";

const ana = { kind: "person" as const, id: "ana" };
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
        event({ kind: "deploy", title: "v1 live", sourceId: "site" }),
        event({ kind: "commit", title: "Fix checkout", sourceId: "repo" }),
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
          supersedeKey: "check:smoke",
          data: { name: "smoke", result: "fail", simulated: false },
        }),
        event({
          kind: "check",
          title: "Smoke",
          at: "2026-12-05T10:00:00.000Z",
          sourceId: "site",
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
          expiresAt: "2026-12-06T00:00:00.000Z",
        }),
      ],
      now,
    });
    expect(built.proof.statement.evidence).toEqual([]);
    expect(built.withheld).toEqual([]);
  });
});
