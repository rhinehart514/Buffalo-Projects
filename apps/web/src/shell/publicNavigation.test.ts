import { describe, expect, it } from "vitest";

import {
  isShellPlaceCurrent,
  PUBLIC_FOOTER_GROUPS,
  PUBLIC_FOOTER_LINKS,
  shellPlaces,
  type ShellPlace,
} from "./publicNavigation";

function place(key: ShellPlace["key"]): ShellPlace {
  const found = shellPlaces().find((candidate) => candidate.key === key);
  if (!found) {
    throw new Error(`No ${key} place`);
  }
  return found;
}

describe("public navigation", () => {
  it("offers the same places on every page, Start a project always among them", () => {
    expect(shellPlaces().map(({ label }) => label)).toEqual([
      "Jobs",
      "Events",
      "Start a project",
      "Organizations",
      "Funding",
    ]);
  });

  it("keeps Reports in the footer, not the places, and links the map there", () => {
    expect(shellPlaces().some(({ href }) => href === "/reports")).toBe(false);
    expect(
      PUBLIC_FOOTER_LINKS.filter(({ href }) => href === "/reports"),
    ).toEqual([{ href: "/reports", label: "Reports" }]);
    expect(PUBLIC_FOOTER_LINKS.some(({ href }) => href === "/map")).toBe(true);
  });

  it("groups the footer in three, with each door a person builds through first", () => {
    expect(PUBLIC_FOOTER_GROUPS.map(({ name }) => name)).toEqual([
      "Build",
      "Buffalo",
      "About",
    ]);
    expect(PUBLIC_FOOTER_GROUPS[0].links.slice(0, 3)).toEqual([
      { href: "/projects", label: "Start a project" },
      { href: "/employers", label: "Post a job" },
      { href: "/events/host", label: "Host an event" },
    ]);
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

  it("puts Your projects and each project's room under Projects", () => {
    for (const path of [
      "/projects",
      "/builders",
      "/b/someone",
      "/b/someone/a-project",
    ]) {
      expect(isShellPlaceCurrent(place("projects"), path)).toBe(true);
    }
    for (const path of [
      "/",
      "/jobs",
      "/asks-and-offers",
      "/beta-test",
      "/bread",
      "/start",
    ]) {
      expect(isShellPlaceCurrent(place("projects"), path)).toBe(false);
    }
  });

  it("links no retired vision page or build invitation", () => {
    const hrefs = [
      ...shellPlaces().map(({ href }) => href),
      ...PUBLIC_FOOTER_LINKS.map(({ href }) => href),
    ];
    expect(
      hrefs.filter((href) => /^\/(?:start|vision)(?:\/|$)/u.test(href)),
    ).toEqual([]);
  });

  it("links the developer docs, which the sitemap lists and agents are sent to", () => {
    expect(
      PUBLIC_FOOTER_LINKS.filter(({ href }) => href === "/developers"),
    ).toHaveLength(1);
  });
});
