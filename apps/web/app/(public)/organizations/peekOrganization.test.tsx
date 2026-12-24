import { isValidElement } from "react";
import { describe, expect, it, vi } from "vitest";

import { peekOrganization } from "./peekOrganization";

import * as pageRead from "@/organizations/pageRead";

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
    vi.spyOn(pageRead, "loadOrganizationPage").mockResolvedValue(null);
    expect(isValidElement(await peekOrganization("/organizations/arca"))).toBe(
      true,
    );
  });
});
