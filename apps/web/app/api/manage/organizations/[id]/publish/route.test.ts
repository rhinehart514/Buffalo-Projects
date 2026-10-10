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
  fixture.seed(
    "organizationsV2/organization:one",
    organizationRecordFixture({ revision: 2 }),
  );
});
afterEach(() => {
  fixture.restore();
});
describe("POST organization publish", () => {
  it.each(["owner", "steward"] as const)(
    "publishes the exact reviewed fields for a %s",
    async (role) => {
      fixture.seed(
        "organizationsV2/organization:one/grants/grant:operator",
        organizationGrantFixture({ role }),
      );
      const response = await POST(request(), context());
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({
        ok: true,
        revision: 3,
        changedFields: ["authoredDescription"],
        organization: {
          revision: 3,
          authoredDescription: command().authoredDescription,
        },
        projection: {
          organization: {
            revision: 3,
            authoredDescription: command().authoredDescription,
          },
        },
      });
      expect(
        fixture.values.get("organizationsV2/organization:one"),
      ).toMatchObject({
        revision: 3,
        authoredDescription: command().authoredDescription,
      });
    },
  );
  it("conceals viewer and missing grants without writing", async () => {
    fixture.seed(
      "organizationsV2/organization:one/grants/grant:operator",
      organizationGrantFixture({ role: "viewer" }),
    );
    expect((await POST(request(), context())).status).toBe(404);
    fixture.values.delete(
      "organizationsV2/organization:one/grants/grant:operator",
    );
    expect((await POST(request(), context())).status).toBe(404);
    expect(fixture.updated).toEqual([]);
  });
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
      (
        await POST(
          request({ ...command(), stewardship: "stewarded" }),
          context(),
        )
      ).status,
    ).toBe(400);
    expect((await POST(request(command(1)), context())).status).toBe(409);
    expect(fixture.updated).toEqual([]);
  });
  it.each(["inactive", "closed"] as const)(
    "does not publish a %s organization",
    async (lifecycle) => {
      fixture.seed(
        "organizationsV2/organization:one",
        organizationRecordFixture({ lifecycle, revision: 2 }),
      );
      expect((await POST(request(), context())).status).toBe(409);
      expect(fixture.updated).toEqual([]);
    },
  );
});
