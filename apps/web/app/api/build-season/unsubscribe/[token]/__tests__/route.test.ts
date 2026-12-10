import crypto from "node:crypto";

import { afterEach, beforeEach, expect, it, vi } from "vitest";

import {
  handleBuildSeasonUnsubscribeGet,
  handleBuildSeasonUnsubscribePost,
  verifyBuildSeasonUnsubscribeToken,
} from "../handler";

const removeAll = vi.fn(async () => undefined);
const KEY = `bs_${"a1".repeat(20)}`;

/** The token format sent emails carry; nothing in the app mints them now. */
function sentToken(emailKey: string, secret = "test-secret"): string {
  const sig = crypto
    .createHmac("sha256", secret)
    .update(`build-season-unsubscribe:${emailKey}`)
    .digest("base64url");
  return `${emailKey}.${sig}`;
}

const call = (token: string, method: "GET" | "POST") => {
  const request = new Request("http://localhost");
  const context = { params: Promise.resolve({ token }) };
  return method === "GET"
    ? handleBuildSeasonUnsubscribeGet(request, context)
    : handleBuildSeasonUnsubscribePost(request, context, { removeAll });
};

beforeEach(() => {
  vi.stubEnv("UNSUBSCRIBE_SECRET", "test-secret");
  removeAll.mockClear();
});
afterEach(() => vi.unstubAllEnvs());

it("only asks on GET, so link scanners can't unsubscribe anyone", async () => {
  const response = await call(sentToken(KEY), "GET");
  expect(response.status).toBe(200);
  expect(await response.text()).toContain("Stop these emails?");
  expect(removeAll).not.toHaveBeenCalled();
});

it("removes every record for the address on POST", async () => {
  const response = await call(sentToken(KEY), "POST");
  expect(response.status).toBe(200);
  expect(removeAll).toHaveBeenCalledWith(KEY);
});

it("rejects a forged token without removing anything", async () => {
  const response = await call("bs_forged.sig", "POST");
  expect(response.status).toBe(400);
  expect(removeAll).not.toHaveBeenCalled();
});

it("stops verifying when the secret rotates or is missing", () => {
  const token = sentToken(KEY);
  expect(verifyBuildSeasonUnsubscribeToken(token)).toBe(KEY);
  expect(verifyBuildSeasonUnsubscribeToken(`${KEY}.forged`)).toBeNull();
  vi.stubEnv("UNSUBSCRIBE_SECRET", "rotated");
  expect(verifyBuildSeasonUnsubscribeToken(token)).toBeNull();
  vi.stubEnv("UNSUBSCRIBE_SECRET", "");
  expect(verifyBuildSeasonUnsubscribeToken(token)).toBeNull();
});
