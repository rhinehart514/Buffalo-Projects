import { isValidElement } from "react";
import { describe, expect, it } from "vitest";

import { peekOrganization } from "./peekOrganization";

describe("peekOrganization", () => {
  it.each([
    "/organizations",
    "/organizations/add",
    "/organizations/arca/claim",
    "/organizations/arca/corrections",
    "/organizations/ARCA",
    "/organizations/../jobs/x",
    "/jobs/arca",
    "https://example.com/organizations/arca",
  ])("refuses %s", async (href) => {
    await expect(peekOrganization(href)).rejects.toThrow(
      "Only an Organization's own page opens beside the grid.",
    );
  });

  it("opens an Organization's own page", async () => {
    expect(isValidElement(await peekOrganization("/organizations/arca"))).toBe(
      true,
    );
  });
});
