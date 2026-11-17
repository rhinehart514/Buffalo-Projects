import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as handoff from "../handoffs/[id]/route";
import * as named from "../named/route";
import * as publicImport from "../public/route";
import * as standing from "../standing/route";

import type { ImportedProject } from "@/projectImport/github";
import { readImportState } from "@/projectImport/store";
import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
} from "@/test/adminNetworkFixture";
import { joinWaitlist, readWaitlistEntry } from "@/waitlist/store";

const SITE = "https://bp.test";
const statePath = "builders/owner/projectImport/state";
const quiet = { onJoined: async () => {}, onAdmitted: async () => {} };

let fixture: ReturnType<typeof installAdminNetworkFixture>;

function call<Body>(
  path: string,
  method: string,
  body?: Body,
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
async function json(response: Promise<Response>, status: number) {
  const res = await response;
  expect(res.status).toBe(status);
  return res.json();
}
/** The owner is waiting in line, so adding a first project is noted there. */
async function waiting() {
  await joinWaitlist(
    {
      uid: "owner",
      email: "owner@example.org",
      source: "film",
      createdAt: null,
    },
    { db: fixture.db, notices: quiet },
  );
}
async function projectNoted() {
  return Boolean(
    (await readWaitlistEntry("owner@example.org", { db: fixture.db }))
      ?.projectAt,
  );
}

/** GitHub answering each path with what the test gave it, 404 otherwise. */
function github(routes: ReadonlyMap<string, object>) {
  const asked: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: URL | string) => {
      const url = String(input);
      asked.push(url);
      if (!url.startsWith("https://api.github.com")) {
        return new Response("<html></html>", { status: 200 });
      }
      if (/[?&]page=[2-9]/u.test(url)) {
        return new Response("[]", { status: 200 });
      }
      const body = routes.get(
        url.replace("https://api.github.com", "").split("?")[0] ?? "",
      );
      return body
        ? new Response(JSON.stringify(body), { status: 200 })
        : new Response("{}", { status: 404 });
    }),
  );
  return asked;
}
const ana = {
  login: "ana",
  type: "User",
  name: "Ana Ruiz",
  bio: null,
  avatar_url: null,
  location: null,
};
const shop = {
  full_name: "ana/shop",
  name: "shop",
  owner: { login: "ana", type: "User" },
  private: false,
  fork: false,
  archived: false,
  description: "A shop",
  homepage: null,
  has_pages: false,
  topics: [],
  pushed_at: new Date().toISOString(),
};

const connected: ImportedProject = {
  fullName: "owner/app",
  name: "app",
  owner: "owner",
  ownerIsOrg: false,
  private: true,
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
  pushedAt: "2026-11-01T00:00:00Z",
  commits30d: 1,
  commitsCapped: false,
  agentCommits30d: 0,
  activeDays30d: 1,
  people: ["owner"],
  agents: [],
  stage: "building",
  findings: [],
};

beforeEach(() => {
  fixture = installAdminNetworkFixture("owner", "owner@example.org");
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
  vi.stubEnv("PROJECT_IMPORT_ALLOWLIST_ONLY", "0");
  vi.stubEnv("GITHUB_PUBLIC_READ_TOKEN", "");
  vi.stubEnv("GITHUB_CLIENT_ID", "");
  vi.stubEnv("GITHUB_CLIENT_SECRET", "");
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

describe("board routes refuse anyone not signed in", () => {
  it("before reading or writing anything", async () => {
    const context = { params: Promise.resolve({ id: "task" }) };
    for (const response of [
      handoff.DELETE(
        call("/api/project-import/handoffs/task", "DELETE", undefined, false),
        context,
      ),
      named.POST(
        call("/api/project-import/named", "POST", { name: "Idea" }, false),
      ),
      publicImport.POST(
        call("/api/project-import/public", "POST", { login: "ana" }, false),
      ),
      standing.PUT(
        call("/api/project-import/standing", "PUT", { on: true }, false),
      ),
    ]) {
      expect(await json(response, 401)).toEqual({
        error: "Sign in to continue",
      });
    }
    expect(fixture.values.size).toBe(1);
  });

  it("and keep the grid closed to accounts outside the allowlist", async () => {
    vi.stubEnv("PROJECT_IMPORT_ALLOWLIST_ONLY", "1");
    vi.stubEnv("PROJECT_MODEL_BUILDER_IDS", "someone-else");
    expect(
      await json(
        standing.PUT(call("/api/project-import/standing", "PUT", { on: true })),
        403,
      ),
    ).toEqual({ error: "Your projects grid isn't open to this account yet" });
  });
});

describe("DELETE /api/project-import/handoffs/:id", () => {
  const task = {
    id: "task",
    repo: "owner/app",
    kind: "fix",
    title: "Fix app",
    brief: "Inspect app",
    createdAt: "2026-11-01T00:00:00Z",
  };
  const context = { params: Promise.resolve({ id: "task" }) };

  it("takes open work back", async () => {
    fixture.seed("builders/owner/handoffs/task", { ...task, status: "queued" });
    expect(
      await json(
        handoff.DELETE(
          call("/api/project-import/handoffs/task", "DELETE"),
          context,
        ),
        200,
      ),
    ).toEqual({ ok: true });
    expect(fixture.values.get("builders/owner/handoffs/task")?.["status"]).toBe(
      "cancelled",
    );
  });

  it("leaves finished work as it was, and a missing one is fine", async () => {
    fixture.seed("builders/owner/handoffs/task", { ...task, status: "done" });
    await json(
      handoff.DELETE(
        call("/api/project-import/handoffs/task", "DELETE"),
        context,
      ),
      200,
    );
    expect(fixture.values.get("builders/owner/handoffs/task")?.["status"]).toBe(
      "done",
    );
    expect(
      await json(
        handoff.DELETE(call("/api/project-import/handoffs/gone", "DELETE"), {
          params: Promise.resolve({ id: "gone" }),
        }),
        200,
      ),
    ).toEqual({ ok: true });
  });
});

describe("POST /api/project-import/named", () => {
  it("adds an idea by its name, notes it on the waitlist, and the same name twice is the same project", async () => {
    await waiting();
    const added = await json(
      named.POST(
        call("/api/project-import/named", "POST", {
          name: "  Pottery shop ",
          line: "Mugs for cafes",
          address: "pottery.example.org",
        }),
      ),
      201,
    );
    expect(added).toMatchObject({ name: "Pottery shop" });
    const state = await readImportState("owner", fixture.db);
    expect(state?.linked).toEqual([
      expect.objectContaining({
        fullName: added.id,
        description: "Mugs for cafes",
        liveUrl: "https://pottery.example.org/",
        stage: "live",
      }),
    ]);
    expect(await projectNoted()).toBe(true);

    const again = await json(
      named.POST(
        call("/api/project-import/named", "POST", { name: "Pottery shop" }),
      ),
      200,
    );
    expect(again).toEqual({
      id: added.id,
      name: "Pottery shop",
      existing: true,
    });
    expect((await readImportState("owner", fixture.db))?.linked).toHaveLength(
      1,
    );
  });

  it("refuses a nameless project without writing", async () => {
    expect(
      (
        await named.POST(
          call("/api/project-import/named", "POST", { name: "   " }),
        )
      ).status,
    ).toBe(400);
    expect(fixture.values.has(statePath)).toBe(false);
  });
});

describe("PUT /api/project-import/standing", () => {
  it("turns re-running columns on and off for a board that exists", async () => {
    fixture.seed(statePath, {
      login: "owner",
      source: "push",
      importedAt: "2026-11-01T00:00:00Z",
      projects: [],
      choices: {},
    });
    expect(
      await json(
        standing.PUT(
          call("/api/project-import/standing", "PUT", { on: false }),
        ),
        200,
      ),
    ).toEqual({ on: false });
    expect(fixture.values.get(statePath)?.["keepFresh"]).toBe(false);
    await json(
      standing.PUT(call("/api/project-import/standing", "PUT", { on: true })),
      200,
    );
    expect(fixture.values.get(statePath)?.["keepFresh"]).toBe(true);
  });

  it("says there is nothing to change before a board exists, and refuses a non-boolean", async () => {
    expect(
      await json(
        standing.PUT(call("/api/project-import/standing", "PUT", { on: true })),
        400,
      ),
    ).toEqual({ error: "There is no board to change yet" });
    expect(
      (
        await standing.PUT(
          call("/api/project-import/standing", "PUT", { on: "yes" }),
        )
      ).status,
    ).toBe(400);
    expect(fixture.values.has(statePath)).toBe(false);
  });
});

describe("POST /api/project-import/public", () => {
  it("brings one account's public work onto the signed-in person's board", async () => {
    await waiting();
    const asked = github(
      new Map<string, object>([
        ["/users/ana", ana],
        ["/users/ana/repos", [shop]],
      ]),
    );
    expect(
      await json(
        publicImport.POST(
          call("/api/project-import/public", "POST", { login: "ana" }),
        ),
        201,
      ),
    ).toEqual({ count: 1 });
    const state = await readImportState("owner", fixture.db);
    expect(state).toMatchObject({ login: "ana", source: "public" });
    expect(state?.projects.map((project) => project.fullName)).toEqual([
      "ana/shop",
    ]);
    expect(fixture.values.get("builders/owner")?.["githubPublicLogin"]).toBe(
      "ana",
    );
    expect(await projectNoted()).toBe(true);
    // No authorization was configured, so none was sent.
    expect(asked[0]).toBe("https://api.github.com/users/ana");
  });

  it("says in words why an account can't be read, and writes nothing", async () => {
    github(
      new Map<string, object>([
        ["/users/quiet", { ...ana, login: "quiet" }],
        ["/users/quiet/repos", []],
        ["/users/acme", { ...ana, login: "acme", type: "Organization" }],
      ]),
    );
    for (const [login, error] of [
      ["ghost", "There's no person on GitHub by that name."],
      ["acme", "There's no person on GitHub by that name."],
      ["quiet", "That account has nothing public from the last year."],
    ] as const) {
      expect(
        await json(
          publicImport.POST(
            call("/api/project-import/public", "POST", { login }),
          ),
          400,
        ),
      ).toEqual({ error });
    }
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("offline");
      }),
    );
    expect(
      await json(
        publicImport.POST(
          call("/api/project-import/public", "POST", { login: "ana" }),
        ),
        400,
      ),
    ).toEqual({ error: "GitHub didn't answer. Try again in a minute." });
    expect(fixture.values.has(statePath)).toBe(false);
  });

  it("keeps a fuller read from a connected GitHub, and refuses a malformed login", async () => {
    fixture.seed(statePath, {
      login: "owner",
      source: "push",
      importedAt: "2026-11-01T00:00:00Z",
      projects: [connected],
      choices: {},
    });
    const response = await publicImport.POST(
      call("/api/project-import/public", "POST", { login: "ana" }),
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "Your projects are already read from GitHub.",
    });
    expect(fetch).not.toHaveBeenCalled();
    expect(
      (
        await publicImport.POST(
          call("/api/project-import/public", "POST", { login: "-bad-" }),
        )
      ).status,
    ).toBe(400);
  });
});
