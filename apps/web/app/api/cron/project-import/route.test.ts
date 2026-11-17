import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { GET } from "./route";
import { createConnection, updateConnection } from "@/connections/store";
import { encryptToken } from "@/lib/tokenEncryption";
import type { ImportedProject } from "@/projectImport/github";
import { adminDb } from "@/services/firebaseAdmin";
import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
} from "@/test/adminNetworkFixture";

const bodySchema = z.object({
  connections: z
    .array(z.object({ uid: z.string(), id: z.string(), outcome: z.string() }))
    .optional(),
});

const linkedIdea: ImportedProject = {
  fullName: "linked/idea",
  name: "idea",
  owner: "linked",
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
  pushedAt: "2019-12-01T00:00:00Z",
  commits30d: 0,
  commitsCapped: false,
  agentCommits30d: 0,
  activeDays30d: 0,
  people: [],
  agents: [],
  stage: "quiet",
  findings: [],
};

let fixture: ReturnType<typeof installAdminNetworkFixture>;
beforeEach(() => {
  fixture = installAdminNetworkFixture("owner", "owner@example.org");
  // This route needs the greater-than query not implemented by the shared fake.
  Object.defineProperty(adminDb, "collection", {
    configurable: true,
    value: (name: string) => {
      const collection = fixture.db.collection(name);
      const where = collection.where.bind(collection);
      Object.defineProperty(collection, "where", {
        value: (field: string, operator: string, value: string) => {
          if (operator !== ">") {
            return where(field, operator, value);
          }
          return {
            limit: (limit: number) => ({
              get: async () => {
                const paths = [...fixture.values]
                  .filter(
                    ([path, data]) =>
                      path.startsWith(`${name}/`) &&
                      path.split("/").length === 2 &&
                      String(data[field] ?? "") > value,
                  )
                  .map(([path]) => path)
                  .slice(0, limit);
                return {
                  docs: await Promise.all(
                    paths.map((path) => fixture.db.doc(path).get()),
                  ),
                };
              },
            }),
          };
        },
      });
      return collection;
    },
  });
  // Connections (Vercel, Stripe) are read after the GitHub re-check.
  Object.defineProperty(adminDb, "collectionGroup", {
    configurable: true,
    value: (name: string) => fixture.db.collectionGroup(name),
  });
  vi.stubEnv("CRON_SECRET", "test-cron-secret");
  vi.stubEnv("PROJECT_IMPORT_ALLOWLIST_ONLY", "0");
  vi.stubGlobal("fetch", async () => Response.json({}, { status: 401 }));
});
afterEach(() => {
  restoreAdminNetworkFixture();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
const request = (authorized = true) =>
  new Request("https://bp.test/api/cron/project-import", {
    headers: authorized ? { Authorization: "Bearer test-cron-secret" } : {},
  });
function seed(uid: string, token: string | null = encryptToken("test-bearer")) {
  fixture.seed(`builders/${uid}`, {
    githubImportConnectedAt: "2026-11-01",
    githubImportToken: token,
  });
}

describe("nightly import boundaries", () => {
  it("requires the cron secret and leaves disconnected accounts untouched", async () => {
    const response = await GET(request(false));
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Unauthorized" });
    expect(await (await GET(request())).json()).toEqual({
      ran: 0,
      results: [],
    });
  });
  it("records rejected and disconnected credentials separately", async () => {
    seed("owner");
    seed("disconnected", null);
    const response = await GET(request());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ran: 2,
      results: [
        { uid: "owner", outcome: "github_rejected" },
        { uid: "disconnected", outcome: "not_connected" },
      ],
    });
    expect(fixture.values.has("builders/owner/projectImport/state")).toBe(
      false,
    );
  });
  it("excludes accounts outside the import allowlist", async () => {
    seed("owner");
    vi.stubEnv("PROJECT_IMPORT_ALLOWLIST_ONLY", "1");
    vi.stubEnv("PROJECT_MODEL_BUILDER_IDS", "other");
    expect(await (await GET(request())).json()).toEqual({
      ran: 0,
      results: [],
    });
  });
  it("reports failures per account and continues to the next account", async () => {
    seed("owner");
    seed("second", null);
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("offline");
    });
    expect(await (await GET(request())).json()).toEqual({
      ran: 2,
      results: [
        { uid: "owner", outcome: "TypeError" },
        { uid: "second", outcome: "not_connected" },
      ],
    });
  });
  it("skips remaining work after its execution budget expires", async () => {
    seed("owner");
    vi.spyOn(Date, "now").mockReturnValueOnce(0).mockReturnValue(240_001);
    expect(await (await GET(request())).json()).toEqual({
      ran: 1,
      results: [{ uid: "owner", outcome: "skipped: out of time" }],
    });
  });

  it("reads each connection after the GitHub re-check and says how it went", async () => {
    const view = await createConnection(
      "owner",
      {
        provider: "stripe",
        label: "Stripe",
        secret: "rk_live_a1b2c3d4e5f6g7h8i9j0",
        hint: "…i9j0",
      },
      fixture.db,
    );
    await updateConnection(
      "owner",
      view.id,
      { mappings: [{ external: "", name: "Stripe", repo: "me/app" }] },
      fixture.db,
    );
    const body = bodySchema.parse(await (await GET(request())).json());
    // The stubbed fetch refuses every key, so the read fails in words, not a throw.
    expect(body.connections).toEqual([
      { uid: "owner", id: view.id, outcome: "error" },
    ]);
    expect(
      fixture.values.get(`builders/owner/connections/${view.id}`)?.[
        "lastError"
      ],
    ).toMatchObject({
      message: expect.stringContaining("didn't accept the key"),
    });
  });

  it("re-reads a public account and queues a column whose result went stale", async () => {
    fixture.seed("builders/ana", {
      status: "active",
      githubPublicLogin: "ana",
    });
    fixture.seed("builders/ana/projectImport/state", {
      login: "ana",
      source: "public",
      importedAt: "2026-10-01T00:00:00Z",
      projects: [],
      choices: {},
      linked: [linkedIdea],
    });
    const stale = {
      repo: "linked/idea",
      analysis: "smoke",
      verdict: "Passed",
      tone: "yes",
      runAt: "2020-01-01T00:00:00Z",
    };
    fixture.seed("builders/ana/projectChecks/stale", stale);
    // A connection keeps its own column current, so it is never queued.
    fixture.seed("builders/ana/projectChecks/posted", {
      ...stale,
      analysis: "uptime",
      postedBy: { kind: "connection", id: "vercel", name: "Vercel" },
    });
    // The public account answers with nothing new this month.
    vi.stubGlobal("fetch", async (input: URL | string) =>
      String(input).startsWith("https://api.github.com")
        ? Response.json([])
        : Response.json({}, { status: 401 }),
    );
    expect(await (await GET(request())).json()).toEqual({
      ran: 1,
      results: [{ uid: "ana", outcome: "0 public, 1 re-queued" }],
    });
    const queued = [...fixture.values]
      .filter(([path]) => path.startsWith("builders/ana/handoffs/"))
      .map(([, data]) => data);
    expect(queued).toEqual([
      expect.objectContaining({
        repo: "linked/idea",
        kind: "check",
        analysis: "smoke",
        status: "queued",
      }),
    ]);

    // The same column, already queued, is not queued twice the next night.
    expect(await (await GET(request())).json()).toEqual({
      ran: 1,
      results: [{ uid: "ana", outcome: "0 public" }],
    });
  });

  it("leaves a public account alone once the person connected GitHub", async () => {
    fixture.seed("builders/ana", {
      status: "active",
      githubPublicLogin: "ana",
    });
    fixture.seed("builders/ana/projectImport/state", {
      login: "ana",
      source: "push",
      importedAt: "2026-10-01T00:00:00Z",
      projects: [],
      choices: {},
    });
    expect(await (await GET(request())).json()).toEqual({
      ran: 1,
      results: [{ uid: "ana", outcome: "connected" }],
    });
  });

  it("deletes assembled profiles past their date", async () => {
    fixture.seed(`assembledProfiles/${"e".repeat(32)}`, {
      expiresAt: "2020-01-01",
    });
    expect(await (await GET(request())).json()).toEqual({
      ran: 0,
      results: [],
      expired: 1,
    });
    expect(fixture.values.has(`assembledProfiles/${"e".repeat(32)}`)).toBe(
      false,
    );
  });
});
