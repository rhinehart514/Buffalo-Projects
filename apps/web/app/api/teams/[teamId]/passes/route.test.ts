import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "./route";

import type { ImportedProject } from "@/projectImport/github";
import type { SharingLevel } from "@/projectImport/model";
import type { PassInput } from "@/teams/passes";
import { acceptInvite, createInvite, createTeam } from "@/teams/store";
import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
  signInAs,
} from "@/test/adminNetworkFixture";

const shop: ImportedProject = {
  fullName: "ana/shop",
  name: "shop",
  owner: "ana",
  ownerIsOrg: false,
  private: false,
  description: null,
  topics: [],
  languages: [],
  liveUrl: null,
  liveUrlSource: null,
  liveStatus: null,
  lastDeploy: null,
  deployHistory: [],
  iconUrl: null,
  lastCommit: null,
  pushedAt: "2026-11-10T00:00:00Z",
  commits30d: 3,
  commitsCapped: false,
  agentCommits30d: 0,
  activeDays30d: 2,
  people: ["ana"],
  agents: [],
  stage: "building",
  findings: [],
};

let fixture: ReturnType<typeof installAdminNetworkFixture>;
let teamId = "";

function pass(body: Partial<PassInput>, signedIn = true, id = teamId) {
  return POST(
    new Request(`https://bp.test/api/teams/${id}/passes`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(signedIn ? { Authorization: "Bearer token" } : null),
      },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ teamId: id }) },
  );
}
/** Ana's Grid, with her shop let out as far as `sharing`. */
function grid(sharing: SharingLevel) {
  fixture.seed("builders/ana/projectImport/state", {
    login: "ana",
    importedAt: "2026-11-16T00:00:00Z",
    source: "public",
    projects: [shop],
    choices: { "ana/shop": { show: true, sharing } },
    linked: [],
  });
}
const toSam = {
  owner: "ana",
  repo: "ana/shop",
  to: "sam",
  note: " Checkout works. ",
};

beforeEach(async () => {
  fixture = installAdminNetworkFixture("ana", "ana@example.org");
  fixture.seed("builders/sam", { status: "active", email: "sam@example.org" });
  fixture.seed("builders/dev", { status: "active", email: "dev@example.org" });
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
  const now = new Date();
  const made = await createTeam("ana", "Studio", { db: fixture.db, now });
  const invite = await createInvite(made.id, "ana", "", {
    db: fixture.db,
    now,
  });
  await acceptInvite(invite.token, "sam", { db: fixture.db, now });
  teamId = made.id;
});
afterEach(() => {
  restoreAdminNetworkFixture();
  vi.unstubAllEnvs();
});

describe("POST /api/teams/:teamId/passes", () => {
  it("says who on the team has a shared project now, and passing it back ends it", async () => {
    grid("team");
    const response = await pass(toSam);
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({
      pass: {
        teamId,
        owner: "ana",
        repo: "ana/shop",
        from: "ana",
        to: "sam",
        note: "Checkout works.",
        at: expect.any(String),
      },
    });
    const stored = `teamPasses/${teamId}~ana~ana~shop`;
    expect(fixture.values.get(stored)?.["to"]).toBe("sam");

    signInAs("sam", "sam@example.org");
    const back = await pass({ owner: "ana", repo: "ana/shop", to: "ana" });
    expect(back.status).toBe(201);
    expect(await back.json()).toEqual({ pass: null });
    expect(fixture.values.has(stored)).toBe(false);
  });

  it("refuses a private project, one not on the board, and someone off the team", async () => {
    grid("private");
    for (const [body, error] of [
      [toSam, "Share it with the team first."],
      [{ ...toSam, repo: "ana/other" }, "That project isn't on this team."],
      [{ ...toSam, to: "dev" }, "Both people have to be on this team."],
    ] as const) {
      const response = await pass(body);
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error });
    }
    expect(
      [...fixture.values.keys()].some((key) => key.startsWith("teamPasses/")),
    ).toBe(false);
  });

  it("keeps strangers, the signed out and unknown teams out", async () => {
    grid("team");
    expect((await pass(toSam, false)).status).toBe(401);
    signInAs("dev", "dev@example.org");
    expect((await pass(toSam)).status).toBe(403);
    signInAs("ana", "ana@example.org");
    const missing = await pass(toSam, true, "no-such-team");
    expect(missing.status).toBe(400);
    expect(await missing.json()).toEqual({ error: "That team doesn't exist." });
    expect((await pass({ owner: "ana" })).status).toBe(400);
  });
});
