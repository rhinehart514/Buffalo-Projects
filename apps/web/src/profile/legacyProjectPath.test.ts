import { describe, expect, it } from "vitest";

import { legacyProjectPath } from "./legacyProjectPath";

describe("legacyProjectPath", () => {
  const entry = (fullName: string) => ({ fullName });
  const state = {
    workProjectIds: {
      "ada/engine": "p1",
      "link/named-mural": "p2",
      "link/named-gone": "p4",
    },
    projects: [entry("ada/engine")],
    linked: [entry("link/named-mural")],
  };

  it("opens the Grid entry a Work Project is tied to", () => {
    expect(legacyProjectPath("p1", state)).toBe("/app/project/ada/engine");
    expect(legacyProjectPath("p2", state)).toBe(
      "/app/project/link/named-mural",
    );
  });

  it("opens the project's own page when no entry stands for it", () => {
    expect(legacyProjectPath("p3", state, [{ id: "p3" }])).toBe(
      "/app/project/work/p3",
    );
    // Its entry was taken off the Grid: the tie no longer leads anywhere.
    expect(legacyProjectPath("p4", state, [{ id: "p4" }])).toBe(
      "/app/project/work/p4",
    );
    expect(legacyProjectPath("p3", null, [{ id: "p3" }])).toBe(
      "/app/project/work/p3",
    );
  });

  it("has no page for a project that is none of the person's", () => {
    expect(legacyProjectPath("p9", state, [{ id: "p3" }])).toBeNull();
    expect(legacyProjectPath("p1", null)).toBeNull();
  });
});
