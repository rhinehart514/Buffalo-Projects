import { describe, expect, it } from "vitest";

import { builderMatchSources, repositoryOf } from "./matchingEvidence";

describe("the repository a Project names", () => {
  it("reads owner/name from a GitHub address and nothing from anything else", () => {
    expect(repositoryOf("https://github.com/me/puckapi")).toBe("me/puckapi");
    expect(repositoryOf("https://github.com/me/puckapi.git/")).toBe(
      "me/puckapi",
    );
    expect(repositoryOf("https://example.com/me/puckapi")).toBeNull();
    expect(repositoryOf("https://github.com/me")).toBeNull();
    expect(repositoryOf(undefined)).toBeNull();
  });

  it("carries it on the Project's match source", () => {
    const [source] = builderMatchSources(
      null,
      [
        {
          id: "p1",
          title: "Hockey numbers",
          description: "",
          githubRepoUrl: "https://github.com/me/puckapi",
        },
      ],
      false,
    );
    expect(source?.repo).toBe("me/puckapi");
  });
});
