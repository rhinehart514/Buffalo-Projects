import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
});

import { handleCohortRoom, type CohortRoomDependencies } from "../handler";
import { GET } from "../route";

import { cohortRoomSchema } from "@/incubator/cohortRoom";
import { adminDb } from "@/services/firebaseAdmin";
import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
} from "@/test/adminNetworkFixture";

function dependencies(
  overrides: Partial<CohortRoomDependencies> = {},
): CohortRoomDependencies & { asked: string[] } {
  const asked: string[] = [];
  return {
    asked,
    enforceRateLimit: async () => ({ allowed: true }),
    authenticate: async () => ({
      uid: "u1",
      email: "a@b.co",
      emailVerified: true,
    }),
    isMember: async (email) => {
      asked.push(email);
      return true;
    },
    countMembers: async () => 4,
    ...overrides,
  };
}

const request = () => new Request("http://localhost/api/cohort-interest/me");

afterEach(restoreAdminNetworkFixture);
afterAll(() => vi.unstubAllEnvs());

describe("GET /api/cohort-interest/me", () => {
  it("routes the live network boundary and keeps anonymous membership private", async () => {
    const response = await GET(request());
    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("returns a member count through the live route for a verified caller", async () => {
    const fixture = installAdminNetworkFixture(
      "person-1",
      "person@example.com",
    );
    Object.defineProperty(adminDb, "collection", {
      configurable: true,
      value: (name: string) => {
        const collection = fixture.db.collection(name);
        return name === "cohortInterest"
          ? {
              ...collection,
              where: () => ({
                count: () => ({
                  get: async () => ({ data: () => ({ count: 0 }) }),
                }),
              }),
            }
          : collection;
      },
    });

    const response = await GET(
      new Request(request().url, {
        headers: { Authorization: "Bearer valid-token" },
      }),
    );
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      joined: false,
      members: 0,
    });
  });

  it("rejects a request without a signed-in user", async () => {
    const deps = dependencies({ authenticate: async () => null });
    const response = await handleCohortRoom(request(), deps);
    expect(response.status).toBe(401);
    expect(deps.asked).toEqual([]);
  });

  it("answers for the token's email with a count, and is never cached", async () => {
    const deps = dependencies();
    const response = await handleCohortRoom(request(), deps);
    expect(deps.asked).toEqual(["a@b.co"]);
    expect(cohortRoomSchema.parse(await response.json())).toEqual({
      joined: true,
      members: 4,
    });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("does not answer membership for an unverified email", async () => {
    const deps = dependencies({
      authenticate: async () => ({
        uid: "u1",
        email: "a@b.co",
        emailVerified: false,
      }),
    });
    const response = await handleCohortRoom(request(), deps);
    expect(cohortRoomSchema.parse(await response.json())).toEqual({
      joined: false,
      members: 4,
    });
    expect(deps.asked).toEqual([]);
  });

  it("treats an account without an email as not joined", async () => {
    const deps = dependencies({
      authenticate: async () => ({
        uid: "u1",
        email: null,
        emailVerified: false,
      }),
    });
    const response = await handleCohortRoom(request(), deps);
    expect(cohortRoomSchema.parse(await response.json())).toEqual({
      joined: false,
      members: 4,
    });
    expect(deps.asked).toEqual([]);
  });
});
