import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { GET as getOrganization } from "../organizations/[idOrSlug]/route";
import { GET as getTeams } from "../teams/route";

import { adminPublicReadDb } from "@/services/firebaseAdmin";
import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
} from "@/test/adminNetworkFixture";

const SITE = "https://buffaloprojects.com";

beforeEach(() => {
  const { db } = installAdminNetworkFixture("owner", "owner@example.org");
  // Organization pages read over their own connection; here, the same store.
  Object.defineProperty(adminPublicReadDb, "collection", {
    configurable: true,
    value: db.collection.bind(db),
  });
});
afterEach(() => {
  Reflect.deleteProperty(adminPublicReadDb, "collection");
  restoreAdminNetworkFixture();
});

// The handlers are tested on their own; this checks each route is wired to
// the production reads and answers an empty store the way a visitor expects.
describe("public route wiring", () => {
  it("answers an unknown organization without throwing", async () => {
    const response = await getOrganization(
      new Request(`${SITE}/api/organizations/nobody-here`),
      { params: Promise.resolve({ idOrSlug: "nobody-here" }) },
    );
    expect(response.status).toBe(404);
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
