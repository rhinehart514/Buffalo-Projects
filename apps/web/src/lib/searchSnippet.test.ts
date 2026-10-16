import { describe, expect, it } from "vitest";

import { metaDescription, pageTitle } from "./searchSnippet";

describe("pageTitle", () => {
  it("adds the site name when the whole title fits in 60 characters", () => {
    expect(pageTitle("Jobs in Getzville, NY: 46 openings")).toBe(
      "Jobs in Getzville, NY: 46 openings | Buffalo Projects",
    );
  });

  it("drops the site name instead of letting the page's words get cut", () => {
    const core =
      "Roswell Park Comprehensive Cancer Center in Buffalo: open roles";
    expect(pageTitle(core)).toBe(core);
  });
});

describe("metaDescription", () => {
  it("leaves a short description alone", () => {
    expect(metaDescription("Browse 12 openings.")).toBe("Browse 12 openings.");
  });

  it("ends on a whole sentence when one fits", () => {
    const text = `${"A".repeat(100)}. ${"B".repeat(100)}.`;
    expect(metaDescription(text)).toBe(`${"A".repeat(100)}.`);
  });

  it("ends on a whole word with an ellipsis when no sentence fits", () => {
    const text = Array.from({ length: 60 }, () => "word").join(" ");
    const result = metaDescription(text);
    expect(result.length).toBeLessThanOrEqual(160);
    expect(result.endsWith("word…")).toBe(true);
  });
});
