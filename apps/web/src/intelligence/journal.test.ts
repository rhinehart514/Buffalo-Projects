import { describe, expect, it } from "vitest";

import { reconcileProjection, type ProjectionRun } from "./journal";
import { fixtureRecord } from "./tests/fixtures";

const original = fixtureRecord({ kind: "job", requiresRevalidation: false });
const first: ProjectionRun = {
  sourceId: "fixture-source",
  runId: "run-1",
  projectedAt: "2026-09-21T15:00:00.000Z",
  status: "complete",
  records: [original],
};
const second = {
  ...first,
  runId: "run-2",
  projectedAt: "2026-09-22T15:00:00.000Z",
};
describe("projection history and replay", () => {
  it("records first observation without claiming an actual new job", () => {
    const result = reconcileProjection(null, first);
    expect(result.changes[0]?.type).toBe("entered_projection");
    expect(result.state.records[0]?.sourceObservedAt).toBe(
      original.evidence[0]?.observedAt,
    );
    expect(JSON.stringify(result.state)).not.toContain(original.summary);
  });
  it("is idempotent for identical run IDs and payloads", () => {
    const initial = reconcileProjection(null, first);
    const replay = reconcileProjection(initial.state, first);
    expect(replay.replay).toBe(true);
    expect(replay.state.revision).toBe(1);
    expect(replay.changes).toHaveLength(0);
  });
  it("rejects a reused run ID with a different payload", () => {
    const initial = reconcileProjection(null, first);
    expect(() =>
      reconcileProjection(initial.state, { ...first, records: [] }),
    ).toThrow("different data");
  });
  it("detects source content changes but not repeated checks", () => {
    const initial = reconcileProjection(null, first);
    expect(reconcileProjection(initial.state, second).changes).toHaveLength(0);
    const changed = fixtureRecord({
      kind: "job",
      requiresRevalidation: false,
      summary: "CAD work changed",
    });
    expect(
      reconcileProjection(initial.state, { ...second, records: [changed] })
        .changes[0]?.type,
    ).toBe("changed_projection");
  });
  it("does not turn failed or partial source reads into removals", () => {
    const initial = reconcileProjection(null, first);
    for (const status of ["failed", "partial"] as const) {
      const result = reconcileProjection(initial.state, {
        ...second,
        status,
        records: [],
      });
      expect(result.changes).toHaveLength(0);
      expect(result.state.records).toHaveLength(1);
    }
  });
  it("can add records in a partial run while retaining unseen records", () => {
    const initial = reconcileProjection(null, first);
    const result = reconcileProjection(initial.state, {
      ...second,
      status: "partial",
      records: [
        fixtureRecord({
          kind: "event",
          requiresRevalidation: false,
          domainId: "another",
        }),
      ],
    });
    expect(result.state.records).toHaveLength(2);
    expect(result.changes).toHaveLength(1);
  });
  it("records removal only for a complete projection, without asserting source closure", () => {
    const initial = reconcileProjection(null, first);
    const result = reconcileProjection(initial.state, {
      ...second,
      records: [],
    });
    expect(result.state.records).toHaveLength(0);
    expect(result.changes[0]?.type).toBe("left_projection");
  });
  it("rejects stale runs and cross-source identity confusion", () => {
    const initial = reconcileProjection(null, first);
    expect(() =>
      reconcileProjection(initial.state, {
        ...second,
        projectedAt: "2026-09-20T15:00:00.000Z",
      }),
    ).toThrow("Stale");
    expect(() =>
      reconcileProjection(initial.state, { ...second, sourceId: "unrelated" }),
    ).toThrow();
  });
  it("rejects owner-controlled content and duplicate identities", () => {
    expect(() =>
      reconcileProjection(null, { ...first, records: [fixtureRecord()] }),
    ).toThrow("Owner-controlled");
    expect(() =>
      reconcileProjection(null, { ...first, records: [original, original] }),
    ).toThrow("Duplicate");
  });
  it("does not accept records from a failed run", () => {
    expect(() =>
      reconcileProjection(null, { ...first, status: "failed" }),
    ).toThrow("failed run");
  });
});
