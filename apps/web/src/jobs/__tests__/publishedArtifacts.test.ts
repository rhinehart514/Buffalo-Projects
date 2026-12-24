import "@/lib/http/testRobots";

import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { JobHistorySchema, payReadAfterFix } from "@/jobs/history/jobHistory";
import { EMPLOYER_OPT_OUTS } from "../employerOptOuts";

const appRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const SCANNED = [
  join(appRoot, "src", "data"),
  join(appRoot, "public", "reports"),
  // The unit-test fixtures are a committed sample of the same data.
  join(appRoot, "src", "test", "snapshots"),
];

function files(path: string): string[] {
  return statSync(path).isDirectory()
    ? readdirSync(path).flatMap((entry) => files(join(path, entry)))
    : [path];
}

/** "floe" matches "Floe" and "FLOE," but not "flower". */
function namePattern(canonical: string): RegExp {
  const words = canonical
    .split(" ")
    .map((word) => word.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&"));
  return new RegExp(
    `(?<![\\p{L}\\p{N}])${words.join("[^\\p{L}\\p{N}]+")}(?![\\p{L}\\p{N}])`,
    "iu",
  );
}

describe("published artifacts", () => {
  const scanned = SCANNED.flatMap(files);

  it("scans the data and report files, CSVs included", () => {
    expect(scanned.some((path) => path.endsWith(".csv"))).toBe(true);
    expect(scanned.some((path) => path.endsWith("job-history.json"))).toBe(
      true,
    );
  });

  it("name no employer that asked to be removed", () => {
    const found = scanned.flatMap((path) => {
      const text = readFileSync(path, "utf8");
      return EMPLOYER_OPT_OUTS.filter((optOut) =>
        namePattern(optOut.canonicalEmployer).test(text),
      ).map(
        (optOut) => `${relative(appRoot, path)}: ${optOut.canonicalEmployer}`,
      );
    });
    expect(found).toEqual([]);
  });

  it("keep no pay the history read where it may have been an estimate", () => {
    const history = JobHistorySchema.parse(
      JSON.parse(
        readFileSync(join(appRoot, "src", "data", "job-history.json"), "utf8"),
      ),
    );
    const unverified = Object.entries(history.jobs)
      .filter(
        ([key, record]) =>
          record.pay !== null && payReadAfterFix(history, key) === null,
      )
      .map(([key]) => key);
    expect(unverified).toEqual([]);
  });
});
