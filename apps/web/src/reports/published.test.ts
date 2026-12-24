import { existsSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { JOBS_EDITIONS } from "./editions";
import { jobsEditionPath } from "./jobsEditionPaths";
import { TECH_PULSE_EDITIONS } from "./techPulseEditions";
import { techPulsePath } from "./techPulsePaths";
import { LATEST_REPORT, PUBLISHED_REPORTS } from "./published";

describe("published reports", () => {
  it("lists every frozen edition with its published date", () => {
    const expected = [
      ...TECH_PULSE_EDITIONS.map((edition) => ({
        path: techPulsePath(edition),
        publishedOn: edition.publishedOn,
      })),
      ...JOBS_EDITIONS.map((edition) => ({
        path: jobsEditionPath(edition.edition),
        publishedOn: edition.publishedOn,
      })),
    ];
    expect(
      PUBLISHED_REPORTS.map(({ path, publishedOn }) => ({ path, publishedOn })),
    ).toEqual(expect.arrayContaining(expected));
    expect(PUBLISHED_REPORTS).toHaveLength(expected.length);
  });

  it("puts the newest report first", () => {
    const dates = PUBLISHED_REPORTS.map(({ publishedOn }) => publishedOn);
    expect(dates).toEqual([...dates].sort().reverse());
    expect(LATEST_REPORT.publishedOn).toBe(
      [...JOBS_EDITIONS, ...TECH_PULSE_EDITIONS]
        .map(({ publishedOn }) => publishedOn)
        .sort()
        .at(-1),
    );
  });

  it("links each report's frozen CSV", () => {
    for (const report of PUBLISHED_REPORTS) {
      expect(existsSync(join(process.cwd(), "public", report.csvPath))).toBe(
        true,
      );
    }
  });
});
