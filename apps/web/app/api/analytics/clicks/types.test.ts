import { describe, expect, it } from "vitest";

import { CLICK_COUNTER_FIELDS, CLICK_TYPES } from "./types";

describe("analytics click types", () => {
  it("accepts only supported click categories", () => {
    expect(CLICK_TYPES).toEqual([
      "demo",
      "github",
      "supporting",
      "contact",
      "share",
    ]);
  });

  it("keeps each category mapped to its persisted counter field", () => {
    expect(CLICK_COUNTER_FIELDS).toEqual({
      demo: "demoClicks",
      github: "githubClicks",
      supporting: "supportingClicks",
      contact: "contactClicks",
      share: "shareClicks",
    });
  });
});
