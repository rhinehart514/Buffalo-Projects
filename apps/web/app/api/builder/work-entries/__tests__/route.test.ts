import { WorkEntryAccessError } from "@/projects/workEntries";

import { beforeEach, describe, expect, it, vi } from "vitest";

// The whole point of this route is *attribution*: a Firebase session is the
// builder typing it themselves (source "manual"); a bp_ API key is an
// integration — the MCP server or CLI — logging on the builder's behalf
// (source "mcp"/"cli"/"agent"). These tests pin that contract so MCP/CLI work
// can never silently collapse into a passive-looking "added by you" entry.

vi.mock("@/builders/requestAuth", () => ({ verifyBuilderSubject: vi.fn() }));
vi.mock("@/lib/http/apiKeyAuth", () => ({ verifyApiKey: vi.fn() }));
vi.mock("@/projects/workEntries", async (importOriginal) => ({
  ...(await importOriginal<typeof WorkEntryService>()),
  createManualWorkEntry: vi.fn(),
  getAuthorizedProjectWorkEntries: vi.fn(),
  getWorkEntries: vi.fn(),
  getOwnWorkEntriesPage: vi.fn(),
}));
vi.mock("@/builders/service", () => ({ getBuilder: vi.fn() }));
vi.mock("@/utils/logger", () => ({ logger: { error: vi.fn() } }));
import { GET, POST } from "../route";

import { verifyBuilderSubject } from "@/builders/requestAuth";

vi.spyOn(SkillsServer, "scheduleSkillRefresh").mockImplementation(
  () => undefined,
);
import { getBuilder } from "@/builders/service";
import { BuilderCapError } from "@/lib/builderCaps";
import { verifyApiKey } from "@/lib/http/apiKeyAuth";
import * as SkillsServer from "@/projects/skills/server";
import { scheduleSkillRefresh } from "@/projects/skills/server";
import type * as WorkEntryService from "@/projects/workEntries";
import {
  createManualWorkEntry,
  getAuthorizedProjectWorkEntries,
  getWorkEntries,
  getOwnWorkEntriesPage,
} from "@/projects/workEntries";

const builder = { uid: "builder-1", email: "builder@example.com" };

function request(
  body: Record<string, unknown>,
  authHeader = "Bearer bp_integrationkey",
) {
  return new Request("http://localhost/api/builder/work-entries", {
    method: "POST",
    headers: { "content-type": "application/json", Authorization: authHeader },
    body: JSON.stringify(body),
  });
}

function getRequest(query = "") {
  return new Request(`http://localhost/api/builder/work-entries${query}`, {
    headers: { Authorization: "Bearer fb-id-token" },
  });
}

/** What source did the route decide to persist? */
function persistedSource(): string | undefined {
  const call = vi.mocked(createManualWorkEntry).mock.calls[0];
  return call?.[1]?.source;
}

describe("GET /api/builder/work-entries — Project history", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(verifyBuilderSubject).mockResolvedValue(builder as never);
  });

  it("reads a bounded authorized co-owned history for a Project", async () => {
    vi.mocked(getAuthorizedProjectWorkEntries).mockResolvedValue([
      { id: "co-owner-entry" },
    ] as never);

    const res = await GET(getRequest("?projectId=project-1&limit=25"));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ entries: [{ id: "co-owner-entry" }] });
    expect(getAuthorizedProjectWorkEntries).toHaveBeenCalledWith(
      "builder-1",
      "project-1",
      { limit: 25 },
    );
    expect(getWorkEntries).not.toHaveBeenCalled();
  });

  it("does not disclose whether an inaccessible Project exists", async () => {
    vi.mocked(getAuthorizedProjectWorkEntries).mockRejectedValue(
      new WorkEntryAccessError(
        "Project not found or caller lacks view authority",
        404,
      ),
    );

    const res = await GET(getRequest("?projectId=private-project"));

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Project not found" });
  });

  it("keeps the ordinary builder timeline scoped to the caller", async () => {
    vi.mocked(getWorkEntries).mockResolvedValue([]);

    const res = await GET(getRequest("?limit=10"));

    expect(res.status).toBe(200);
    expect(getWorkEntries).toHaveBeenCalledWith("builder-1", { limit: 10 });
    expect(getAuthorizedProjectWorkEntries).not.toHaveBeenCalled();
  });

  it("paginates and filters the builder's own integration history", async () => {
    // SAFETY: The route serializes this entry unchanged; the fixture supplies its asserted id.
    vi.mocked(getOwnWorkEntriesPage).mockResolvedValue({
      entries: [{ id: "github-2" }] as never,
      nextCursor: "github-2",
    });
    const res = await GET(
      getRequest("?own=1&source=github&limit=10&cursor=github-1"),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      entries: [{ id: "github-2" }],
      nextCursor: "github-2",
    });
    expect(getOwnWorkEntriesPage).toHaveBeenCalledWith("builder-1", {
      limit: 10,
      projectId: undefined,
      source: "github",
      cursor: "github-1",
    });
  });

  it.each([
    ["", 50],
    ["?limit=0", 1],
    ["?limit=-9", 1],
    ["?limit=nope", 50],
    ["?limit=4.8", 4],
    ["?limit=500", 100],
  ])("normalizes %s to a bounded limit of %s", async (query, expected) => {
    vi.mocked(getWorkEntries).mockResolvedValue([]);

    const res = await GET(getRequest(query));

    expect(res.status).toBe(200);
    expect(getWorkEntries).toHaveBeenCalledWith("builder-1", {
      limit: expected,
    });
  });
});

describe("POST /api/builder/work-entries — actor attribution", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Use the process-local write budget instead of the .env.test Redis host.
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    vi.mocked(createManualWorkEntry).mockImplementation(
      async (_uid, data) =>
        // SAFETY: the route reads only the saved entry's text fields and echoes it back.
        ({ id: "work-1", occurredAt: new Date(), ...data }) as never,
    );
    vi.mocked(getBuilder).mockResolvedValue({ handle: "ada" } as never);
  });

  it("spends the per-Builder write budget before creating", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue({
      uid: "work-burst-builder",
      email: null,
      emailVerified: false,
      isAdmin: false,
    });
    // The write budget is 30 a minute; invalid bodies still spend it.
    for (let attempt = 0; attempt < 30; attempt += 1) {
      expect((await POST(request({}))).status).toBe(400);
    }

    const res = await POST(request({ title: "Spam" }));

    expect(res.status).toBe(429);
    expect(createManualWorkEntry).not.toHaveBeenCalled();
  });

  it("refuses a new entry at the 5,000-entry cap with a clear error", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue({
      uid: "builder-1",
      email: null,
      emailVerified: false,
      isAdmin: false,
    });
    vi.mocked(createManualWorkEntry).mockRejectedValueOnce(
      new BuilderCapError("work entries", 5_000),
    );

    const res = await POST(request({ title: "One more" }));

    expect(res.status).toBe(409);
    await expect(res.json()).resolves.toMatchObject({
      code: "BUILDER_CAP_REACHED",
      cap: 5_000,
      error: expect.stringContaining("5,000 work entries"),
    });
  });

  it("honors source 'cli' from an API-key (integration) caller", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(null);
    vi.mocked(verifyApiKey).mockResolvedValue(builder as never);

    const res = await POST(
      request({ title: "Shipped the onboarding flow", source: "cli" }),
    );

    expect(res.status).toBe(201);
    expect(persistedSource()).toBe("cli");
  });

  it("re-reads the author's skills once the new entry is saved", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(null);
    // SAFETY: this fixture predates the authenticated read model; the route only needs its uid.
    vi.mocked(verifyApiKey).mockResolvedValue(builder as never);

    await POST(request({ title: "Wired the sensor with Python" }));

    expect(scheduleSkillRefresh).toHaveBeenCalledWith("builder-1");
  });

  it("skips re-reading every entry when the new line can show no skill", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(null);
    // SAFETY: this fixture predates the authenticated read model; the route only needs its uid.
    vi.mocked(verifyApiKey).mockResolvedValue(builder as never);

    const res = await POST(
      request({ title: "feat(workspace): projects take the whole pane" }),
    );

    expect(res.status).toBe(201);
    expect(scheduleSkillRefresh).not.toHaveBeenCalled();
  });

  it("honors source 'mcp' from an API-key caller", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(null);
    vi.mocked(verifyApiKey).mockResolvedValue(builder as never);

    const res = await POST(request({ title: "Logged via MCP", source: "mcp" }));

    expect(res.status).toBe(201);
    expect(persistedSource()).toBe("mcp");
  });

  it("defaults an unknown integration source to 'mcp', never 'manual'", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(null);
    vi.mocked(verifyApiKey).mockResolvedValue(builder as never);

    const res = await POST(
      request({ title: "Logged by a bot", source: "totally-made-up" }),
    );

    expect(res.status).toBe(201);
    expect(persistedSource()).toBe("mcp");
  });

  it("forces 'manual' for a Firebase session even if the body claims 'cli' (the web UI cannot spoof an integration source)", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(builder as never);

    const res = await POST(
      request(
        { title: "Typed in the browser", source: "cli" },
        "Bearer fb-id-token",
      ),
    );

    expect(res.status).toBe(201);
    expect(persistedSource()).toBe("manual");
    expect(verifyApiKey).not.toHaveBeenCalled();
  });

  it("requires a title", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(null);
    vi.mocked(verifyApiKey).mockResolvedValue(builder as never);

    const res = await POST(request({ source: "cli" }));

    expect(res.status).toBe(400);
    expect(createManualWorkEntry).not.toHaveBeenCalled();
  });

  it("rejects a caller with neither a session nor a valid API key", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(null);
    vi.mocked(verifyApiKey).mockResolvedValue(null);

    const orphanRequest = request({ title: "Nope", source: "cli" });
    const res = await POST(orphanRequest);

    expect(res.status).toBe(401);
    expect(verifyBuilderSubject).toHaveBeenCalledWith(orphanRequest, {
      requireBuilder: true,
    });
    expect(createManualWorkEntry).not.toHaveBeenCalled();
  });

  it("rejects a malformed sourceUrl before writing", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(null);
    vi.mocked(verifyApiKey).mockResolvedValue(builder as never);

    const res = await POST(
      request({ title: "Shipped", source: "cli", sourceUrl: "not a url" }),
    );

    expect(res.status).toBe(400);
    expect(createManualWorkEntry).not.toHaveBeenCalled();
  });

  it.each([
    ["non-http evidence", { evidenceLinks: ["javascript:alert(1)"] }],
    ["non-http photo", { photoUrls: ["ftp://example.com/photo.jpg"] }],
    [
      "non-numeric metric",
      { metric: { label: "Revenue", value: "lots", unit: "usd" } },
    ],
    ["oversized title", { title: "x".repeat(201) }],
  ])("rejects %s before calling the write service", async (_case, fields) => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(null);
    vi.mocked(verifyApiKey).mockResolvedValue(builder as never);

    const res = await POST(request({ title: "Shipped", ...fields }));

    expect(res.status).toBe(400);
    expect(createManualWorkEntry).not.toHaveBeenCalled();
  });

  it("stores a valid source URL as WorkEntry evidence without a shadow event", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(null);
    vi.mocked(verifyApiKey).mockResolvedValue(builder as never);

    const res = await POST(
      request({
        title: "Shipped",
        source: "cli",
        sourceUrl: "https://example.com/proof",
        evidenceLinks: [
          "https://example.com/other",
          "https://example.com/proof",
        ],
      }),
    );

    expect(res.status).toBe(201);
    expect(createManualWorkEntry).toHaveBeenCalledWith(
      "builder-1",
      expect.objectContaining({
        evidenceLinks: [
          "https://example.com/other",
          "https://example.com/proof",
        ],
      }),
    );
    expect(
      vi.mocked(createManualWorkEntry).mock.calls[0]?.[1],
    ).not.toHaveProperty("providerData");
  });
});
