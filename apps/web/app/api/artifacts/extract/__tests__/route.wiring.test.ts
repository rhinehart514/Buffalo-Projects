import { describe, expect, it } from "vitest";

import { POST } from "../route";

describe("POST /api/artifacts/extract wiring", () => {
  it("turns away a caller without a Builder session", async () => {
    const response = await POST(
      new Request("https://buffaloprojects.com/api/artifacts/extract", {
        method: "POST",
        body: "{}",
      }),
    );

    expect(response.status).toBe(401);
  });
});
