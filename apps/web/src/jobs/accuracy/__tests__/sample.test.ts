import "@/jobs/collectors/testRobots";

import { describe, expect, it } from "vitest";

import { isoWeek, stratifiedSample, type SampleCandidate } from "../sample";

function jobs(
  sourceId: string,
  count: number,
  employer: (index: number) => string,
): SampleCandidate[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `${sourceId}:${index}`,
    sourceId,
    employer: employer(index),
  }));
}

const population = [
  ...jobs("small", 12, () => "Small Co"),
  ...jobs("large", 90, () => "Large Co"),
  ...jobs("board", 250, (index) => `Startup ${index % 40}`),
  ...jobs("also-large", 60, () => "Large Co"),
];

describe("isoWeek", () => {
  it("names the ISO 8601 week", () => {
    expect(isoWeek(new Date("2026-10-16T12:00:00Z"))).toBe("2026-W42");
    expect(isoWeek(new Date("2026-10-19T00:30:00Z"))).toBe("2026-W43");
    expect(isoWeek(new Date("2027-01-01T12:00:00Z"))).toBe("2026-W53");
    expect(isoWeek(new Date("2024-12-30T12:00:00Z"))).toBe("2025-W01");
  });
});

describe("stratifiedSample", () => {
  it("draws the same jobs for the same week, whatever the input order", () => {
    const first = stratifiedSample(population, "2026-W43");
    const reversed = stratifiedSample([...population].reverse(), "2026-W43");
    expect(reversed.map((job) => job.id)).toEqual(first.map((job) => job.id));
  });

  it("draws different jobs in a different week", () => {
    const one = stratifiedSample(population, "2026-W43").map((job) => job.id);
    const two = stratifiedSample(population, "2026-W44").map((job) => job.id);
    expect(two).not.toEqual(one);
  });

  it("takes one job per small source, two per large, seven one-per-employer from a board", () => {
    const sample = stratifiedSample(population, "2026-W43");
    const perSource = (sourceId: string) =>
      sample.filter((job) => job.sourceId === sourceId);
    expect(perSource("small")).toHaveLength(1);
    // Sources are drawn in name order: "also-large" before "large".
    expect(perSource("also-large")).toHaveLength(2);
    const board = perSource("board");
    expect(board).toHaveLength(7);
    expect(new Set(board.map((job) => job.employer)).size).toBe(7);
  });

  it("never takes more than three jobs from one employer", () => {
    const sample = stratifiedSample(population, "2026-W43");
    expect(perEmployer(sample).get("Large Co")).toBe(3);
    expect(sample.filter((job) => job.sourceId === "large")).toHaveLength(1);
  });
});

function perEmployer(sample: readonly SampleCandidate[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const job of sample) {
    counts.set(job.employer ?? "", (counts.get(job.employer ?? "") ?? 0) + 1);
  }
  return counts;
}
