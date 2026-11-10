import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
} from "@/test/adminNetworkFixture";

import { DELETE, GET, POST, PUT } from "./route";

const url = "https://buffaloprojects.com/api/builder/encrypted-projects";
const vaultId = "11111111-1111-4111-8111-111111111111";
const recordId = "22222222-2222-4222-8222-222222222222";
const envelope = {
  version: 1,
  algorithm: "AES-256-GCM",
  nonce: "AAAAAAAAAAAAAAAA",
  ciphertext: "AAAAAAAAAAAAAAAAAAAAAAAA",
};
const vault = { id: vaultId, version: 1, keyCheck: envelope };
const record = { id: recordId, vaultId, revision: 1, content: envelope };

beforeEach(() => {
  installAdminNetworkFixture("builder-1", "builder@example.org");
});
afterEach(restoreAdminNetworkFixture);

function request(
  method: string,
  body?:
    | typeof vault
    | typeof record
    | { id: string; vaultId: string; revision: number },
  authorized = true,
) {
  return new Request(url, {
    method,
    headers: authorized ? { Authorization: "Bearer token" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
}

describe("direct /api/builder/encrypted-projects routes", () => {
  it("requires a builder token for every method", async () => {
    for (const handler of [GET, POST, PUT, DELETE]) {
      const response = await handler(request("GET", undefined, false));
      expect(response.status).toBe(401);
    }
  });

  it("dispatches encrypted vault and record operations through the owner store", async () => {
    const empty = await GET(request("GET"));
    expect(empty.status).toBe(200);
    await expect(empty.json()).resolves.toEqual({ vault: null, records: [] });

    const initialized = await POST(request("POST", vault));
    expect(initialized.status).toBe(201);
    expect(initialized.headers.get("Cache-Control")).toBe("private, no-store");
    const saved = await PUT(request("PUT", record));
    expect(saved.status).toBe(200);
    const stored = await GET(request("GET"));
    await expect(stored.json()).resolves.toMatchObject({
      vault,
      records: [record],
    });
    const deleted = await DELETE(
      request("DELETE", { id: recordId, vaultId, revision: 1 }),
    );
    expect(deleted.status).toBe(200);
    await expect((await GET(request("GET"))).json()).resolves.toMatchObject({
      records: [],
    });
  });
});
