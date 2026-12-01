import { describe, expect, it } from "vitest";

import {
  isPublicNavigationCurrent,
  PUBLIC_FOOTER_GROUPS,
  PUBLIC_FOOTER_LINKS,
  PUBLIC_UTILITY_LINKS,
} from "./publicNavigation";

describe("connected public navigation", () => {
  it("shows the four places in the site bar", () => {
    expect(PUBLIC_UTILITY_LINKS.map(({ label }) => label)).toEqual([
      "Jobs",
      "Events",
      "Builders",
      "Organizations",
    ]);
  });

  it("marks a place current on its own pages only", () => {
    expect(isPublicNavigationCurrent("/jobs", "/jobs/employer/example")).toBe(
      true,
    );
    expect(isPublicNavigationCurrent("/events", "/events/example-event")).toBe(
      true,
    );
    expect(
      isPublicNavigationCurrent(
        "/organizations",
        "/organizations/example/claim",
      ),
    ).toBe(true);
    expect(isPublicNavigationCurrent("/jobs", "/jobs-report")).toBe(false);
    expect(isPublicNavigationCurrent("/events", "/")).toBe(false);
    expect(isPublicNavigationCurrent("/organizations", "/app/team")).toBe(
      false,
    );
  });

  it("puts builder pages, asks and the ways in under Builders", () => {
    for (const path of [
      "/builders",
      "/b/someone",
      "/b/someone/a-project",
      "/asks",
      "/asks/abc123",
      "/grid",
      "/beta",
    ]) {
      expect(isPublicNavigationCurrent("/builders", path)).toBe(true);
    }
    for (const path of [
      "/",
      "/jobs",
      "/asks-and-offers",
      "/beta-test",
      "/bread",
    ]) {
      expect(isPublicNavigationCurrent("/builders", path)).toBe(false);
    }
  });

  it("keeps the footer to three labelled groups with no Cohort or Space label", () => {
    expect(PUBLIC_FOOTER_GROUPS.map(({ label }) => label)).toEqual([
      "Around Buffalo",
      "Data and guides",
      "Buffalo Projects",
    ]);
    expect(PUBLIC_FOOTER_LINKS.length).toBeLessThanOrEqual(12);
    const labels = [...PUBLIC_UTILITY_LINKS, ...PUBLIC_FOOTER_LINKS].map(
      ({ label }) => label,
    );
    expect(labels.filter((label) => /cohort|space/iu.test(label))).toEqual([]);
  });

  it("links no page that now redirects", () => {
    const retired =
      /^\/(?:start|spaces|open-cohort|vision|chatgpt|reports$|methodology|early-access|signup|cohorts\/interest|guides\/wny-ai-resources)(?:\/|$)/u;
    expect(
      [...PUBLIC_UTILITY_LINKS, ...PUBLIC_FOOTER_LINKS]
        .map(({ href }) => href)
        .filter((href) => retired.test(href)),
    ).toEqual([]);
  });
});
