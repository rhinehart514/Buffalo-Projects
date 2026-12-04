import { describe, expect, it } from "vitest";

import { legacyAppRedirect } from "./legacyAppPaths";

const at = (path: string) => new URL(path, "https://buffaloprojects.com");

describe("legacyAppRedirect", () => {
  it.each([
    ["next", "/app", 308],
    ["build", "/app", 308],
    ["intelligence", "/app", 308],
    ["actions/", "/app", 308],
    ["projects", "/app", 307],
    ["private", "/app", 307],
    ["projects/new", "/app?new=1", 307],
    ["people", "/app", 307],
    ["calls", "/app", 307],
    ["profile", "/app/settings#account", 308],
    ["profile/vouches", "/app/settings#vouches", 308],
    ["import", "/app/sources", 308],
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
    expect(
      legacyAppRedirect(at("/app/import?github=connected"))?.location.href,
    ).toBe(at("/app/sources?github=connected").href);
  });

  it.each([
    "/app",
    "/app/team",
    "/app/settings",
    "/app/sources",
    `/app/${"profile-preview"}`,
    "/app/project/ada/puck",
    "/app/abc123",
    "/application",
  ])("leaves the live address %s alone", (path) => {
    expect(legacyAppRedirect(at(path))).toBeNull();
  });
});
