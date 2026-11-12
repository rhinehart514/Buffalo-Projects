import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as invites from "../[teamId]/invites/route";
import * as removal from "../[teamId]/members/[uid]/route";
import * as projects from "../[teamId]/projects/route";
import * as one from "../[teamId]/route";
import * as join from "../join/[token]/route";
import * as all from "../route";

import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
  signInAs,
} from "@/test/adminNetworkFixture";

const SITE = "https://bp.test";

interface Body {
  name?: string;
  label?: string;
}

function call(path: string, method = "GET", body?: Body, signedIn = true) {
  return new Request(`${SITE}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(signedIn ? { Authorization: "Bearer token" } : null),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function json<T>(response: Promise<Response>, status = 200): Promise<T> {
  const res = await response;
  expect(res.status).toBe(status);
  // SAFETY: each caller names the shape its own route returns.
  return (await res.json()) as T;
}

const team = (teamId: string) => ({ params: Promise.resolve({ teamId }) });
const person = (teamId: string, uid: string) => ({
  params: Promise.resolve({ teamId, uid }),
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

describe("team routes", () => {
  it("refuse anyone who isn't signed in", async () => {
    expect(
      (await all.GET(call("/api/teams", "GET", undefined, false))).status,
    ).toBe(401);
  });

  it("start a team, invite by a copied link, join, see each other, and keep strangers out", async () => {
    const { team: made } = await json<{ team: { id: string } }>(
      all.POST(call("/api/teams", "POST", { name: "Jacob's team" })),
      201,
    );
    const { url } = await json<{ url: string }>(
      invites.POST(
        call(`/api/teams/${made.id}/invites`, "POST", { label: "Tasha" }),
        team(made.id),
      ),
      201,
    );
    expect(url).toMatch(`${SITE}/app/team/join/`);
    const token = url.split("/").at(-1) ?? "";

    signInAs("tasha", "tasha@example.org");
    await json(
      join.POST(call(`/api/teams/join/${token}`, "POST"), {
        params: Promise.resolve({ token }),
      }),
    );
    const view = await json<{
      members: { name: string; role: string }[];
      you: string;
    }>(one.GET(call(`/api/teams/${made.id}`), team(made.id)));
    expect(view.you).toBe("member");
    expect(view.members.map((m) => `${m.name}:${m.role}`).sort()).toEqual([
      "Jacob:owner",
      "Tasha:member",
    ]);
    expect(
      (
        await one.PATCH(
          call(`/api/teams/${made.id}`, "PATCH", { name: "Mine now" }),
          team(made.id),
        )
      ).status,
    ).toBe(403);
    const shared = await json<{ members: unknown[] }>(
      projects.GET(call(`/api/teams/${made.id}/projects`), team(made.id)),
    );
    expect(shared.members).toHaveLength(2);

    signInAs("dev", "dev@example.org");
    expect(
      (await one.GET(call(`/api/teams/${made.id}`), team(made.id))).status,
    ).toBe(403);
    expect(
      (
        await projects.GET(
          call(`/api/teams/${made.id}/projects`),
          team(made.id),
        )
      ).status,
    ).toBe(403);

    signInAs("tasha", "tasha@example.org");
    await json(
      removal.DELETE(
        call(`/api/teams/${made.id}/members/tasha`, "DELETE"),
        person(made.id, "tasha"),
      ),
    );
    expect(
      (await one.GET(call(`/api/teams/${made.id}`), team(made.id))).status,
    ).toBe(403);
  });
});
