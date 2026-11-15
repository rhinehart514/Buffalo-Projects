// @vitest-environment node
import { describe, expect, it } from "vitest";

import { PUT } from "./adjustments/route";
import { POST } from "./offerings/route";
import { GET } from "./route";

const params = { params: Promise.resolve({ teamId: "team" }) };
const url = "https://bp.test/api/teams/team/organization";

describe("/api/teams/[teamId]/organization", () => {
  it("asks a signed-out visitor to sign in before reading or changing anything", async () => {
    expect((await GET(new Request(url), params)).status).toBe(401);
    expect(
      (await POST(new Request(`${url}/offerings`, { method: "POST" }), params))
        .status,
    ).toBe(401);
    expect(
      (await PUT(new Request(`${url}/adjustments`, { method: "PUT" }), params))
        .status,
    ).toBe(401);
  });
});
