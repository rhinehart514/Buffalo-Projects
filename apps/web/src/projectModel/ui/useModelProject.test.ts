import { describe, expect, it } from "vitest";

import { repoOf } from "./useModelProject";

describe("repoOf", () => {
  it("reads owner/repo from a GitHub address, in lower case", () => {
    expect(repoOf("https://github.com/Acme/Widget")).toBe("acme/widget");
    expect(repoOf("https://www.github.com/acme/widget.git")).toBe(
      "acme/widget",
    );
    expect(repoOf("https://github.com/acme/widget/tree/main")).toBe(
      "acme/widget",
    );
  });

  it("is null for anything else", () => {
    expect(repoOf("https://example.com/acme/widget")).toBeNull();
    expect(repoOf("https://github.com/acme")).toBeNull();
    expect(repoOf(null)).toBeNull();
    expect(repoOf("nope")).toBeNull();
  });
});
