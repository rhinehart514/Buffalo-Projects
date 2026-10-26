import { existsSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  AUGUST_2026_JOBS_EDITION,
  SEPTEMBER_2026_JOBS_EDITION,
  TECH_PULSE_EDITIONS,
} from "./editions";
import { LATEST_REPORT, PUBLISHED_REPORTS } from "./published";

describe("published reports", () => {
  it("lists every frozen edition with its published date", () => {
    const expected = [
      ...TECH_PULSE_EDITIONS.map((edition) => ({
        path: `/reports/tech-hiring-pulse/${edition.edition}`,
        publishedOn: edition.publishedOn,
      })),
      ...[AUGUST_2026_JOBS_EDITION, SEPTEMBER_2026_JOBS_EDITION].map(
        (edition) => ({
          path: `/reports/${edition.slug}`,
          publishedOn: edition.publishedOn,
        }),
      ),
    ];
    expect(
      PUBLISHED_REPORTS.map(({ path, publishedOn }) => ({ path, publishedOn })),
    ).toEqual(expect.arrayContaining(expected));
    expect(PUBLISHED_REPORTS).toHaveLength(expected.length);
  });

  it("puts the newest report first", () => {
    const dates = PUBLISHED_REPORTS.map(({ publishedOn }) => publishedOn);
    expect(dates).toEqual([...dates].sort().reverse());
    expect(LATEST_REPORT).toBe(PUBLISHED_REPORTS[0]);
  });

  it("links each report's frozen CSV", () => {
    for (const report of PUBLISHED_REPORTS) {
      expect(existsSync(join(process.cwd(), "public", report.csvPath))).toBe(
        true,
      );
    }
  });
});
