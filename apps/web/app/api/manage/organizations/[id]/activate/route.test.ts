import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  organizationGrantFixture,
  organizationRecordFixture,
} from "@/organizations/testFixtures";
import {
  organizationRouteFixture,
  organizationRouteRequest as request,
  organizationRouteContext as context,
  organizationRouteCommand as command,
} from "@/test/organizationRouteFixture";
import { POST } from "./route";
let fixture: ReturnType<typeof organizationRouteFixture>;
beforeEach(() => {
  fixture = organizationRouteFixture();
});
afterEach(() => {
  fixture.restore();
});
describe("POST organization activate", () => {
  it("commits the owner's reviewed draft and returns the public projection and lifecycle revision", async () => {
    const response = await POST(request(), context());
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      ok: true,
      revision: 3,
      publicImpact: "published",
      projection: {
        organization: {
          lifecycle: "active",
          revision: 3,
          authoredDescription: command().authoredDescription,
        },
      },
    });
    expect(
      fixture.values.get("organizationsV2/organization:one"),
    ).toMatchObject({ lifecycle: "active", revision: 3 });
    expect(
      fixture.updated.find(({ path }) => path.includes("/revisions/"))?.data,
    ).toMatchObject({
      aggregateRevision: 3,
      changedFields: ["lifecycle", "authoredDescription"],
    });
  });
  it.each(["steward", "viewer"] as const)(
    "does not activate for a %s",
    async (role) => {
      fixture.seed(
        "organizationsV2/organization:one/grants/grant:operator",
        organizationGrantFixture({ role }),
      );
      expect((await POST(request(), context())).status).toBe(404);
      expect(fixture.updated).toEqual([]);
    },
  );
  it("requires authentication and verified email", async () => {
    expect((await POST(request(command(), false), context())).status).toBe(401);
    fixture.verify.mockResolvedValue({
      uid: "person:operator",
      email: "owner@example.org",
      email_verified: false,
    });
    expect((await POST(request(), context())).status).toBe(403);
    expect(fixture.updated).toEqual([]);
  });
  it("rejects malformed commands and stale revisions without writes", async () => {
    expect(
      (await POST(request({ ...command(), lifecycle: "active" }), context()))
        .status,
    ).toBe(400);
    expect((await POST(request(command(1)), context())).status).toBe(409);
    expect(fixture.updated).toEqual([]);
  });
  it.each(["active", "closed"] as const)(
    "does not activate a %s organization",
    async (lifecycle) => {
      fixture.seed(
        "organizationsV2/organization:one",
        organizationRecordFixture({ lifecycle, revision: 2 }),
      );
      expect((await POST(request(), context())).status).toBe(409);
      expect(fixture.updated).toEqual([]);
    },
  );
  it("refuses a disputed identity and leaves the draft private", async () => {
    fixture.seed(
      "organizationsV2/organization:one",
      organizationRecordFixture({
        lifecycle: "inactive",
        identityState: "contested",
        revision: 2,
      }),
    );
    expect((await POST(request(), context())).status).toBe(422);
    expect(fixture.updated).toEqual([]);
  });
});
