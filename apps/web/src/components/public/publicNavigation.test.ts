import { describe, expect, it } from "vitest";

import {
  isShellPlaceCurrent,
  PUBLIC_FOOTER_LINKS,
  shellPlaces,
  type ShellPlace,
} from "./publicNavigation";

function place(key: ShellPlace["key"]): ShellPlace {
  const found = shellPlaces({ builders: true }).find(
    (candidate) => candidate.key === key,
  );
  if (!found) {
    throw new Error(`No ${key} place`);
  }
  return found;
}

describe("public navigation", () => {
  it("offers the same places on every page, and Builders only once builder pages are public", () => {
    expect(shellPlaces({ builders: false }).map(({ label }) => label)).toEqual([
      "Jobs",
      "Events",
      "Organizations",
      "Reports",
    ]);
    expect(shellPlaces({ builders: true }).map(({ label }) => label)).toEqual([
      "Jobs",
      "Events",
      "Organizations",
      "Builders",
      "Reports",
    ]);
  });

  it("never offers an empty Asks place: asks are a view of Builders", () => {
    for (const builders of [false, true]) {
      expect(
        shellPlaces({ builders }).filter(({ href }) => href === "/asks"),
      ).toEqual([]);
    }
  });

  it("marks the place that holds a page, its detail pages included", () => {
    expect(isShellPlaceCurrent(place("jobs"), "/jobs")).toBe(true);
    expect(isShellPlaceCurrent(place("jobs"), "/jobs/employer/example")).toBe(
      true,
    );
    expect(isShellPlaceCurrent(place("events"), "/events/example")).toBe(true);
    expect(
      isShellPlaceCurrent(place("organizations"), "/organizations/x/claim"),
    ).toBe(true);
    expect(isShellPlaceCurrent(place("jobs"), "/")).toBe(false);
    expect(isShellPlaceCurrent(place("jobs"), "/jobs-report")).toBe(false);
    expect(isShellPlaceCurrent(place("organizations"), "/app/team")).toBe(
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
      expect(isShellPlaceCurrent(place("builders"), path)).toBe(true);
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
      expect(isShellPlaceCurrent(place("builders"), path)).toBe(false);
    }
  });

  it("links the vision page and no retired build invitation from the places", () => {
    const hrefs = shellPlaces({ builders: true }).map(({ href }) => href);
    expect(hrefs.filter((href) => href.startsWith("/vision"))).toEqual([]);
    expect(
      [...hrefs, ...PUBLIC_FOOTER_LINKS.map(({ href }) => href)].filter(
        (href) => href === "/start" || href.startsWith("/start/"),
      ),
    ).toEqual([]);
    expect(
      PUBLIC_FOOTER_LINKS.filter(({ href }) => href === "/vision"),
    ).toHaveLength(1);
  });

  it("links the developer docs, which the sitemap lists and agents are sent to", () => {
    expect(
      PUBLIC_FOOTER_LINKS.filter(({ href }) => href === "/developers"),
    ).toHaveLength(1);
  });
});
