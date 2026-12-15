import { describe, expect, it } from "vitest";

import { BRING_MAX, bringList, repoFullName } from "./repoName";

describe("repository names an agent's link carries", () => {
  it("reads owner/name from a name or a GitHub address", () => {
    expect(repoFullName("ada/engine")).toBe("ada/engine");
    expect(repoFullName("https://github.com/ada/engine.git")).toBe(
      "ada/engine",
    );
    expect(repoFullName("github.com/ada/engine/tree/main")).toBe("ada/engine");
    expect(repoFullName("a delivery app")).toBeNull();
  });

  it("keeps each repository once, in order, and at most BRING_MAX", () => {
    expect(bringList("ada/engine, Ada/Engine ,ada/notes")).toEqual([
      "ada/engine",
      "ada/notes",
    ]);
    const many = Array.from({ length: 9 }, (_, i) => `ada/r${i}`).join(",");
    expect(bringList(many)).toHaveLength(BRING_MAX);
    expect(bringList("<script>,../x")).toEqual([]);
  });
});
