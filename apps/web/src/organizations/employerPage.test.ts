import { describe, expect, it } from "vitest";

import { employerPageFolds } from "./employerPage";

const organization = (hrefs: readonly string[]) => ({
  organization: {
    authoredDescription: null,
    stewardship: "unclaimed" as const,
  },
  jobs: hrefs.map((href) => ({ href })),
  events: [],
});

describe("employerPageFolds", () => {
  it("folds when the Organization page lists every opening", () => {
    expect(
      employerPageFolds(
        [{ detailPath: "/jobs/a" }, { detailPath: "/jobs/b" }],
        organization(["/jobs/a", "/jobs/b", "/jobs/c"]),
      ),
    ).toBe(true);
  });

  it("keeps the collection when any opening would be lost", () => {
    expect(
      employerPageFolds(
        [{ detailPath: "/jobs/a" }, { detailPath: "/jobs/z" }],
        organization(["/jobs/a"]),
      ),
    ).toBe(false);
  });

  it("keeps the collection when it lists nothing or the Organization page isn't indexable", () => {
    expect(employerPageFolds([], organization(["/jobs/a"]))).toBe(false);
    expect(
      employerPageFolds([{ detailPath: "/jobs/a" }], organization([])),
    ).toBe(false);
  });
});
