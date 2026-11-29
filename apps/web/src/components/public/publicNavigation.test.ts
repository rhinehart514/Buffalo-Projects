import { describe, expect, it } from "vitest";

import {
  isPublicNavigationCurrent,
  PUBLIC_FOOTER_LINKS,
  PUBLIC_UTILITY_LINKS,
} from "./publicNavigation";

describe("connected public navigation", () => {
  it("keeps Jobs and Events inside Explore while recognizing resource detail pages", () => {
    expect(isPublicNavigationCurrent("/", "/jobs/employer/example")).toBe(true);
    expect(isPublicNavigationCurrent("/", "/events/example-event")).toBe(true);
    expect(isPublicNavigationCurrent("/spaces", "/spaces/469-franklin")).toBe(
      true,
    );
    expect(
      isPublicNavigationCurrent(
        "/organizations",
        "/organizations/example/claim",
      ),
    ).toBe(true);
  });

  it("shows two places in the site bar, and no retired build invitations", () => {
    expect(PUBLIC_UTILITY_LINKS).toEqual([
      { href: "/", label: "Explore Buffalo" },
      { href: "/builders", label: "Builders" },
    ]);
    expect(
      [...PUBLIC_UTILITY_LINKS, ...PUBLIC_FOOTER_LINKS].filter(
        ({ href }) => href === "/start" || href.startsWith("/start/"),
      ),
    ).toEqual([]);
  });

  it("does not select discovery or resource links for unrelated route prefixes", () => {
    expect(isPublicNavigationCurrent("/", "/spaces")).toBe(false);
    expect(isPublicNavigationCurrent("/", "/jobs-report")).toBe(false);
    expect(isPublicNavigationCurrent("/spaces", "/spaceship")).toBe(false);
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
      "/vision",
      "/asks-and-offers",
      "/beta-test",
      "/bread",
      "/start",
    ]) {
      expect(isPublicNavigationCurrent("/builders", path)).toBe(false);
    }
  });

  it("links the vision page only from the footer", () => {
    expect(
      PUBLIC_UTILITY_LINKS.filter(({ href }) => href.startsWith("/vision")),
    ).toEqual([]);
    expect(
      PUBLIC_FOOTER_LINKS.filter(({ href }) => href === "/vision"),
    ).toHaveLength(1);
  });
});
