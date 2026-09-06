import { describe, expect, it } from "vitest";

import { isPublicNavigationCurrent } from "./publicNavigation";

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
});
