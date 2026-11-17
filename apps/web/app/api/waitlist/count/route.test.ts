// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GET } from "./route";

import { adminDb } from "@/services/firebaseAdmin";
import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
} from "@/test/adminNetworkFixture";
import { joinWaitlist, leaveWaitlist } from "@/waitlist/store";

const quiet = { onJoined: async () => {}, onAdmitted: async () => {} };
let fixture: ReturnType<typeof installAdminNetworkFixture>;

async function join(count: number) {
  for (let index = 0; index < count; index += 1) {
    await joinWaitlist(
      {
        uid: `maker-${index}`,
        email: `maker-${index}@example.org`,
        source: "film",
        createdAt: null,
      },
      { db: fixture.db, notices: quiet },
    );
  }
}
const read = () => GET(new Request("https://bp.test/api/waitlist/count"));

beforeEach(() => {
  fixture = installAdminNetworkFixture("owner", "owner@example.org");
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
});
afterEach(() => {
  restoreAdminNetworkFixture();
  vi.unstubAllEnvs();
});

describe("GET /api/waitlist/count", () => {
  it("keeps a small line to itself, then gives the real number, cached publicly", async () => {
    await join(24);
    const small = await read();
    expect(small.status).toBe(200);
    expect(await small.json()).toEqual({ count: null });

    await join(26);
    const response = await read();
    expect(response.headers.get("Cache-Control")).toBe(
      "public, s-maxage=300, stale-while-revalidate=600",
    );
    expect(await response.json()).toEqual({ count: 26 });
  });

  it("counts only the people still waiting", async () => {
    await join(25);
    expect(await (await read()).json()).toEqual({ count: 25 });
    await leaveWaitlist(
      { uid: "maker-0", email: "maker-0@example.org" },
      { db: fixture.db, notices: quiet },
    );
    expect(await (await read()).json()).toEqual({ count: null });
  });

  it("answers null, uncached, when the line can't be read", async () => {
    Object.defineProperty(adminDb, "collection", {
      configurable: true,
      value: () => {
        throw new Error("Firestore down");
      },
    });
    const response = await read();
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({ count: null });
  });
});
