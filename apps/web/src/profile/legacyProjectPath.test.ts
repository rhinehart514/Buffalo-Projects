import { describe, expect, it } from "vitest";

import { legacyProjectPath } from "./legacyProjectPath";

describe("legacyProjectPath", () => {
  it.each([
    ["https://github.com/ada/engine", "/app/project/ada/engine"],
    ["https://github.com/ada/engine/", "/app/project/ada/engine"],
    ["https://github.com/ada/engine.git", "/app/project/ada/engine"],
    [
      "http://www.github.com/ada/my.repo-1/tree/main",
      "/app/project/ada/my.repo-1",
    ],
  ])("opens %s at its repository page", (githubRepoUrl, path) => {
    expect(legacyProjectPath({ githubRepoUrl })).toBe(path);
  });

  it.each([
    undefined,
    "",
    "https://example.com/ada/engine",
    "https://github.com/ada",
    "not a link",
  ])("has no page for %j", (githubRepoUrl) => {
    expect(legacyProjectPath({ githubRepoUrl })).toBeNull();
  });

  it("has no page when there is no project", () => {
    expect(legacyProjectPath(null)).toBeNull();
  });
});
