import { describe, expect, it } from "vitest";

import { legacyProjectPath } from "./legacyProjectPath";

describe("legacyProjectPath", () => {
  const state = {
    state: {
      workProjectIds: { "ada/engine": "p1", "link/named-mural": "p2" },
    },
    coOwned: [{ projectId: "p4" }],
  };

  it("opens the Grid entry a Work Project was tied to", () => {
    expect(legacyProjectPath("p1", state)).toBe("/app/project/ada/engine");
    expect(legacyProjectPath("p2", state)).toBe(
      "/app/project/link/named-mural",
    );
  });

  it("has no page for a project nothing is tied to", () => {
    expect(legacyProjectPath("p3", state)).toBeNull();
  });

  it("opens a project someone else started on its co-owned page", () => {
    expect(legacyProjectPath("p4", state)).toBe("/app/project/co-owned/p4");
  });

  it("has no page without a Grid", () => {
    expect(legacyProjectPath("p1", null)).toBeNull();
  });
});
