import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import * as teamRoute from "../../teams/[teamId]/agent-skills/route";
import * as teams from "../../teams/route";

import { GET, PUT } from "../route";

import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
  signInAs,
} from "@/test/adminNetworkFixture";

const SITE = "https://bp.test";

interface SkillEntry {
  name: string;
  description: string;
  hash?: string;
  posts?: string[];
}
interface RequestBody {
  name?: string;
  source?: string;
  skills?: SkillEntry[];
}

const listedSchema = z.object({
  sources: z.array(
    z.object({
      source: z.string(),
      skills: z.array(z.object({ name: z.string() })),
    }),
  ),
});
const madeSchema = z.object({ team: z.object({ id: z.string() }) });
const mineSchema = z.object({
  skills: z.array(
    z.object({
      name: z.string(),
      people: z.array(z.object({ uid: z.string() })),
    }),
  ),
});

function call(
  path: string,
  method = "GET",
  body?: RequestBody,
  signedIn = true,
) {
  return new Request(`${SITE}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(signedIn ? { Authorization: "Bearer token" } : null),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const entry = (name: string, extra: { posts?: string[] } = {}) => ({
  name,
  description: `Does ${name}.`,
  hash: "0123456789ab",
  posts: [],
  ...extra,
});

beforeEach(() => {
  const fixture = installAdminNetworkFixture("jacob", "jacob@example.org");
  for (const [uid, name] of [
    ["jacob", "Jacob"],
    ["tasha", "Tasha"],
    ["dev", "Dev"],
  ]) {
    fixture.seed(`builders/${uid}`, {
      uid,
      name,
      handle: uid,
      email: `${uid}@example.org`,
      status: "active",
      privacy: "private",
      createdAt: "2026-11-01T00:00:00.000Z",
      lastActiveAt: "2026-11-01T00:00:00.000Z",
    });
  }
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", SITE);
});
afterEach(() => {
  restoreAdminNetworkFixture();
  vi.unstubAllEnvs();
});

describe("agent skill routes", () => {
  it("refuse anyone who isn't signed in", async () => {
    expect(
      (await GET(call("/api/agent-skills", "GET", undefined, false))).status,
    ).toBe(401);
    expect(
      (
        await PUT(
          call(
            "/api/agent-skills",
            "PUT",
            { source: "personal", skills: [] },
            false,
          ),
        )
      ).status,
    ).toBe(401);
  });

  it("put and list a builder's skills, replacing a source whole", async () => {
    const put = await PUT(
      call("/api/agent-skills", "PUT", {
        source: "personal",
        skills: [entry("seo", { posts: ["search"] }), entry("taste")],
      }),
    );
    expect(put.status).toBe(200);
    await PUT(
      call("/api/agent-skills", "PUT", {
        source: "personal",
        skills: [entry("seo")],
      }),
    );
    const listed = listedSchema.parse(
      await (await GET(call("/api/agent-skills"))).json(),
    );
    expect(listed.sources).toHaveLength(1);
    expect(listed.sources[0]?.skills.map((s) => s.name)).toEqual(["seo"]);
  });

  it("refuse a bad source or a skill with no hash", async () => {
    expect(
      (
        await PUT(
          call("/api/agent-skills", "PUT", { source: "elsewhere", skills: [] }),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await PUT(
          call("/api/agent-skills", "PUT", {
            source: "personal",
            skills: [{ name: "x", description: "" }],
          }),
        )
      ).status,
    ).toBe(400);
  });

  it("give a team the union, to its members only", async () => {
    const made = madeSchema.parse(
      await (
        await teams.POST(call("/api/teams", "POST", { name: "T" }))
      ).json(),
    );
    const id = made.team.id;
    await PUT(
      call("/api/agent-skills", "PUT", {
        source: "personal",
        skills: [entry("seo")],
      }),
    );
    const ctx = { params: Promise.resolve({ teamId: id }) };
    const mine = mineSchema.parse(
      await (
        await teamRoute.GET(call(`/api/teams/${id}/agent-skills`), ctx)
      ).json(),
    );
    expect(mine.skills).toMatchObject([
      { name: "seo", people: [{ uid: "jacob" }] },
    ]);
    signInAs("dev", "dev@example.org");
    expect(
      (await teamRoute.GET(call(`/api/teams/${id}/agent-skills`), ctx)).status,
    ).toBe(403);
  });
});
