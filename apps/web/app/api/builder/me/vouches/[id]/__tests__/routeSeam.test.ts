import { describe, expect, it } from "vitest";

import { PATCH } from "../route";

describe("the vouch visibility route, with its real handler", () => {
  it("asks for a sign-in before it changes what a vouch shows", async () => {
    const response = await PATCH(
      new Request("https://buffaloprojects.com/api/builder/me/vouches/v7", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ visible: false }),
      }),
      { params: Promise.resolve({ id: "v7" }) },
    );
    expect(response.status).toBe(401);
  });
});
