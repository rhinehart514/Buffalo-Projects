import { describe, expect, it } from "vitest";

import { discoverInputSchema, recordSchema } from "./contracts";
import { recordIdentity, stableJson, stateHash } from "./identity";
import { fixtureRecord } from "./tests/fixtures";

describe("canonical identity and evidence", () => {
  it("does not merge equal names from unrelated sources", () => {
    const a = fixtureRecord({ domainId: "source-a:UB", title: "UB" });
    const b = fixtureRecord({ domainId: "source-b:UB", title: "UB" });
    expect(a.id).not.toBe(b.id);
  });
  it("keeps entity identity across content changes", () => {
    const original = fixtureRecord();
    const changed = fixtureRecord({
      summary: "The source describes a different request",
    });
    expect(changed.id).toBe(original.id);
    expect(changed.version).not.toBe(original.version);
  });
  it("does not make a new content version solely because a source was checked again", () => {
    const a = fixtureRecord();
    const b = fixtureRecord({
      evidence: a.evidence.map((evidence) => ({
        ...evidence,
        observedAt: "2026-09-22T10:00:00.000Z",
      })),
    });
    expect(a.version).toBe(b.version);
    expect(a.evidence[0]?.observedAt).not.toBe(b.evidence[0]?.observedAt);
  });
  it("hashes stable sorted JSON and keeps type boundaries", () => {
    expect(stateHash({ a: 1, b: [2, 3] })).toBe(stateHash({ b: [2, 3], a: 1 }));
    expect(stateHash([1, 2])).not.toBe(stateHash(["1", "2"]));
    expect(stableJson({ z: 3, a: true })).toBe('{"a":true,"z":3}');
    expect(stateHash({ a: 1, dropped: undefined })).toBe(stateHash({ a: 1 }));
    expect(() => stateHash(undefined)).toThrow();
  });
  it("keeps kinds separate even when upstream IDs collide", () => {
    expect(recordIdentity("event", "same")).not.toBe(
      recordIdentity("job", "same"),
    );
  });
  it.each([
    "javascript:alert(1)",
    "https://user:password@fixture.invalid",
    "file:///tmp/file",
    "data:text/html,hello",
  ])("rejects unsafe source URLs: %s", (url) => {
    expect(() => fixtureRecord({ url })).toThrow();
  });
  it("requires provenance and rejects private projections", () => {
    const record = fixtureRecord();
    expect(recordSchema.safeParse({ ...record, evidence: [] }).success).toBe(
      false,
    );
    expect(
      recordSchema.safeParse({ ...record, visibility: "private" }).success,
    ).toBe(false);
    expect(
      recordSchema.safeParse({ ...record, email: "private@fixture.invalid" })
        .success,
    ).toBe(false);
  });
  it("preserves declared versus observed evidence", () => {
    const record = fixtureRecord();
    const observed = fixtureRecord({
      evidence: record.evidence.map((evidence) => ({
        ...evidence,
        state: "observed",
      })),
    });
    expect(observed.evidence[0]?.state).toBe("observed");
    expect(observed.version).not.toBe(record.version);
  });
  it.each(["2026-02-30", "2026-13-01", "tomorrow", "2026-9-2"])(
    "rejects invalid dates: %s",
    (expiresOn) => {
      expect(() => fixtureRecord({ expiresOn })).toThrow();
    },
  );
  it("validates request boundaries without inventing omitted constraints", () => {
    const input = discoverInputSchema.parse({ request: "Build a thing" });
    expect(input.allowExternalProcessing).toBe(false);
    expect(input.criteria).toEqual({ excludedOrganizations: [] });
    expect(() =>
      discoverInputSchema.parse({ request: "x".repeat(1001) }),
    ).toThrow();
    expect(() =>
      discoverInputSchema.parse({ request: "build", ownerId: "someone-else" }),
    ).toThrow();
    expect(() =>
      discoverInputSchema.parse({
        request: "build",
        criteria: { dates: { from: "2026-10-10", to: "2026-10-01" } },
      }),
    ).toThrow();
  });
});
