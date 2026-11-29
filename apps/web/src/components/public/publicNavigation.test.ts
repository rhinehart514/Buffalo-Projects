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

  it("keeps opportunity detail pages under Opportunities", () => {
    expect(PUBLIC_UTILITY_LINKS).toContainEqual({
      href: "/start",
      label: "Opportunities",
    });
    expect(isPublicNavigationCurrent("/start", "/start/example")).toBe(true);
    expect(isPublicNavigationCurrent("/start", "/start-extra")).toBe(false);
    expect(isPublicNavigationCurrent("/", "/start/example")).toBe(false);
  });

  it("does not select discovery or resource links for unrelated route prefixes", () => {
    expect(isPublicNavigationCurrent("/", "/spaces")).toBe(false);
    expect(isPublicNavigationCurrent("/", "/jobs-report")).toBe(false);
    expect(isPublicNavigationCurrent("/spaces", "/spaceship")).toBe(false);
    expect(isPublicNavigationCurrent("/organizations", "/app/team")).toBe(
      false,
    );
  });

  it("puts the asks index and each ask's page under Asks", () => {
    for (const path of ["/asks", "/asks/abc123"]) {
      expect(isPublicNavigationCurrent("/asks", path)).toBe(true);
    }
    for (const path of ["/", "/jobs", "/vision", "/asks-and-offers"]) {
      expect(isPublicNavigationCurrent("/asks", path)).toBe(false);
    }
  });

  it("links Asks from the primary nav and the vision page only from the footer", () => {
    expect(PUBLIC_UTILITY_LINKS).toContainEqual({
      href: "/asks",
      label: "Asks",
    });
    expect(
      PUBLIC_UTILITY_LINKS.filter(({ href }) => href.startsWith("/vision")),
    ).toEqual([]);
    expect(
      PUBLIC_FOOTER_LINKS.filter(({ href }) => href === "/vision"),
    ).toHaveLength(1);
  });
});
