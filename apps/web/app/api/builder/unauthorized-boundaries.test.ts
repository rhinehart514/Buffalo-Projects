import { describe, expect, it } from "vitest";

import { GET as getBuilder, DELETE as deleteBuilder } from "./me/route";
import { POST as updatePrivacy } from "./me/privacy/route";
import {
  GET as getScanIgnore,
  PUT as putScanIgnore,
} from "./me/scan-ignore/route";

function request(method: string): Request {
  return new Request("https://buffaloprojects.com/api/builder", {
    method,
    headers: { "Content-Type": "application/json" },
    body: method === "GET" ? undefined : "{}",
  });
}

async function expectUnauthorized(result: Promise<Response>): Promise<void> {
  const response = await result;
  expect(response.status).toBe(401);
  await expect(response.json()).resolves.toEqual({ error: "Unauthorized" });
}

describe("Builder authentication boundary", () => {
  it("rejects every private Builder operation without a session or API key", async () => {
    await expectUnauthorized(getBuilder(request("GET")));
    await expectUnauthorized(deleteBuilder(request("DELETE")));
    await expectUnauthorized(updatePrivacy(request("POST")));
    await expectUnauthorized(getScanIgnore(request("GET")));
    await expectUnauthorized(putScanIgnore(request("PUT")));
  });
});
