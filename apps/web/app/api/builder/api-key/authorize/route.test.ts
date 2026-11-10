import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
} from "@/test/adminNetworkFixture";

import { POST } from "./route";

const url = "https://buffaloprojects.com/api/builder/api-key/authorize";
const valid = {
  codeChallenge: "a".repeat(43),
  redirectUri: "http://127.0.0.1:49152/callback",
  state: "b".repeat(16),
};
let fixture: ReturnType<typeof installAdminNetworkFixture>;

beforeEach(() => {
  fixture = installAdminNetworkFixture("builder-1", "builder@example.org");
});
afterEach(restoreAdminNetworkFixture);

function request(body: string, authorized = true) {
  return new Request(url, {
    method: "POST",
    headers: authorized ? { Authorization: "Bearer token" } : {},
    body,
  });
}

describe("POST /api/builder/api-key/authorize", () => {
  it("rejects anonymous and invalid PKCE callback requests", async () => {
    const anonymous = await POST(request(JSON.stringify(valid), false));
    expect(anonymous.status).toBe(401);
    expect(anonymous.headers.get("Cache-Control")).toBe("private, no-store");

    for (const body of [
      "{",
      JSON.stringify({
        ...valid,
        redirectUri: "https://attacker.example/callback",
      }),
      JSON.stringify({ ...valid, codeChallenge: "short" }),
    ]) {
      const response = await POST(request(body));
      expect(response.status).toBe(400);
      await expect(response.json()).resolves.toEqual({
        error: "Invalid CLI authorization request",
      });
    }
    expect(fixture.updated).toHaveLength(0);
  });

  it("stores only a hashed short-lived authorization code", async () => {
    const response = await POST(request(JSON.stringify(valid)));
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    const body = await response.json();
    expect(body.authorizationCode).toMatch(/^bpc_[A-Za-z0-9_-]{43}$/);
    expect(Date.parse(body.expiresAt)).toBeGreaterThan(Date.now());
    const stored = fixture.values.get("builders/builder-1");
    expect(stored?.["cliAuthorizationCodeHash"]).toBe(
      createHash("sha256").update(body.authorizationCode).digest("hex"),
    );
    expect(stored?.["cliAuthorizationCodeChallenge"]).toBe(valid.codeChallenge);
    expect(stored?.["cliAuthorizationRedirectUri"]).toBe(valid.redirectUri);
    expect(stored?.["cliAuthorizationState"]).toBe(valid.state);
    expect(JSON.stringify(stored)).not.toContain(body.authorizationCode);
  });
});
