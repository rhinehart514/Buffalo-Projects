import { afterEach, describe, expect, it, vi } from "vitest";

import { POST } from "./complete/route";
import { GET, maxDuration } from "./route";

import { LEASE_DOC, type LeaseState } from "@/ops/refreshRunner";
import { adminDb } from "@/services/firebaseAdmin";

interface LeaseRef {
  get: () => Promise<{ exists: boolean; data: () => LeaseState | undefined }>;
}

/** An in-memory lease document behind the real Firestore run stores. */
function fakeLeaseDoc() {
  let lease: LeaseState | undefined;
  const snapshot = () => ({ exists: lease !== undefined, data: () => lease });
  const doc = vi.fn((path: string) => {
    expect(path).toBe(LEASE_DOC);
    return { get: async () => snapshot() };
  });
  const runTransaction = vi.fn(
    async (
      work: (transaction: {
        get: () => Promise<ReturnType<typeof snapshot>>;
        set: (ref: LeaseRef, value: LeaseState) => void;
      }) => Promise<void>,
    ) =>
      work({
        get: async () => snapshot(),
        set: (_ref, value) => {
          lease = value;
        },
      }),
  );
  Object.defineProperty(adminDb, "doc", { configurable: true, value: doc });
  Object.defineProperty(adminDb, "runTransaction", {
    configurable: true,
    value: runTransaction,
  });
  return () => lease;
}

const cron = (authorization?: string) =>
  new Request("https://buffaloprojects.com/api/cron/refresh", {
    headers: authorization ? { Authorization: authorization } : {},
  });

afterEach(() => {
  vi.unstubAllEnvs();
  Reflect.deleteProperty(adminDb, "doc");
  Reflect.deleteProperty(adminDb, "runTransaction");
});

describe("refresh cron routes", () => {
  it("refuses the cron call without the exact secret, before touching run state", async () => {
    vi.stubEnv("CRON_SECRET", "cron-secret");
    const lease = fakeLeaseDoc();
    expect((await GET(cron())).status).toBe(401);
    expect((await GET(cron("Bearer not-the-secret"))).status).toBe(401);
    expect(lease()).toBeUndefined();
    // The route only launches the sandbox; the Hobby maximum bounds it.
    expect(maxDuration).toBe(300);
  });

  it("in the default Mac mode records the schedule owner and launches nothing", async () => {
    vi.stubEnv("CRON_SECRET", "cron-secret");
    vi.stubEnv("REFRESH_RUNNER", "");
    const lease = fakeLeaseDoc();
    const response = await GET(cron("Bearer cron-secret"));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      runner: "mac",
      launched: false,
    });
    expect(lease()).toEqual(
      expect.objectContaining({
        scheduledRunner: "mac",
        scheduledAt: expect.any(String),
      }),
    );
  });

  it("refuses a stop callback without a run id and token", async () => {
    for (const body of ["", "{}", '{"runId":"refresh-r1"}']) {
      const response = await POST(
        new Request("https://buffaloprojects.com/api/cron/refresh/complete", {
          method: "POST",
          body,
        }),
      );
      expect(response.status).toBe(401);
    }
  });
});
