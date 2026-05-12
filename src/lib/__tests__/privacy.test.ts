import { describe, expect, it } from "vitest";

import { privacyDescription } from "../privacy";

describe("privacyDescription", () => {
  it("describes public proof discovery without promising a removed directory", () => {
    const description = privacyDescription("public");

    expect(description).toContain("public proof");
    expect(description.toLowerCase()).not.toContain("directory");
  });
});
