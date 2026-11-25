import { describe, expect, it } from "vitest";

import { metadata } from "../layout";

describe("take-back route metadata", () => {
  it("keeps the secret out of search indexes and referrers", () => {
    expect(metadata).toMatchObject({
      robots: { index: false, follow: false },
      referrer: "no-referrer",
    });
  });
});
