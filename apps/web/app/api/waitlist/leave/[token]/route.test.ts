// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "./route";

import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
} from "@/test/adminNetworkFixture";
import { createWaitlistLeaveToken } from "@/waitlist/emailsLeave";
import {
  joinWaitlist,
  readWaitlistEntry,
  waitlistEntryId,
} from "@/waitlist/store";

const SITE = "https://bp.test";
const EMAIL = "maker@example.org";
const quiet = { onJoined: async () => {}, onAdmitted: async () => {} };

let fixture: ReturnType<typeof installAdminNetworkFixture>;
let address = 0;

function press(
  token: string,
  { origin = SITE, ip = `203.0.113.${++address}` } = {},
) {
  return POST(
    new Request(`${SITE}/api/waitlist/leave/${token}`, {
      method: "POST",
      headers: { Origin: origin, "x-fah-client-ip": ip },
    }),
    { params: Promise.resolve({ token }) },
  );
}
async function status() {
  return (await readWaitlistEntry(EMAIL, { db: fixture.db }))?.removedAt
    ? "removed"
    : "waiting";
}

beforeEach(async () => {
  fixture = installAdminNetworkFixture("owner", "owner@example.org");
  vi.stubEnv("UNSUBSCRIBE_SECRET", "test-secret");
  vi.stubEnv("K_SERVICE", "web");
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
  await joinWaitlist(
    { uid: "maker", email: EMAIL, source: "film", createdAt: null },
    { db: fixture.db, notices: quiet },
  );
});
afterEach(() => {
  restoreAdminNetworkFixture();
  vi.unstubAllEnvs();
});

describe("POST /api/waitlist/leave/:token", () => {
  it("takes the person off the line and sends them back to the leave page on this site", async () => {
    const token = createWaitlistLeaveToken(waitlistEntryId(EMAIL));
    const response = await press(token);
    expect(response.status).toBe(303);
    expect(response.headers.get("Location")).toBe(
      `${SITE}/beta/leave/${token}`,
    );
    expect(await status()).toBe("removed");
  });

  it("sends production back to the configured site", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://buffaloprojects.test");
    const token = createWaitlistLeaveToken("b".repeat(64));
    const response = await press(token, {
      origin: "https://buffaloprojects.test",
    });
    expect(response.headers.get("Location")).toBe(
      `https://buffaloprojects.test/beta/leave/${token}`,
    );
  });

  it("refuses a press from another site and leaves the entry alone", async () => {
    const token = createWaitlistLeaveToken(waitlistEntryId(EMAIL));
    const response = await press(token, { origin: "https://evil.test" });
    expect(response.status).toBe(403);
    expect(await status()).toBe("waiting");
  });

  it("stops one address that keeps pressing", async () => {
    const token = createWaitlistLeaveToken("c".repeat(64));
    const ip = "198.51.100.9";
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 21; attempt += 1) {
      statuses.push((await press(token, { ip })).status);
    }
    expect(statuses.slice(0, 20).every((code) => code === 303)).toBe(true);
    expect(statuses[20]).toBe(429);
    const mine = createWaitlistLeaveToken(waitlistEntryId(EMAIL));
    expect((await press(mine, { ip })).status).toBe(429);
    expect(await status()).toBe("waiting");
  });
});
