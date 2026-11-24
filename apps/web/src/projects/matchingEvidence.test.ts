import { describe, expect, it } from "vitest";

import { repositoryOf } from "./matchingEvidence";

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
});
