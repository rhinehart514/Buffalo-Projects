import { createHash } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as imports from "../route";
import * as named from "../named/route";
import * as checks from "../checks/route";
import * as connect from "../github/connect/route";
import * as handoffs from "../handoffs/route";
import * as claim from "../handoffs/[id]/claim/route";
import * as result from "../handoffs/[id]/result/route";
import * as agents from "../personal-agents/route";
import * as grid from "../profile-grid/route";
import * as run from "../run/route";
import * as share from "../share/route";
import * as snapshot from "../snapshot/route";
import * as week from "../this-week/route";

import { projectCheckSchema } from "@buffalo/schema";
import type { CollectionReference } from "firebase-admin/firestore";
import type { ImportedProject } from "@/projectImport/github";
import {
  readGitHubImportToken,
  storeGitHubImportToken,
} from "@/projectImport/store";
import { adminAuth, adminDb } from "@/services/firebaseAdmin";
import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
  signInAs,
} from "@/test/adminNetworkFixture";

let fixture: ReturnType<typeof installAdminNetworkFixture>;
const context = { params: Promise.resolve({ id: "task" }) };
const statePath = "builders/owner/projectImport/state";
const taskPath = "builders/owner/handoffs/task";
const task = {
  id: "task",
  repo: "owner/app",
  kind: "fix",
  title: "Fix app",
  brief: "Inspect app",
  status: "queued",
  createdAt: "2026-11-01T00:00:00Z",
};
const importedProject: ImportedProject = {
  fullName: "owner/app",
  name: "app",
  owner: "owner",
  ownerIsOrg: false,
  private: false,
  description: null,
  topics: [],
  languages: [],
  liveUrl: "https://app.test",
  liveUrlSource: null,
  liveStatus: 200,
  lastDeploy: null,
  deployHistory: [],
  iconUrl: null,
  lastCommit: null,
  pushedAt: "",
  commits30d: 1,
  commitsCapped: false,
  agentCommits30d: 0,
  activeDays30d: 1,
  people: ["owner"],
  agents: [],
  stage: "building",
  findings: [],
};
const check = projectCheckSchema.parse({
  repo: "owner/app",
  analysis: "smoke",
  verdict: "Passed",
  tone: "yes",
  runAt: "2026-11-01T00:00:00Z",
});

function request<Body>(
  method = "GET",
  body?: Body,
  query = "",
  authorized = true,
) {
  return new Request(`https://bp.test/api/project-import${query}`, {
    method,
    headers: authorized
      ? { "Content-Type": "application/json", Authorization: "Bearer token" }
      : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
async function body(response: Promise<Response>, status = 200) {
  const res = await response;
  expect(res.status).toBe(status);
  expect(res.headers.get("Cache-Control")).toBe("private, no-store");
  return res.json();
}
function seedState(choices = {}) {
  fixture.seed(statePath, {
    login: "owner",
    source: "push",
    importedAt: "2026-11-01T00:00:00Z",
    projects: [],
    choices,
  });
}

beforeEach(() => {
  fixture = installAdminNetworkFixture("owner", "owner@example.org");
  let nextId = 0;
  function collectionWithIds(
    collection: CollectionReference,
  ): CollectionReference {
    const doc = collection.doc.bind(collection);
    Object.defineProperty(collection, "doc", {
      value: (id?: string) => {
        const reference = doc(id ?? `generated-${++nextId}`);
        const nested = reference.collection.bind(reference);
        Object.defineProperty(reference, "collection", {
          value: (name: string) => collectionWithIds(nested(name)),
        });
        return reference;
      },
    });
    return collection;
  }
  Object.defineProperty(adminDb, "collection", {
    configurable: true,
    value: (name: string) => collectionWithIds(fixture.db.collection(name)),
  });
  Object.defineProperty(adminDb, "batch", {
    configurable: true,
    value: fixture.db.batch.bind(fixture.db),
  });
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
  vi.stubEnv("PROJECT_IMPORT_ALLOWLIST_ONLY", "0");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://bp.test");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      throw new Error("Unexpected network");
    }),
  );
});
afterEach(() => {
  restoreAdminNetworkFixture();
  Reflect.deleteProperty(adminDb, "batch");
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("owner import HTTP boundaries", () => {
  it("adds a project by its name, once, and never for a stranger", async () => {
    const add = { name: "Corner bakery", line: "Bread on Hertel" };
    const anonymous = await named.POST(request("POST", add, "/named", false));
    expect(anonymous.status).toBe(401);
    const made = await body(named.POST(request("POST", add, "/named")), 201);
    expect(made).toMatchObject({ name: "Corner bakery" });
    const again = await body(named.POST(request("POST", add, "/named")));
    expect(again).toMatchObject({ existing: true });
    await body(named.POST(request("POST", { name: "" }, "/named")), 400);
  });

  it("rejects every anonymous import operation before reading or writing private data", async () => {
    const handlers = [
      imports.GET,
      imports.PATCH,
      checks.PUT,
      connect.GET,
      connect.DELETE,
      handoffs.GET,
      handoffs.POST,
      agents.GET,
      agents.POST,
      agents.DELETE,
      grid.GET,
      run.POST,
      share.POST,
      share.DELETE,
      snapshot.POST,
      week.POST,
    ];
    for (const handler of handlers) {
      const response = await handler(request("POST", {}, "", false));
      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({ error: "Sign in to continue" });
    }
    for (const handler of [claim.POST, result.POST, result.DELETE]) {
      expect(
        (await handler(request("POST", {}, "", false), context)).status,
      ).toBe(401);
    }
    expect(fixture.values.size).toBe(1);
  });

  it("reads an empty owner grid and persists a validated snapshot and private choices", async () => {
    expect(await body(grid.GET(request()))).toEqual({
      rows: [],
      choices: {},
      imported: false,
    });
    expect(await body(imports.GET(request()))).toMatchObject({
      connected: false,
      state: null,
      checks: [],
      agents: [],
      handoffs: [],
      shareUrl: null,
    });
    expect(
      await body(
        snapshot.POST(request("POST", { login: "owner", projects: [] })),
      ),
    ).toEqual({ count: 0 });
    expect(fixture.values.get(statePath)).toMatchObject({
      login: "owner",
      source: "push",
      projects: [],
    });
    expect(
      await body(
        imports.PATCH(
          request("PATCH", {
            repo: "owner/app",
            choice: { show: true, public: false, title: "My app" },
          }),
        ),
      ),
    ).toEqual({ ok: true, workProjectId: null, privacy: null });
    expect(await body(grid.GET(request()))).toEqual({
      rows: [],
      choices: { "owner/app": { show: true, public: false, title: "My app" } },
      imported: true,
    });
    expect(fixture.values.has("builders/stranger/projectImport/state")).toBe(
      false,
    );
  });

  it("rejects invalid and oversized snapshots without saving", async () => {
    expect(
      await body(
        snapshot.POST(request("POST", { login: "", projects: [] })),
        400,
      ),
    ).toEqual({ error: "Snapshot does not match the import format" });
    const oversized = request("POST", {});
    oversized.headers.set("Content-Length", String(768 * 1024 + 1));
    expect(await body(snapshot.POST(oversized), 413)).toEqual({
      error: "Snapshot is too large",
    });
    expect(
      await body(
        snapshot.POST(request("POST", "x".repeat(768 * 1024 + 1))),
        413,
      ),
    ).toEqual({ error: "Snapshot is too large" });
    expect(fixture.values.has(statePath)).toBe(false);
    expect(
      (
        await imports.PATCH(
          request("PATCH", { repo: "bad/repo/path", choice: { show: true } }),
        )
      ).status,
    ).toBe(400);
  });

  it("records checks only after validation and reads the saved owner cells", async () => {
    expect((await checks.PUT(request("PUT", { checks: [] }))).status).toBe(400);
    expect(await body(checks.PUT(request("PUT", { checks: [check] })))).toEqual(
      { count: 1 },
    );
    expect(
      fixture.values.get("builders/owner/projectChecks/owner~app~smoke"),
    ).toEqual({
      ...check,
      postedBy: { kind: "user", id: "owner", name: "the owner" },
    });
    expect(await body(imports.GET(request()))).toMatchObject({
      checks: [{ ...check, postedBy: { kind: "user", id: "owner" } }],
    });
  });

  it("records the poster from the caller and ignores one in the body", async () => {
    fixture.seed("builders/owner", {
      status: "active",
      email: "owner@example.org",
      name: "Owner",
      apiKeyHash: createHash("sha256").update("bp_secret").digest("hex"),
      apiKeyExpiresAt: "2999-01-01T00:00:00.000Z",
    });
    const forged = {
      ...check,
      runBy: "tasha's script",
      postedBy: { kind: "user", id: "tasha", name: "Tasha" },
    };
    // A bp_ key is not a Firebase session; only the key path accepts it.
    Object.defineProperty(adminAuth, "verifyIdToken", {
      configurable: true,
      value: async () => {
        throw new Error("not a session");
      },
    });
    const keyed = new Request("https://bp.test/api/project-import/checks", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer bp_secret",
      },
      body: JSON.stringify({ checks: [forged] }),
    });
    expect(await body(checks.PUT(keyed))).toEqual({ count: 1 });
    expect(
      fixture.values.get("builders/owner/projectChecks/owner~app~smoke"),
    ).toMatchObject({
      runBy: "tasha's script",
      postedBy: { kind: "key", id: "owner", name: "Owner's API key" },
    });
    signInAs("owner", "owner@example.org");
    await body(checks.PUT(request("PUT", { checks: [forged] })));
    expect(
      fixture.values.get("builders/owner/projectChecks/owner~app~smoke"),
    ).toMatchObject({ postedBy: { kind: "user", id: "owner", name: "Owner" } });
  });

  it("rotates and revokes share access while keeping the owner snapshot", async () => {
    seedState();
    const first = await body(share.POST(request("POST")));
    const second = await body(share.POST(request("POST")));
    expect(first.token).not.toBe(second.token);
    expect(fixture.values.has(`projectImportShares/${first.token}`)).toBe(
      false,
    );
    expect(
      fixture.values.get(`projectImportShares/${second.token}`),
    ).toMatchObject({ uid: "owner" });
    expect(await body(imports.GET(request()))).toMatchObject({
      shareUrl: second.url,
    });
    expect(await body(share.DELETE(request("DELETE")))).toEqual({ ok: true });
    expect(fixture.values.has(`projectImportShares/${second.token}`)).toBe(
      false,
    );
    expect(fixture.values.get(statePath)).toMatchObject({
      login: "owner",
      shareToken: null,
    });
  });

  it("requires an import connection and distinguishes a rejected GitHub credential", async () => {
    expect(await body(run.POST(request("POST")), 409)).toEqual({
      error: "Connect GitHub first",
    });
    await storeGitHubImportToken("owner", "test-github-token", "repo");
    vi.stubGlobal("fetch", async () => new Response("{}", { status: 401 }));
    expect(await body(run.POST(request("POST")), 502)).toEqual({
      error: "GitHub turned the token down; connect again",
    });
    expect(fixture.values.has(statePath)).toBe(false);
  });

  it("binds GitHub connect to an owner nonce and deletes stored credentials", async () => {
    vi.stubEnv("GITHUB_CLIENT_ID", "");
    expect(await body(connect.GET(request()), 503)).toEqual({
      error: "GitHub isn't configured here",
    });
    vi.stubEnv("GITHUB_CLIENT_ID", "test-client");
    vi.stubEnv("OAUTH_STATE_SECRET", "test-state-secret");
    const response = await connect.GET(request());
    expect(response.status).toBe(200);
    expect(response.headers.get("Set-Cookie")).toContain("HttpOnly");
    const url = new URL((await response.json()).url);
    expect(url.origin).toBe("https://github.com");
    expect(url.searchParams.get("scope")).toBe("repo read:org");
    expect(url.searchParams.get("redirect_uri")).toBe(
      "https://bp.test/api/github/callback/import",
    );
    await storeGitHubImportToken("owner", "test-token", "repo");
    expect(await body(connect.DELETE(request("DELETE")))).toEqual({ ok: true });
    expect(await readGitHubImportToken("owner")).toBeNull();
  });

  it("persists suggestions only for the owner's explicitly public imported projects", async () => {
    seedState({
      "owner/app": { show: true, public: true, title: "Custom title" },
    });
    const state = fixture.values.get(statePath)!;
    fixture.seed(statePath, { ...state, projects: [importedProject] });
    expect(
      await body(
        week.POST(
          request("POST", { repo: "owner/app", note: "  Shipped this week  " }),
        ),
      ),
    ).toEqual({ ok: true });
    expect(
      fixture.values.get("thisWeekSuggestions/owner~owner~app"),
    ).toMatchObject({
      uid: "owner",
      login: "owner",
      repo: "owner/app",
      title: "Custom title",
      liveUrl: "https://app.test",
      note: "Shipped this week",
      status: "new",
    });
  });

  it("keeps unapproved projects out of weekly suggestions", async () => {
    expect(
      await body(week.POST(request("POST", { repo: "owner/app" })), 409),
    ).toEqual({ error: "Make the project public before suggesting it." });
    seedState({ "owner/app": { show: true, public: false } });
    expect(
      (await week.POST(request("POST", { repo: "owner/app" }))).status,
    ).toBe(409);
    expect(
      [...fixture.values.keys()].some((path) =>
        path.startsWith("thisWeekSuggestions/"),
      ),
    ).toBe(false);
  });
});

describe("owner agent and handoff HTTP boundaries", () => {
  it("creates a handoff only from the owner's imported repository", async () => {
    seedState();
    fixture.seed(statePath, {
      ...fixture.values.get(statePath),
      projects: [importedProject],
    });
    const created = await body(
      handoffs.POST(
        request("POST", {
          repo: "owner/app",
          kind: "fix",
          problem: "Repair the production page",
        }),
      ),
      201,
    );
    expect(created.handoff).toMatchObject({
      repo: "owner/app",
      status: "queued",
      kind: "fix",
    });
    expect(
      fixture.values.get(`builders/owner/handoffs/${created.handoff.id}`),
    ).toEqual(created.handoff);
    expect(await body(handoffs.GET(request()))).toEqual({
      handoffs: [created.handoff],
    });
  });

  it("claims and finishes only the owner's queued task and persists the result", async () => {
    fixture.seed(taskPath, task);
    expect(
      await body(handoffs.GET(request("GET", undefined, "?status=queued"))),
    ).toEqual({ handoffs: [task] });
    expect(
      (
        await handoffs.POST(
          request("POST", { repo: "stranger/private", kind: "fix" }),
        )
      ).status,
    ).toBe(400);
    expect(
      (await handoffs.GET(request("GET", undefined, "?status=bogus"))).status,
    ).toBe(400);
    expect(
      (await claim.POST(request("POST", { agent: "" }), context)).status,
    ).toBe(400);
    expect(
      await body(claim.POST(request("POST", { agent: "cli:test" }), context)),
    ).toMatchObject({ handoff: { status: "claimed", claimedBy: "cli:test" } });
    expect(
      await body(
        result.POST(
          request("POST", {
            status: "done",
            summary: "Verified the fix",
            checks: [check],
          }),
          context,
        ),
      ),
    ).toMatchObject({
      handoff: { status: "done", result: { summary: "Verified the fix" } },
    });
    expect(fixture.values.get(taskPath)).toMatchObject({ status: "done" });
    expect(
      fixture.values.get("builders/owner/projectChecks/owner~app~smoke"),
    ).toEqual({
      ...check,
      postedBy: { kind: "agent", id: "cli:test", name: "cli:test" },
    });
    expect(
      await body(
        result.DELETE(request("DELETE"), {
          params: Promise.resolve({ id: "missing" }),
        }),
      ),
    ).toEqual({ ok: true });
    fixture.seed(taskPath, task);
    expect(await body(result.DELETE(request("DELETE"), context))).toEqual({
      ok: true,
    });
    expect(fixture.values.get(taskPath)).toMatchObject({ status: "cancelled" });
  });

  it("does not let another owner's task be claimed or reported by guessing its id", async () => {
    fixture.seed("builders/stranger/handoffs/task", task);
    expect(
      (await claim.POST(request("POST", { agent: "cli:test" }), context))
        .status,
    ).toBe(400);
    expect(
      (
        await result.POST(
          request("POST", { status: "done", summary: "stolen" }),
          context,
        )
      ).status,
    ).toBe(400);
    expect(fixture.values.get("builders/stranger/handoffs/task")).toEqual(task);
  });

  it("connects an owner agent and returns its setup instructions", async () => {
    const response = await body(
      agents.POST(request("POST", { agent: "claude-code" })),
      201,
    );
    expect(response.agent).toMatchObject({
      agent: "claude-code",
      label: "Claude Code",
    });
    expect(response.setupPrompt).toContain("https://bp.test");
    expect(await body(agents.GET(request()))).toEqual({
      agents: [response.agent],
    });
  });

  it("lists and removes owner connections without exposing another owner's agent", async () => {
    fixture.seed("builders/owner/personalAgents/local", {
      id: "local",
      agent: "claude-code",
      label: "Claude",
      createdAt: "2026-11-01",
    });
    fixture.seed("builders/stranger/personalAgents/local", {
      id: "local",
      agent: "claude-code",
      label: "Other",
      createdAt: "2026-11-01",
    });
    expect(await body(agents.GET(request()))).toMatchObject({
      agents: [{ id: "local", label: "Claude" }],
    });
    expect(
      (await agents.POST(request("POST", { agent: "unknown" }))).status,
    ).toBe(400);
    expect(
      (
        await agents.POST(
          request("POST", {
            agent: "claude-code",
            webhookUrl: "https://localhost/webhook",
          }),
        )
      ).status,
    ).toBe(400);
    expect(
      await body(agents.DELETE(request("DELETE", { id: "local" }))),
    ).toEqual({ ok: true });
    expect(await body(agents.GET(request()))).toEqual({ agents: [] });
    expect(fixture.values.has("builders/stranger/personalAgents/local")).toBe(
      true,
    );
  });
});
