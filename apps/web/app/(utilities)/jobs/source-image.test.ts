import { describe, expect, it } from "vitest";

import { sourceImageFor } from "./source-image";

describe("sourceImageFor", () => {
  it("uses the canonical source image when the source has one", () => {
    const image = sourceImageFor(
      "acv-auctions-www-acvauctions-com-careers-jobs-at-acv",
      "ACV Auctions",
    );

    expect(image?.localPath).toMatch(/^\/jobs\/sources\//);
    expect(image?.alt).toBe("ACV Auctions mark");
  });

  it("reuses an audited employer image for a board listing", () => {
    const image = sourceImageFor(
      "43north-jobs-43north-org-jobs",
      "ACV Auctions",
    );

    expect(image?.localPath).toMatch(/^\/jobs\/sources\//);
    expect(image?.sourceUrl).toContain("acvauctions.com");
  });

  it("matches harmless organization suffix differences", () => {
    const image = sourceImageFor(
      "43north-jobs-43north-org-jobs",
      "Rich Products Corporation",
    );

    expect(image?.localPath).toMatch(/^\/jobs\/sources\//);
  });

  it("does not invent imagery for an unknown employer", () => {
    expect(
      sourceImageFor("43north-jobs-43north-org-jobs", "Unknown Employer"),
    ).toBeNull();
  });
});
