import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { handleUnsubscribeGet, handleUnsubscribePost } from "../handler";

import {
  createEmailSubscriberToken,
  createUnsubscribeToken,
} from "@/alerts/unsubscribeToken";

const writePreferences = vi.fn(async () => undefined);
const unsubscribeEmail = vi.fn(async () => undefined);

const call = (token: string, method: "GET" | "POST") => {
  const request = new Request("http://localhost");
  const context = {
    params: Promise.resolve({ token }),
  };
  return method === "GET"
    ? handleUnsubscribeGet(request, context)
    : handleUnsubscribePost(request, context, {
        writePreferences,
        unsubscribeEmail,
      });
};

beforeEach(() => {
  vi.stubEnv("UNSUBSCRIBE_SECRET", "test-secret");
  writePreferences.mockClear();
  unsubscribeEmail.mockClear();
});
afterEach(() => {
  vi.unstubAllEnvs();
});

it("asks before unsubscribing, because scanners open GET links", async () => {
  const token = createUnsubscribeToken("owner");
  const response = await call(token, "GET");
  expect(response.status).toBe(200);
  expect(await response.text()).toContain(
    `action="/api/alerts/unsubscribe/${token}"`,
  );
  expect(writePreferences).not.toHaveBeenCalled();
});

it("turns every alert off on POST", async () => {
  const response = await call(createUnsubscribeToken("owner"), "POST");
  expect(response.status).toBe(200);
  expect(writePreferences).toHaveBeenCalledWith("owner", {
    frequency: "off",
    savedEventAlerts: false,
  });
});

it("changes nothing for a forged token", async () => {
  expect((await call("owner.forged", "GET")).status).toBe(400);
  expect((await call("owner.forged", "POST")).status).toBe(400);
  expect(writePreferences).not.toHaveBeenCalled();
});

it("one-click unsubscribes an email-only address and deletes it", async () => {
  const token = createEmailSubscriberToken("es_1");
  const ask = await call(token, "GET");
  expect(await ask.text()).toContain("deletes the address");
  expect(unsubscribeEmail).not.toHaveBeenCalled();

  const response = await call(token, "POST");
  expect(response.status).toBe(200);
  expect(await response.text()).toContain(
    "We deleted the address and its saved searches.",
  );
  expect(unsubscribeEmail).toHaveBeenCalledWith("es_1");
  expect(writePreferences).not.toHaveBeenCalled();
});
