import { describe, expect, it } from "vitest";

import { metadata } from "./layout";

describe("vouch route metadata", () => {
  it("keeps token-bearing vouch links out of search indexes", () => {
    expect(metadata).toEqual({
      title: "Vouch link | Buffalo Projects",
      robots: { index: false, follow: false },
    });
  });
});
