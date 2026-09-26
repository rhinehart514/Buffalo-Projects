import { describe, expect, it, vi } from "vitest";

import {
  discoverInputSchema,
  QUESTION_VERSION,
  type JudgmentProvider,
  type DiscoveryInput,
  type IntelligenceRecord,
} from "./contracts";
import { discover } from "./discover";
import { stateHash } from "./identity";
import { eligible, retrieve } from "./retrieval";
import {
  fixtureCorpus,
  fixtureInput,
  fixtureReader,
  fixtureRecord,
  fixtureRecords,
  fixtureTime,
} from "./tests/fixtures";

function provider(overrides: Partial<JudgmentProvider> = {}): JudgmentProvider {
  return {
    name: "typesafe",
    canProcess: () => true,
    judge: vi.fn(
      async (
        _input: DiscoveryInput,
        records: readonly IntelligenceRecord[],
        now: Date,
      ) => ({
        judgments: records.map((record, index) => ({
          recordId: record.id,
          recordVersion: record.version,
          provider: "typesafe" as const,
          model: "jev-1.13.0",
          questionVersion: QUESTION_VERSION,
          stateHash: stateHash(record),
          evaluatedAt: now.toISOString(),
          relevance: index === 0 ? 0.55 : 0.99,
          actionable: 0.9,
          interruption: 0.2,
          calibration: "not_locally_validated" as const,
        })),
        calls: 1,
        inputTokens: 100,
        outputTokens: 20,
        latencyMs: 10,
      }),
    ),
    ...overrides,
  };
}
describe("retrieval and hard constraints", () => {
  it("finds useful mixed records and excludes expired and irrelevant material", () => {
    const result = retrieve(fixtureRecords, fixtureInput, fixtureTime);
    expect(result.candidates.map((item) => item.record.domainId)).toEqual(
      expect.arrayContaining([
        "synthetic-cad-ask",
        "synthetic-cad-class",
        "synthetic-cnc-job",
      ]),
    );
    expect(result.candidates.map((item) => item.record.domainId)).not.toContain(
      "synthetic-expired",
    );
    expect(result.candidates.map((item) => item.record.domainId)).not.toContain(
      "synthetic-other-job",
    );
  });
  it("does not invent future dates for undated events", () => {
    expect(
      eligible(
        fixtureRecord({ kind: "event", startsOn: null }),
        fixtureInput,
        fixtureTime,
      ),
    ).toBe(false);
  });
  it("honors the Buffalo day rather than the UTC calendar boundary", () => {
    const now = new Date("2026-09-23T01:00:00.000Z");
    expect(
      eligible(fixtureRecord({ expiresOn: "2026-09-22" }), fixtureInput, now),
    ).toBe(true);
  });
  it("does not use an LLM to compare dates or distances", () => {
    const input = discoverInputSchema.parse({
      request: "CAD",
      criteria: {
        dates: { from: "2026-09-26", to: "2026-09-28" },
        within: { latitude: 42.9, longitude: -78.87, km: 10 },
      },
    });
    expect(
      retrieve(fixtureRecords, input, fixtureTime).candidates.map(
        (item) => item.record.domainId,
      ),
    ).toEqual(["synthetic-cad-class"]);
    expect(
      eligible(
        fixtureRecord({
          kind: "event",
          startsOn: "2026-09-27",
          coordinates: null,
        }),
        input,
        fixtureTime,
      ),
    ).toBe(false);
  });
  it("enforces exact organization exclusions and required source location", () => {
    const blocked = discoverInputSchema.parse({
      request: "CAD",
      criteria: { excludedOrganizations: ["Synthetic fixture organization"] },
    });
    expect(
      retrieve(fixtureRecords, blocked, fixtureTime).candidates,
    ).toHaveLength(0);
    const location = discoverInputSchema.parse({
      request: "CAD",
      criteria: { location: "Toronto" },
    });
    expect(
      retrieve(fixtureRecords, location, fixtureTime).candidates,
    ).toHaveLength(0);
  });
  it("enforces kinds and a bounded candidate window", () => {
    const records = Array.from({ length: 120 }, (_, index) =>
      fixtureRecord({ domainId: `fixture-${index}` }),
    );
    expect(
      retrieve(records, fixtureInput, fixtureTime).candidates,
    ).toHaveLength(48);
    expect(
      retrieve(records, fixtureInput, fixtureTime, 1000).candidates,
    ).toHaveLength(80);
    const input = discoverInputSchema.parse({
      request: "CAD",
      criteria: { kinds: ["job"] },
    });
    expect(
      retrieve(fixtureRecords, input, fixtureTime).candidates.every(
        (candidate) => candidate.record.kind === "job",
      ),
    ).toBe(true);
  });
  it("deduplicates by canonical identity, never by title", () => {
    const record = fixtureRecord();
    expect(
      retrieve([record, record], fixtureInput, fixtureTime).candidates,
    ).toHaveLength(1);
    expect(
      retrieve(
        [record, fixtureRecord({ domainId: "other" })],
        fixtureInput,
        fixtureTime,
      ).candidates,
    ).toHaveLength(2);
  });
});
describe("shared discovery", () => {
  it("works with no model and labels heuristic scores correctly", async () => {
    const result = await discover(fixtureInput, {
      reader: fixtureReader(),
      now: () => fixtureTime,
    });
    expect(result.mode).toBe("baseline");
    expect(result.provider.calls).toBe(0);
    expect(result.provider.accounting).toBe("not_called");
    expect(
      result.matches.every(
        (match) =>
          match.judgment.relevance === null &&
          match.scoreMeaning === "ranking_only_not_probability",
      ),
    ).toBe(true);
    expect(
      result.matches.every((match) => match.rankingMethod === "baseline"),
    ).toBe(true);
    expect(result.boundaries.join(" ")).toContain("does not save");
  });
  it("does not send user text to an external provider without consent", async () => {
    const judge = provider();
    await discover(fixtureInput, {
      reader: fixtureReader(),
      provider: judge,
      mode: "shadow",
      now: () => fixtureTime,
    });
    expect(judge.judge).not.toHaveBeenCalled();
  });
  it("requires approved source processing rights in addition to user consent", async () => {
    const judge = provider({ canProcess: () => false });
    const result = await discover(
      { ...fixtureInput, allowExternalProcessing: true },
      {
        reader: fixtureReader(),
        provider: judge,
        mode: "shadow",
        now: () => fixtureTime,
      },
    );
    expect(judge.judge).not.toHaveBeenCalled();
    expect(result.mode).toBe("baseline");
  });
  it("runs shadow decisions without changing ordering", async () => {
    const baseline = await discover(fixtureInput, {
      reader: fixtureReader(),
      now: () => fixtureTime,
    });
    const result = await discover(
      { ...fixtureInput, allowExternalProcessing: true },
      {
        reader: fixtureReader(),
        provider: provider(),
        mode: "shadow",
        now: () => fixtureTime,
      },
    );
    expect(result.mode).toBe("shadow");
    expect(result.matches.map((match) => match.record.id)).toEqual(
      baseline.matches.map((match) => match.record.id),
    );
    expect(result.matches[0]?.judgment.provider).toBe("typesafe");
    expect(result.matches[0]?.rankingMethod).toBe("baseline");
  });
  it("can apply provider judgments when an explicitly configured caller selects rank mode", async () => {
    const result = await discover(
      { ...fixtureInput, allowExternalProcessing: true },
      {
        reader: fixtureReader(),
        provider: provider(),
        mode: "rank",
        now: () => fixtureTime,
      },
    );
    expect(result.mode).toBe("typesafe");
    expect(result.matches[0]?.judgment.relevance).toBe(0.99);
    expect(result.matches[0]?.rankingMethod).toBe("typesafe");
    expect(
      result.matches.every((match) =>
        ["review", "inspect"].includes(match.disposition),
      ),
    ).toBe(true);
  });
  it("fails safely with useful local results and unknown usage when a provider fails", async () => {
    const result = await discover(
      { ...fixtureInput, allowExternalProcessing: true },
      {
        reader: fixtureReader(),
        provider: provider({
          judge: async () => {
            throw new Error("secret-key and private query must not leak");
          },
        }),
        mode: "shadow",
        now: () => fixtureTime,
      },
    );
    expect(result.mode).toBe("fallback");
    expect(result.matches.length).toBeGreaterThan(0);
    expect(result.provider.accounting).toBe("unknown_after_failure");
    expect(result.provider.inputTokens).toBeNull();
    expect(JSON.stringify(result)).not.toContain("secret-key");
  });
  it("rejects missing, duplicate and mismatched judgments", async () => {
    for (const mode of [
      "missing",
      "duplicate",
      "version",
      "invalid_probability",
    ] as const) {
      const original = provider();
      const broken = provider({
        judge: async (...args) => {
          const result = await original.judge(...args);
          const decisions = [...result.judgments];
          if (mode === "missing") {
            decisions.pop();
          }
          if (mode === "duplicate") {
            decisions[1] = decisions[0]!;
          }
          if (mode === "version") {
            decisions[0] = { ...decisions[0]!, recordVersion: "wrong-version" };
          }
          if (mode === "invalid_probability") {
            decisions[0] = { ...decisions[0]!, relevance: 1.1 };
          }
          return { ...result, judgments: decisions };
        },
      });
      const result = await discover(
        { ...fixtureInput, allowExternalProcessing: true },
        {
          reader: fixtureReader(),
          provider: broken,
          mode: "rank",
          now: () => fixtureTime,
        },
      );
      expect(result.mode).toBe("fallback");
    }
  });
  it("rechecks source permission before sending model state", async () => {
    const judge = provider();
    const result = await discover(
      { ...fixtureInput, allowExternalProcessing: true },
      {
        reader: {
          read: async () => fixtureCorpus([fixtureRecord()]),
          revalidate: async () => null,
        },
        provider: judge,
        mode: "shadow",
        now: () => fixtureTime,
      },
    );
    expect(judge.judge).not.toHaveBeenCalled();
    expect(result.matches).toHaveLength(0);
  });
  it("does not surface withdrawn records after inference, even with a high score", async () => {
    let reads = 0;
    const record = fixtureRecord();
    const result = await discover(
      { ...fixtureInput, allowExternalProcessing: true },
      {
        reader: {
          read: async () => fixtureCorpus([record]),
          revalidate: async () => (++reads === 1 ? record : null),
        },
        provider: provider(),
        mode: "rank",
        now: () => fixtureTime,
      },
    );
    expect(result.matches).toHaveLength(0);
  });
  it("does not apply a judgment to changed source content", async () => {
    const record = fixtureRecord();
    const result = await discover(fixtureInput, {
      reader: {
        read: async () => fixtureCorpus([record]),
        revalidate: async () => fixtureRecord({ summary: "Updated source" }),
      },
      now: () => fixtureTime,
    });
    expect(result.matches).toHaveLength(0);
  });
  it("keeps missing location and unknown/stale observation times visible", async () => {
    const record = fixtureRecord({
      location: null,
      actionUrl: null,
      evidence: [
        {
          sourceId: "fixture-source",
          name: "Fixture",
          url: "https://fixture.invalid",
          observedAt: null,
          state: "declared",
        },
      ],
    });
    const result = await discover(fixtureInput, {
      reader: fixtureReader([record]),
      now: () => fixtureTime,
    });
    expect(result.matches[0]?.gaps.join(" ")).toMatch(
      /location.*action link.*unknown/su,
    );
    expect(result.matches[0]?.record.evidence[0]?.observedAt).toBeNull();
  });
  it("returns an honest empty result rather than falling back to unrelated items", async () => {
    const result = await discover(
      { request: "unmatched-specific-fixture-term" },
      { reader: fixtureReader(), now: () => fixtureTime },
    );
    expect(result.matches).toHaveLength(0);
    expect(result.counts.scanned).toBe(fixtureRecords.length);
  });
});
