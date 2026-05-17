import { describe, expect, it } from "vitest";

import { privacyDescription } from "../privacy";

describe("privacyDescription", () => {
  it("describes public project discovery without promising a removed directory", () => {
    const description = privacyDescription("public");

    expect(description).toContain("public projects");
    expect(description.toLowerCase()).not.toContain("directory");
  });
});
