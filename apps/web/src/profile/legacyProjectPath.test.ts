import { describe, expect, it } from "vitest";

import { legacyProjectPath } from "./legacyProjectPath";

describe("legacyProjectPath", () => {
  const state = {
    workProjectIds: { "ada/engine": "p1", "link/named-mural": "p2" },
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

  it("has no page without a Grid", () => {
    expect(legacyProjectPath("p1", null)).toBeNull();
  });
});
