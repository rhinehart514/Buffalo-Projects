import { describe, expect, it } from "vitest";

import {
  CITY_COLLECTIONS,
  EMPLOYER_COLLECTIONS,
  findPublicJob,
  INDEXABLE_CITY_COLLECTIONS,
  INDEXABLE_EMPLOYER_COLLECTIONS,
  INDEXABLE_JOBS,
  INDEXABLE_SECTOR_COLLECTIONS,
  isIndexableCollection,
  isIndexableJob,
  jobSlug,
  PUBLIC_JOBS,
  SECTOR_COLLECTIONS,
} from "./publicIndex";

describe("public jobs index", () => {
  it("gives every publishable current opening one stable unique route", () => {
    const slugs = PUBLIC_JOBS.map(jobSlug);

    expect(PUBLIC_JOBS.length).toBeGreaterThan(0);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs.every((slug) => findPublicJob(slug) !== null)).toBe(true);
  });

  it("builds observed employer, city, and sector collections", () => {
    expect(EMPLOYER_COLLECTIONS.length).toBeGreaterThan(0);
    expect(CITY_COLLECTIONS.length).toBeGreaterThan(0);
    expect(SECTOR_COLLECTIONS.length).toBeGreaterThan(0);
    expect(
      [
        ...EMPLOYER_COLLECTIONS,
        ...CITY_COLLECTIONS,
        ...SECTOR_COLLECTIONS,
      ].every((collection) => collection.jobs.length > 0),
    ).toBe(true);
  });

  it("submits only fact-rich jobs and substantive collections for indexing", () => {
    expect(INDEXABLE_JOBS.length).toBeGreaterThan(500);
    expect(INDEXABLE_JOBS.length).toBeLessThan(PUBLIC_JOBS.length);
    expect(INDEXABLE_JOBS.every(isIndexableJob)).toBe(true);
    expect(
      [
        ...INDEXABLE_EMPLOYER_COLLECTIONS,
        ...INDEXABLE_CITY_COLLECTIONS,
        ...INDEXABLE_SECTOR_COLLECTIONS,
      ].every(isIndexableCollection),
    ).toBe(true);
    expect(INDEXABLE_EMPLOYER_COLLECTIONS.length).toBeLessThan(
      EMPLOYER_COLLECTIONS.length,
    );
  });
});
