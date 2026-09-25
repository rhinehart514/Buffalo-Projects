import { afterEach, beforeEach, expect, it, vi } from "vitest";

const writePreferences = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock("@/services/firebaseAdmin", () => ({ adminDb: {}, adminAuth: {} }));
vi.mock("@/alerts/store", () => ({
  firestoreAlertsStore: () => ({ writePreferences }),
}));

const { GET, POST } = await import("../route");
const { createUnsubscribeToken } = await import("@/alerts/unsubscribeToken");

const call = (handler: typeof GET, token: string) =>
  handler(new Request("http://localhost"), {
    params: Promise.resolve({ token }),
  });

beforeEach(() => {
  vi.stubEnv("UNSUBSCRIBE_SECRET", "test-secret");
  writePreferences.mockClear();
});
afterEach(() => {
  vi.unstubAllEnvs();
});

it("asks before unsubscribing, because scanners open GET links", async () => {
  const token = createUnsubscribeToken("owner");
  const response = await call(GET, token);
  expect(response.status).toBe(200);
  expect(await response.text()).toContain(
    `action="/api/alerts/unsubscribe/${token}"`,
  );
  expect(writePreferences).not.toHaveBeenCalled();
});

it("turns every alert off on POST", async () => {
  const response = await call(POST, createUnsubscribeToken("owner"));
  expect(response.status).toBe(200);
  expect(writePreferences).toHaveBeenCalledWith("owner", {
    frequency: "off",
    savedEventAlerts: false,
  });
});

it("changes nothing for a forged token", async () => {
  expect((await call(GET, "owner.forged")).status).toBe(400);
  expect((await call(POST, "owner.forged")).status).toBe(400);
  expect(writePreferences).not.toHaveBeenCalled();
});
