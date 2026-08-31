import { describe, expect, it } from "vitest";

import { curateProjects } from "./curation";

describe("curateProjects", () => {
  it("keeps one ordered feature and partitions every remaining Project", () => {
    const projects = [
      { id: "quiet", order: 4, curation: "quiet" as const },
      { id: "default", order: 3 },
      { id: "later-feature", order: 2, curation: "featured" as const },
      { id: "feature", order: 1, curation: "featured" as const },
      { id: "foreground", order: 0, curation: "foreground" as const },
    ];

    const result = curateProjects(projects);

    expect(result.featured?.id).toBe("feature");
    expect(result.foreground.map((project) => project.id)).toEqual([
      "foreground",
      "later-feature",
      "default",
    ]);
    expect(result.quiet.map((project) => project.id)).toEqual(["quiet"]);
  });

  it("returns a truthful empty partition", () => {
    expect(curateProjects([])).toEqual({
      featured: null,
      foreground: [],
      quiet: [],
    });
  });
});
