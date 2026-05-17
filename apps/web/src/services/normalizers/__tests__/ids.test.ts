import { describe, expect, it } from "vitest";

import { metricId, workEntryId } from "../ids";

describe("workEntryId", () => {
  it("is deterministic for same inputs", () => {
    const a = workEntryId("builder-1", "github_commit", "abc123");
    const b = workEntryId("builder-1", "github_commit", "abc123");
    expect(a).toBe(b);
  });

  it("differs when any input changes", () => {
    const base = workEntryId("b1", "github_commit", "sha1");
    expect(workEntryId("b2", "github_commit", "sha1")).not.toBe(base);
    expect(workEntryId("b1", "github_release", "sha1")).not.toBe(base);
    expect(workEntryId("b1", "github_commit", "sha2")).not.toBe(base);
  });

  it("has a stable prefix + length", () => {
    const id = workEntryId("b", "manual", "x");
    expect(id.startsWith("we_")).toBe(true);
    expect(id).toHaveLength(3 + 32);
  });
});

describe("metricId", () => {
  it("is deterministic + prefixed", () => {
    const id = metricId("b1", "monthly_revenue", "2026-04");
    expect(id.startsWith("m_")).toBe(true);
    expect(metricId("b1", "monthly_revenue", "2026-04")).toBe(id);
    expect(metricId("b1", "monthly_revenue", "2026-05")).not.toBe(id);
  });
});
