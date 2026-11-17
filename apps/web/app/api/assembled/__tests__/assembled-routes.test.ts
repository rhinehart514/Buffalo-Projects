import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as link from "../[token]/route";
import * as picture from "../[token]/picture/route";

import type { AssembledProfile } from "@/assembledProfiles/model";
import { holdAssembled, wasRemoved } from "@/assembledProfiles/store";
import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
} from "@/test/adminNetworkFixture";

const SITE = "https://bp.test";

const profile: AssembledProfile = {
  person: {
    login: "Ana",
    name: "Ana Ruiz",
    bio: null,
    avatarUrl: null,
    location: null,
  },
  projects: [
    {
      fullName: "Ana/shop",
      name: "shop",
      owner: "Ana",
      ownerIsOrg: false,
      private: false,
      description: null,
      topics: [],
      languages: [],
      liveUrl: "https://shop.example.org",
      liveUrlSource: "homepage",
      liveStatus: 200,
      lastDeploy: null,
      deployHistory: [],
      iconUrl: null,
      pictureUrl: "https://shop.example.org/cover.png",
      lastCommit: null,
      pushedAt: "2026-11-10T00:00:00Z",
      commits30d: 1,
      commitsCapped: false,
      agentCommits30d: 0,
      activeDays30d: 1,
      commitsByDay: [],
      people: ["Ana"],
      agents: [],
      stage: "live",
      findings: [],
    },
  ],
  assembledAt: "2026-11-16T12:00:00Z",
  expiresAt: "2999-12-16T12:00:00Z",
  openedAt: null,
};

let fixture: ReturnType<typeof installAdminNetworkFixture>;
let address = 0;

/** Each request comes from its own address unless the test says otherwise. */
function call(path: string, method = "GET", ip = `203.0.113.${++address}`) {
  return new Request(`${SITE}${path}`, {
    method,
    headers: { "x-forwarded-for": ip },
  });
}
const params = (token: string) => ({ params: Promise.resolve({ token }) });

beforeEach(() => {
  fixture = installAdminNetworkFixture("owner", "owner@example.org");
  vi.stubEnv("VERCEL", "1");
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      throw new Error("Unexpected network");
    }),
  );
});
afterEach(() => {
  restoreAdminNetworkFixture();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("DELETE /api/assembled/:token", () => {
  it("removes the profile its link holds, and nothing is assembled for that person again", async () => {
    const token = await holdAssembled(profile, fixture.db);
    const response = await link.DELETE(
      call(`/api/assembled/${token}`, "DELETE"),
      params(token),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ removed: true });
    expect(fixture.values.has(`assembledProfiles/${token}`)).toBe(false);
    expect(await wasRemoved("ana", fixture.db)).toBe(true);
  });

  it("says the link is dead for a token that was never issued or already used", async () => {
    const token = await holdAssembled(profile, fixture.db);
    await link.DELETE(call(`/api/assembled/${token}`, "DELETE"), params(token));
    for (const dead of [token, "x".repeat(32), "not a token"]) {
      const response = await link.DELETE(
        call(`/api/assembled/${dead}`, "DELETE"),
        params(dead),
      );
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({
        error: "This link has expired or was never issued.",
      });
    }
  });

  it("stops one address that keeps pressing before it reaches the store", async () => {
    const token = await holdAssembled(profile, fixture.db);
    const ip = "198.51.100.7";
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 21; attempt += 1) {
      const dead = "y".repeat(32);
      statuses.push(
        (
          await link.DELETE(
            call(`/api/assembled/${dead}`, "DELETE", ip),
            params(dead),
          )
        ).status,
      );
    }
    expect(statuses.slice(0, 20).every((status) => status === 404)).toBe(true);
    expect(statuses[20]).toBe(429);
    const blocked = await link.DELETE(
      call(`/api/assembled/${token}`, "DELETE", ip),
      params(token),
    );
    expect(blocked.status).toBe(429);
    expect(fixture.values.has(`assembledProfiles/${token}`)).toBe(true);
  });
});

describe("GET /api/assembled/:token/picture", () => {
  it("serves the picture of a project the profile holds, from our own origin", async () => {
    const token = await holdAssembled(profile, fixture.db);
    const fetched: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: URL | string) => {
        fetched.push(String(input));
        return new Response(new Uint8Array([137, 80, 78, 71]), {
          status: 200,
          headers: { "Content-Type": "image/png" },
        });
      }),
    );
    const response = await picture.GET(
      call(`/api/assembled/${token}/picture?repo=Ana/shop`),
      params(token),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/png");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(
      new Uint8Array([137, 80, 78, 71]),
    );
    expect(fetched).toEqual(["https://shop.example.org/cover.png"]);
  });

  it("answers 404 without fetching for another repo, no repo, or a dead link", async () => {
    const token = await holdAssembled(profile, fixture.db);
    for (const [path, value] of [
      [`/api/assembled/${token}/picture?repo=Ana/other`, token],
      [`/api/assembled/${token}/picture`, token],
      [
        `/api/assembled/${"z".repeat(32)}/picture?repo=Ana/shop`,
        "z".repeat(32),
      ],
    ] as const) {
      const response = await picture.GET(call(path), params(value));
      expect(response.status).toBe(404);
    }
    expect(fetch).not.toHaveBeenCalled();
  });

  it("answers 404 when the picture's address answers with something that isn't an image", async () => {
    const token = await holdAssembled(profile, fixture.db);
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response("<html></html>", {
            status: 200,
            headers: { "Content-Type": "text/html" },
          }),
      ),
    );
    const response = await picture.GET(
      call(`/api/assembled/${token}/picture?repo=Ana/shop`),
      params(token),
    );
    expect(response.status).toBe(404);
  });
});
