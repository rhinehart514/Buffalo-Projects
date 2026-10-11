import { afterAll, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
});

afterAll(() => vi.unstubAllEnvs());

import {
  handleReadSkills,
  handleSkillCommand,
  type SkillsRouteDependencies,
} from "../handler";
import { GET, POST } from "../route";

import {
  ownSkillsViewSchema,
  type OwnSkillsView,
  type SkillCommand,
} from "@/projects/skills";
import { SkillCommandError } from "@/projects/skills/server";

const empty: OwnSkillsView = {
  suggested: [],
  shown: [],
  dismissed: [],
  unsupported: [],
  entriesRead: 0,
  projectsRead: 0,
};

function dependencies(overrides: Partial<SkillsRouteDependencies> = {}) {
  const commands: Array<{ uid: string; command: SkillCommand }> = [];
  const state = {
    commands,
    errors: 0,
    enforceRateLimit: async () => ({ allowed: true }),
    authenticate: async () => ({ uid: "builder-1" }),
    readOwnSkills: async () => empty,
    applySkillCommand: async (uid: string, command: SkillCommand) => {
      commands.push({ uid, command });
      return empty;
    },
    reportError: () => {
      state.errors += 1;
    },
    ...overrides,
  };
  return state;
}

const post = (body: {
  action: string;
  skill: string;
  entryId?: string;
  builderId?: string;
  audiences?: { kind: string; shareId?: string }[];
}) =>
  new Request("http://localhost/api/builder/skills", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

describe("/api/builder/skills", () => {
  it("protects both deployed methods before reading private work", async () => {
    const read = await GET(new Request("http://localhost/api/builder/skills"));
    const write = await POST(post({ action: "confirm", skill: "sql" }));
    expect(read.status).toBe(401);
    expect(write.status).toBe(401);
    expect(read.headers.get("Cache-Control")).toBe("no-store");
  });

  it("returns only the caller's own view, never cached", async () => {
    const response = await handleReadSkills(
      new Request("http://localhost/api/builder/skills"),
      dependencies(),
    );
    expect(ownSkillsViewSchema.parse(await response.json())).toEqual(empty);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("applies a valid command for the authenticated caller only", async () => {
    const deps = dependencies();
    const response = await handleSkillCommand(
      post({ action: "dismiss", skill: "Excel", entryId: "entry-1" }),
      deps,
    );
    expect(response.status).toBe(200);
    expect(deps.commands).toEqual([
      {
        uid: "builder-1",
        command: { action: "dismiss", skill: "excel", entryId: "entry-1" },
      },
    ]);
  });

  it.each([
    ["unknown action", { action: "share-everywhere", skill: "sql" }],
    [
      "tag outside the vocabulary",
      { action: "confirm", skill: "laser cutting" },
    ],
    [
      "application share set directly",
      {
        action: "set-audiences",
        skill: "sql",
        audiences: [{ kind: "application", shareId: "s1" }],
      },
    ],
    [
      "extra fields",
      { action: "confirm", skill: "sql", builderId: "someone-else" },
    ],
  ])("rejects %s without touching storage", async (_case, body) => {
    const deps = dependencies();
    const response = await handleSkillCommand(post(body), deps);
    expect(response.status).toBe(400);
    expect(deps.commands).toEqual([]);
  });

  it("says plainly when work can't show a credential", async () => {
    const deps = dependencies({
      applySkillCommand: async () => {
        throw new SkillCommandError("CDL is a credential.", 422);
      },
    });
    const response = await handleSkillCommand(
      post({ action: "confirm", skill: "cdl" }),
      deps,
    );
    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: "CDL is a credential." });
    expect(deps.errors).toBe(0);
  });

  it("fails closed with a server error", async () => {
    const deps = dependencies({
      readOwnSkills: async () => {
        throw new Error("down");
      },
    });
    const response = await handleReadSkills(
      new Request("http://localhost/api/builder/skills"),
      deps,
    );
    expect(response.status).toBe(500);
    expect(deps.errors).toBe(1);
  });

  it("stops at the rate limit before authenticating", async () => {
    const limited = new Response(null, { status: 429 });
    let authenticated = 0;
    const deps = dependencies({
      enforceRateLimit: async () => ({ allowed: false, response: limited }),
      authenticate: async () => {
        authenticated += 1;
        return { uid: "builder-1" };
      },
    });
    expect(
      await handleReadSkills(
        new Request("http://localhost/api/builder/skills"),
        deps,
      ),
    ).toBe(limited);
    expect(authenticated).toBe(0);
  });

  it("reports an unexpected command failure without leaking it", async () => {
    const deps = dependencies({
      applySkillCommand: async () => {
        throw new Error("storage detail");
      },
    });
    const response = await handleSkillCommand(
      post({ action: "confirm", skill: "sql" }),
      deps,
    );
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      error: "Could not update your skills",
    });
    expect(deps.errors).toBe(1);
  });
});
