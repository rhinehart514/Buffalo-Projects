import { describe, expect, it } from "vitest";

import { legacyAppRedirect, ownPageDestination } from "./legacyAppPaths";

const at = (path: string) => new URL(path, "https://buffaloprojects.com");

describe("legacyAppRedirect", () => {
  it.each([
    ["portfolio", "/app"],
    ["today", "/app"],
    ["sources", "/app"],
    ["import", "/app"],
    ["projects/new", "/app"],
    ["project/ada/puck", "/app"],
    ["profile-preview", "/app"],
    ["team", "/app"],
    ["team/join/abc", "/app"],
    ["next", "/app"],
    ["actions/", "/app"],
    ["p/abc123", "/app?project=abc123"],
    ["abc123", "/app?project=abc123"],
    ["connect/seed-wny", "/organizations/seed-wny"],
    ["profile", "/app/settings#account"],
    ["profile/vouches", "/app/settings#account"],
  ])("sends /app/%s to %s", (from, to) => {
    const redirect = legacyAppRedirect(at(`/app/${from}`));
    expect(redirect?.status).toBe(308);
    expect(redirect?.location.href).toBe(at(to).href);
  });

  it("keeps the query an old link carried, under the destination's own", () => {
    expect(
      legacyAppRedirect(at("/app/p/abc?from=email&project=x"))?.location.href,
    ).toBe(at("/app?from=email&project=abc").href);
    expect(
      legacyAppRedirect(at("/app/import?github=connected"))?.location.href,
    ).toBe(at("/app?github=connected").href);
  });

  it.each([
    "/app",
    "/app/",
    "/app/settings",
    "/app/settings/x",
    "/application",
  ])("leaves the live address %s alone", (path) => {
    expect(legacyAppRedirect(at(path))).toBeNull();
  });
});

describe("ownPageDestination", () => {
  it("lands a signed-in builder on Your projects, or one project's room", () => {
    expect(
      ownPageDestination({ handle: "ada", project: null, here: "/app" }),
    ).toBe("/projects");
    expect(
      ownPageDestination({ handle: "ada", project: "abc", here: "/app" }),
    ).toBe("/b/ada/abc");
  });

  it("ignores a project id that is not one", () => {
    expect(
      ownPageDestination({ handle: "ada", project: "../x", here: "/app" }),
    ).toBe("/projects");
  });

  it("sends someone signed out to sign in and back", () => {
    expect(
      ownPageDestination({
        handle: null,
        project: "abc",
        here: "/app?project=abc",
      }),
    ).toBe("/signin?redirect=%2Fapp%3Fproject%3Dabc");
  });

  it("carries an address pasted before email sign-in to Your projects", () => {
    expect(
      ownPageDestination({
        handle: "ada",
        project: null,
        here: "/app?add=github.com%2Fada%2Fengine",
        add: "github.com/ada/engine",
      }),
    ).toBe("/projects?add=github.com%2Fada%2Fengine");
  });
});
