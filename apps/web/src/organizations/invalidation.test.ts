import { describe, expect, it } from "vitest";

import { organizationProjectionPaths } from "./invalidation";

describe("organizationProjectionPaths", () => {
  it("clears every job page, which caches for a day and shows what the Organization says", () => {
    const paths = organizationProjectionPaths({
      id: "org-1",
      slug: "example-co",
    });
    expect(paths).toContainEqual(["/jobs/[jobId]", "page"]);
    expect(paths).toContainEqual(["/organizations/example-co"]);
    expect(paths).toContainEqual(["/api/organizations/org-1"]);
  });
});
