import "@/jobs/collectors/testRobots";

import { cpSync, existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  JOB_OCCUPATION_FIXTURE_DIR,
  loadOccupationCases,
  runOccupationEval,
} from "../occupationEval";

import { fileExtractionCache } from "@/services/groundedExtraction";
import { jevCacheKey, type JevRunner } from "@/services/jev";

describe("O*NET occupation eval", () => {
  it("covers thirty labeled postings, tech and not", () => {
    const cases = loadOccupationCases();
    expect(cases.length).toBeGreaterThanOrEqual(30);
    expect(
      cases.filter((c) => c.expected.some((code) => code.startsWith("15-12")))
        .length,
    ).toBeGreaterThanOrEqual(10);
  });

  it("replays the recorded Jev picks above the reviewed floors", async () => {
    const result = await runOccupationEval();

    expect(result.total).toBe(32);
    expect(result.stats.calls).toBe(0);
    // Floors from the recorded live run (2026-09-29); raise them, never lower.
    expect(result.proposalRecall).toBe(1);
    expect(result.rawAccuracy).toBeGreaterThanOrEqual(0.85);
    expect(result.accepted).toBeGreaterThanOrEqual(23);
    expect(result.acceptedPrecision).toBeGreaterThanOrEqual(0.95);
    expect(result.tech.falsePositives).toBe(0);
  });

  it("fails loudly when a recording is missing", async () => {
    const [first] = loadOccupationCases();
    await expect(
      runOccupationEval({
        cases: [{ ...first!, description: "Changed description" }],
      }),
    ).rejects.toThrow(/No Jev recording/);
  });

  it("re-records every case in live mode", async () => {
    const directory = mkdtempSync(join(tmpdir(), "occupation-eval-"));
    try {
      cpSync(
        join(JOB_OCCUPATION_FIXTURE_DIR, "postings"),
        join(directory, "postings"),
        { recursive: true },
      );
      // A stand-in for Jev that answers from the committed recordings.
      const recorded = fileExtractionCache(
        join(JOB_OCCUPATION_FIXTURE_DIR, "recordings"),
      );
      const run = (async (request) => ({
        answers: await recorded.read(jevCacheKey(request)),
        usage: { input_tokens: 1, output_tokens: 1 },
      })) as JevRunner;

      const result = await runOccupationEval({ directory, run });

      expect(result.stats.calls).toBeGreaterThan(0);
      expect(result.stats.cacheHits).toBe(0);
      expect(result.rawAccuracy).toBeGreaterThanOrEqual(0.85);
      const rewritten = join(directory, "recordings");
      expect(existsSync(rewritten)).toBe(true);
      expect(readdirSync(rewritten).length).toBeGreaterThan(0);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
