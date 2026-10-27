import { afterEach, beforeEach, expect, it, vi } from "vitest";

import {
  handleBuildSeasonUnsubscribeGet,
  handleBuildSeasonUnsubscribePost,
} from "../handler";

import {
  buildSeasonEmailKey,
  createBuildSeasonUnsubscribeToken,
} from "@/buildSeason/links";

const removeAll = vi.fn(async () => undefined);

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
  const key = buildSeasonEmailKey("maya@example.com") ?? "";
  const response = await call(createBuildSeasonUnsubscribeToken(key), "GET");
  expect(response.status).toBe(200);
  expect(await response.text()).toContain("Stop Build Season emails?");
  expect(removeAll).not.toHaveBeenCalled();
});

it("removes every record for the address on POST", async () => {
  const key = buildSeasonEmailKey("maya@example.com") ?? "";
  const response = await call(createBuildSeasonUnsubscribeToken(key), "POST");
  expect(response.status).toBe(200);
  expect(removeAll).toHaveBeenCalledWith(key);
});

it("rejects a forged token without removing anything", async () => {
  const response = await call("bs_forged.sig", "POST");
  expect(response.status).toBe(400);
  expect(removeAll).not.toHaveBeenCalled();
});
