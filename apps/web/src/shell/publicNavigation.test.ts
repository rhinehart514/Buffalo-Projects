import { globSync } from "node:fs";

import { describe, expect, it } from "vitest";

import {
  hasSiteFooter,
  isPlaceCurrent,
  PUBLIC_FOOTER_GROUPS,
  PUBLIC_FOOTER_LINKS,
  shellPlaces,
  siteSearchFor,
  yourPlaces,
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
      "Start a project",
      "Jobs",
      "Events",
      "Funding",
      "Places to sell",
      "Organizations",
      "Map",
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
    expect(isPlaceCurrent(place("jobs"), "/jobs")).toBe(true);
    expect(isPlaceCurrent(place("jobs"), "/jobs/employer/example")).toBe(true);
    expect(isPlaceCurrent(place("events"), "/events/example")).toBe(true);
    expect(isPlaceCurrent(place("funding"), "/funding/sbir-1")).toBe(true);
    expect(isPlaceCurrent(place("funding"), "/fundingx")).toBe(false);
    expect(
      isPlaceCurrent(place("organizations"), "/organizations/x/claim"),
    ).toBe(true);
    expect(isPlaceCurrent(place("jobs"), "/")).toBe(false);
    expect(isPlaceCurrent(place("jobs"), "/jobs-report")).toBe(false);
    expect(isPlaceCurrent(place("organizations"), "/app/team")).toBe(false);
  });

  // A new one needs its row in SITE_PAGES (publicNavigation.ts).
  it.each([...shellPlaces(), ...yourPlaces(0), ...yourPlaces(1)])(
    "marks $label as current on its own page",
    (item) => {
      expect(isPlaceCurrent(item, item.href)).toBe(true);
    },
  );

  it("puts Your projects and each project's room under Projects", () => {
    for (const path of ["/projects", "/b/someone", "/b/someone/a-project"]) {
      expect(isPlaceCurrent(place("projects"), path)).toBe(true);
    }
    for (const path of [
      "/",
      "/jobs",
      "/asks-and-offers",
      "/beta-test",
      "/bread",
      "/start",
    ]) {
      expect(isPlaceCurrent(place("projects"), path)).toBe(false);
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

/** Every page of one route group, as an address with its parameters filled in. */
function pagesIn(group: string): string[] {
  return globSync(`app/(${group})/**/page.tsx`).map(
    (file) =>
      `/${file
        .split("/")
        .slice(2, -1)
        .filter((segment) => !segment.startsWith("("))
        .map((segment) => segment.replace(/^\[.*\]$/u, "example"))
        .join("/")}`,
  );
}

describe("a signed-in person's own screens", () => {
  const own = [...pagesIn("authenticated"), ...pagesIn("profile")];

  it("finds the pages to check", () => {
    expect(own).toContain("/app/settings");
    expect(own).toContain("/b/example/example");
  });

  // A new one must be named in SITE_PAGES (publicNavigation.ts).
  it.each(own)("%s has no site search and no site footer", (path) => {
    expect(siteSearchFor(path)).toBeNull();
    expect(hasSiteFooter(path, true)).toBe(false);
  });

  it("keeps the footer for a visitor on the places that greet one", () => {
    expect(hasSiteFooter("/projects", false)).toBe(true);
    expect(hasSiteFooter("/saved", false)).toBe(true);
    expect(hasSiteFooter("/b/someone", false)).toBe(false);
    expect(hasSiteFooter("/jobs", true)).toBe(true);
  });
});

describe("the search bar's target", () => {
  const counts = {
    jobs: { count: 3723, window: "today" },
    events: { count: 427, window: "this week" },
  };
  it.each([
    ["/jobs", "/jobs", "Search 3,723 jobs"],
    ["/jobs/role/nurse", "/jobs", "Search 3,723 jobs"],
    ["/events", "/events", "Search events"],
    ["/events/abc", "/events", "Search events"],
    ["/organizations/x", "/organizations", "Search organizations"],
    ["/funding/sbir-1", "/funding", "Search funding"],
    ["/map", "/map", "Search the map"],
    ["/", "/jobs", "Search 3,723 jobs"],
    ["/about", "/jobs", "Search 3,723 jobs"],
    ["/reports", "/jobs", "Search 3,723 jobs"],
  ])("on %s searches %s", (path, action, placeholder) => {
    expect(siteSearchFor(path, counts)).toMatchObject({
      action,
      placeholder,
    });
  });

  it("says what it searches without a number when it has none", () => {
    expect(siteSearchFor("/jobs")?.placeholder).toBe("Search jobs");
  });

  it.each([
    "/admin",
    "/app/settings",
    "/signin",
    "/projects",
    "/b/ada/x",
    "/saved",
    "/agents",
    // These lists filter as you type in a field of their own.
    "/organizations",
    "/funding",
  ])("shows no bar on %s", (path) => {
    expect(siteSearchFor(path, counts)).toBeNull();
  });
});
