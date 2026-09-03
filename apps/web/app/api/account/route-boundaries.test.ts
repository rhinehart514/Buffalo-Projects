import { describe, expect, it } from "vitest";

import { GET, DELETE } from "./route";
import { GET as getMe, DELETE as deleteMe } from "./me/route";

async function expectUnauthorized(response: Promise<Response>): Promise<void> {
  const result = await response;
  expect(result.status).toBe(401);
  await expect(result.json()).resolves.toEqual({ error: "Unauthorized" });
}

describe("Account route aliases", () => {
  it("keep both account entry points behind the same auth boundary", async () => {
    const request = new Request("https://buffaloprojects.com/api/account");
    await expectUnauthorized(GET(request));
    await expectUnauthorized(DELETE(request));
    await expectUnauthorized(getMe(request));
    await expectUnauthorized(deleteMe(request));
  });
});
