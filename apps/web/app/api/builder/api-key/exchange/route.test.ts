import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "./route";
import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
} from "@/test/adminNetworkFixture";

let fixture: ReturnType<typeof installAdminNetworkFixture>;
const valid = {
  code: `bpc_${"a".repeat(43)}`,
  codeVerifier: "b".repeat(43),
  redirectUri: "http://127.0.0.1:49152/callback",
  state: "c".repeat(16),
};
const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
const authorization = () => ({
  status: "active",
  cliAuthorizationCodeHash: hash(valid.code),
  cliAuthorizationCodeChallenge: createHash("sha256")
    .update(valid.codeVerifier)
    .digest("base64url"),
  cliAuthorizationRedirectUri: valid.redirectUri,
  cliAuthorizationState: valid.state,
  cliAuthorizationExpiresAt: new Date(Date.now() + 60_000).toISOString(),
});
let requestId = 0;
function request(body = JSON.stringify(valid)) {
  return new Request("https://bp.test/api/builder/api-key/exchange", {
    method: "POST",
    headers: {
      "x-forwarded-for": `192.0.${Math.floor(++requestId / 200)}.${(requestId % 200) + 1}`,
    },
    body,
  });
}
beforeEach(() => {
  fixture = installAdminNetworkFixture("owner", "owner@example.org");
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
});
afterEach(() => {
  restoreAdminNetworkFixture();
  vi.unstubAllEnvs();
});

describe("one-time PKCE exchange", () => {
  it("rejects malformed requests and unsafe callbacks before persisting credentials", async () => {
    for (const input of [
      "{",
      "{}",
      JSON.stringify({
        ...valid,
        redirectUri: "https://attacker.test/callback",
      }),
      JSON.stringify({ ...valid, codeVerifier: "short" }),
    ]) {
      const response = await POST(request(input));
      expect(response.status).toBe(400);
      expect(response.headers.get("Cache-Control")).toBe("private, no-store");
      expect(await response.json()).toEqual({
        error: "Invalid CLI exchange request",
      });
    }
    expect(fixture.updated).toHaveLength(0);
  });

  it("issues a hashed bearer and atomically consumes the browser authorization", async () => {
    fixture.seed("builders/owner", authorization());
    const response = await POST(request());
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    const payload = await response.json();
    expect(payload.apiKey).toMatch(/^bp_[a-f0-9]{32}$/);
    const saved = fixture.values.get("builders/owner");
    expect(saved).toEqual({
      status: "active",
      apiKeyHash: hash(payload.apiKey),
      apiKeyExpiresAt: payload.expiresAt,
    });
    expect(Date.parse(payload.expiresAt)).toBeGreaterThan(Date.now());
    expect((await POST(request())).status).toBe(400);
    expect(fixture.values.get("builders/owner")).toEqual(saved);
  });

  it.each([
    { status: "disabled" },
    { cliAuthorizationCodeChallenge: "wrong" },
    { cliAuthorizationState: "wrong" },
    { cliAuthorizationRedirectUri: "http://127.0.0.1:49153/callback" },
    { cliAuthorizationExpiresAt: "2000-01-01" },
    { cliAuthorizationExpiresAt: 42 },
  ])(
    "refuses revoked, expired or mismatched authorizations %j",
    async (change) => {
      const original = { ...authorization(), ...change };
      fixture.seed("builders/owner", original);
      const response = await POST(request());
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({
        error: "Invalid or expired CLI authorization.",
      });
      expect(fixture.values.get("builders/owner")).toEqual(original);
    },
  );

  it("rejects nonexistent and ambiguous codes", async () => {
    expect((await POST(request())).status).toBe(400);
    fixture.seed("builders/owner", authorization());
    fixture.seed("builders/duplicate", authorization());
    const response = await POST(request());
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "Invalid or expired CLI authorization",
    });
    expect(fixture.updated).toHaveLength(0);
  });
});
