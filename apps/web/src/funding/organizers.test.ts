import { describe, expect, it, vi } from "vitest";

import type { FundingProgram } from "./contracts";
import {
  organizerOrganization,
  organizerPage,
  programsRunBy,
  siteKey,
} from "./organizers";

const program = (id: string, organizerUrl: string): FundingProgram => ({
  id,
  name: `Program ${id}`,
  organizer: { name: "Fixture Agency", url: organizerUrl },
  kind: "loan",
  summary: "A fixture program.",
  sourceUrl: `${organizerUrl}program`,
  applyUrl: null,
  status: "rolling",
  deadline: null,
  opensAt: null,
  facts: [
    {
      field: "eligibility",
      text: "Companies in Western New York.",
      quote: "open to companies in Western New York",
    },
  ],
  rules: [],
  checkedAt: "2026-12-07",
});

const organization = (slug: string, canonicalWebsite: string | null) => ({
  organization: { slug, canonicalWebsite },
});

describe("which Organization runs a funding program", () => {
  it("keys an address by host and path, ignoring www, case and a trailing slash", () => {
    expect(siteKey("https://www.Launch.example/")).toBe("launch.example");
    expect(siteKey("https://county.example/agencies/ida/?ref=x")).toBe(
      "county.example/agencies/ida",
    );
    expect(siteKey("not a url")).toBeNull();
    expect(siteKey(null)).toBeNull();
  });

  it("lists the programs whose organizer is the Organization's own website", () => {
    const programs = [
      program("a", "https://www.launch.example/"),
      program("b", "https://county.example/agencies/ida/"),
      program("c", "https://launch.example"),
    ];
    expect(
      programsRunBy("https://launch.example", programs).map((p) => p.id),
    ).toEqual(["a", "c"]);
    // A county site that hosts an agency doesn't take the agency's programs.
    expect(programsRunBy("https://county.example/", programs)).toEqual([]);
    expect(programsRunBy(null, programs)).toEqual([]);
  });

  it("links a program to its Organization only when exactly one is at that address", () => {
    const loan = program("a", "https://www.launch.example/");
    const launch = organization("launch", "https://launch.example");
    expect(
      organizerOrganization(loan, [
        launch,
        organization("other", "https://other.example"),
        organization("no-site", null),
      ]),
    ).toBe(launch);
    expect(
      organizerOrganization(loan, [
        launch,
        organization("launch-copy", "https://www.launch.example/"),
      ]),
    ).toBeNull();
    expect(organizerOrganization(loan, [])).toBeNull();
  });

  it("gives a program page our Organization page, or nothing when the read fails", async () => {
    const loan = program("a", "https://www.launch.example/");
    await expect(
      organizerPage(loan, async () => [
        organization("launch ny", "https://launch.example"),
      ]),
    ).resolves.toEqual({
      slug: "launch ny",
      href: "/organizations/launch%20ny",
    });
    await expect(organizerPage(loan, async () => [])).resolves.toBeNull();
    const logged = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    await expect(
      organizerPage(loan, () => Promise.reject(new TypeError("unreachable"))),
    ).resolves.toBeNull();
    expect(logged).toHaveBeenCalledWith(
      "[funding] organization read failed; organizer links off-site only",
      "TypeError",
    );
    logged.mockRestore();
  });
});
