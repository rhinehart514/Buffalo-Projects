import { describe, expect, it } from "vitest";

import { GET as listBuilders } from "./builders/route";
import { DELETE as deleteBuilder } from "./builders/[uid]/route";
import { POST as setBuilderSuspension } from "./builders/[uid]/suspend/route";
import { GET as listInterests } from "./cohort/interests/route";
import { GET as listLogs } from "./logs/route";
import { GET as verifyAdmin } from "./verify/route";
import { GET as listVouches } from "./vouches/route";
import { PATCH as updateVouch } from "./vouches/[id]/route";

const builderContext = { params: Promise.resolve({ uid: "builder-1" }) };
const vouchContext = { params: Promise.resolve({ id: "vouch-1" }) };

function request(method: string): Request {
  return new Request("https://buffaloprojects.com/api/admin", {
    method,
    headers: { "Content-Type": "application/json" },
    body: method === "GET" ? undefined : "{}",
  });
}

async function expectUnauthorized(
  result: Promise<Response>,
  status = 403,
  body: { ok?: boolean; error: string } = {
    ok: false,
    error: "Unauthorized",
  },
): Promise<void> {
  const response = await result;
  expect(response.status).toBe(status);
  await expect(response.json()).resolves.toEqual(body);
}

describe("Admin authentication boundary", () => {
  it("rejects every admin operation without an authenticated admin", async () => {
    await expectUnauthorized(listBuilders(request("GET")), 401, {
      error: "Unauthorized",
    });
    await expectUnauthorized(deleteBuilder(request("DELETE"), builderContext));
    await expectUnauthorized(
      setBuilderSuspension(request("POST"), builderContext),
    );
    await expectUnauthorized(listInterests(request("GET")));
    await expectUnauthorized(listLogs(request("GET")));
    const statusResponse = await verifyAdmin(request("GET"));
    expect(statusResponse.status).toBe(200);
    await expect(statusResponse.json()).resolves.toEqual({ isAdmin: false });
    await expectUnauthorized(listVouches(request("GET")));
    await expectUnauthorized(updateVouch(request("PATCH"), vouchContext));
  });
});
