import { describe, expect, it } from "vitest";

import { legacyAppRedirect } from "./legacyAppPaths";

const at = (path: string) => new URL(path, "https://buffaloprojects.com");

describe("legacyAppRedirect", () => {
  it.each([
    ["next", "/app", 308],
    ["build", "/app", 308],
    ["intelligence", "/app", 308],
    ["actions/", "/app", 308],
    ["projects", "/app", 308],
    ["private", "/app", 308],
    ["projects/new", "/app?new=1", 307],
    ["people", "/app", 308],
    ["calls", "/app", 308],
    ["import", "/app?new=1&from=github", 308],
    ["profile", "/app/settings#account", 308],
    ["profile/vouches", "/app/settings#vouches", 308],
  ])("sends /app/%s to %s", (from, to, status) => {
    const redirect = legacyAppRedirect(at(`/app/${from}`));
    expect(redirect?.status).toBe(status);
    expect(redirect?.location.href).toBe(at(to).href);
  });

  it("keeps the query an old link carried, under the destination's own", () => {
    expect(
      legacyAppRedirect(at("/app/projects/new?from=profile&new=0"))?.location
        .href,
    ).toBe(at("/app?from=profile&new=1").href);
  });

  it.each([
    ["/app?view=people", "/app"],
    ["/app?view=jobs&job=abc", "/app?job=abc"],
    ["/app?view=projects&display=results", "/app"],
    ["/app?display=tracks", "/app"],
    ["/app?__variant=lanes&new=1", "/app?new=1"],
  ])("lands the retired home view %s on the board", (from, to) => {
    const redirect = legacyAppRedirect(at(from));
    expect(redirect?.status).toBe(308);
    expect(redirect?.location.href).toBe(at(to).href);
  });

  it.each([
    "/app",
    "/app?new=1",
    "/app/team",
    "/app/settings",
    `/app/${"profile-preview"}`,
    "/app/project/ada/puck",
    "/app/abc123",
    "/application",
  ])("leaves the live address %s alone", (path) => {
    expect(legacyAppRedirect(at(path))).toBeNull();
  });
});
