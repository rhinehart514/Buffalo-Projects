// @vitest-environment node
import { describe, expect, it } from "vitest";

import { GET } from "./route";

describe("GET /api/interest/matches", () => {
  it("asks a signed-out visitor to sign in", async () => {
    expect(
      (await GET(new Request("https://bp.test/api/interest/matches"))).status,
    ).toBe(401);
  });
});
