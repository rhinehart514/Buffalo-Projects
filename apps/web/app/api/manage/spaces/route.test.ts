import { afterEach, describe, expect, it } from "vitest";

import { spaceGrantFixture, spaceRecordFixture } from "@/spaces/testFixtures";
import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
} from "@/test/adminNetworkFixture";

import { GET } from "./route";

const endpoint = "https://buffaloprojects.com/api/manage/spaces";
const authorized = { Authorization: "Bearer valid-token" };

afterEach(restoreAdminNetworkFixture);

describe("GET /api/manage/spaces", () => {
  it("requires authentication", async () => {
    const response = await GET(new Request(endpoint));
    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("returns only Spaces with a live personal grant", async () => {
    const fixture = installAdminNetworkFixture(
      "person-1",
      "person@example.com",
    );
    const permitted = spaceRecordFixture();
    const hidden = spaceRecordFixture({ id: "space:hidden", slug: "hidden" });
    fixture.seed(`spacesV2/${permitted.id}`, permitted);
    fixture.seed(`spacesV2/${hidden.id}`, hidden);
    fixture.seed(
      `spacesV2/${permitted.id}/grants/grant:manager`,
      spaceGrantFixture({
        subjectId: "person-1",
        issuedBy: { kind: "person", id: "person-1", label: "Owner" },
      }),
    );

    const response = await GET(new Request(endpoint, { headers: authorized }));
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.spaces).toHaveLength(1);
    expect(body.spaces[0].space.id).toBe(permitted.id);
    expect(body.spaces[0].role).toBe("manager");
  });
});
