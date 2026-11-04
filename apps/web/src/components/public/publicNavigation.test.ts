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
      href: "/opportunities",
      label: "Opportunities",
    });
    expect(
      isPublicNavigationCurrent("/opportunities", "/opportunities/example"),
    ).toBe(true);
    expect(
      isPublicNavigationCurrent("/opportunities", "/opportunities-extra"),
    ).toBe(false);
    expect(isPublicNavigationCurrent("/", "/opportunities/example")).toBe(
      false,
    );
  });

  it("does not select discovery or resource links for unrelated route prefixes", () => {
    expect(isPublicNavigationCurrent("/", "/spaces")).toBe(false);
    expect(isPublicNavigationCurrent("/", "/jobs-report")).toBe(false);
    expect(isPublicNavigationCurrent("/spaces", "/spaceship")).toBe(false);
    expect(
      isPublicNavigationCurrent(
        "/organizations",
        "/manage/organizations/example",
      ),
    ).toBe(false);
  });

  it("puts the ship log and ask, exhibit and output pages under Build", () => {
    for (const path of [
      "/shipped",
      "/asks/abc123",
      "/exhibits/abc123",
      "/production/abc123",
    ]) {
      expect(isPublicNavigationCurrent("/shipped", path)).toBe(true);
    }
    for (const path of ["/", "/jobs", "/vision", "/app/build"]) {
      expect(isPublicNavigationCurrent("/shipped", path)).toBe(false);
    }
  });

  it("links Build from the primary nav and the vision page only from the footer", () => {
    expect(PUBLIC_UTILITY_LINKS).toContainEqual({
      href: "/shipped",
      label: "Build",
    });
    expect(
      PUBLIC_UTILITY_LINKS.filter(({ href }) => href.startsWith("/vision")),
    ).toEqual([]);
    expect(
      PUBLIC_FOOTER_LINKS.filter(({ href }) => href === "/vision"),
    ).toHaveLength(1);
  });
});
