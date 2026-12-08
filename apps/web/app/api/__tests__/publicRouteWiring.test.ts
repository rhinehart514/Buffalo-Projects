import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GET as getBuilder } from "../builders/[handle]/route";
import { GET as listBuilders } from "../builders/public/route";
import { GET as getOrganization } from "../organizations/[idOrSlug]/route";
import { GET as getTeams } from "../teams/route";

import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
} from "@/test/adminNetworkFixture";

const SITE = "https://buffaloprojects.com";

beforeEach(() => {
  installAdminNetworkFixture("owner", "owner@example.org");
  vi.stubEnv("PUBLIC_PROFILES_OPEN", "true");
});
afterEach(() => {
  restoreAdminNetworkFixture();
  vi.unstubAllEnvs();
});

// The handlers are tested on their own; this checks each route is wired to
// the production reads and answers an empty store the way a visitor expects.
describe("public route wiring", () => {
  it("answers an unknown builder with 404", async () => {
    const response = await getBuilder(
      new Request(`${SITE}/api/builders/nobody-here`),
      { params: Promise.resolve({ handle: "nobody-here" }) },
    );
    expect(response.status).toBe(404);
  });

  it("lists no builders from an empty store", async () => {
    const response = await listBuilders(
      new Request(`${SITE}/api/builders/public`),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ builders: [] });
  });

  it("answers an unknown organization without throwing", async () => {
    const response = await getOrganization(
      new Request(`${SITE}/api/organizations/nobody-here`),
      { params: Promise.resolve({ idOrSlug: "nobody-here" }) },
    );
    // 404 with a loaded snapshot; 503 where the test has none to read.
    expect([404, 503]).toContain(response.status);
  });

  it("keeps teams to signed-in people", async () => {
    const response = await getTeams(new Request(`${SITE}/api/teams`));
    expect(response.status).toBe(401);
  });

  it("lists no teams for a signed-in person on none", async () => {
    const response = await getTeams(
      new Request(`${SITE}/api/teams`, {
        headers: { authorization: "Bearer owner" },
      }),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ teams: [] });
  });
});
