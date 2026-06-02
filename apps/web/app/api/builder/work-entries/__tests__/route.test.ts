import { beforeEach, describe, expect, it, vi } from "vitest";

// The whole point of this route is *attribution*: a Firebase session is the
// builder typing it themselves (source "manual"); a bp_ API key is an
// integration — the MCP server or CLI — logging on the builder's behalf
// (source "mcp"/"cli"/"agent"). These tests pin that contract so MCP/CLI work
// can never silently collapse into a passive-looking "added by you" entry.

vi.mock("@/lib/auth", () => ({ verifyAuth: vi.fn() }));
vi.mock("@/lib/apiKeyAuth", () => ({ verifyApiKey: vi.fn() }));
vi.mock("@/services/workEntryService", () => ({
  createManualWorkEntry: vi.fn(),
  getWorkEntries: vi.fn(),
}));
vi.mock("@/services/domainService", () => ({ getBuilder: vi.fn() }));
vi.mock("@/services/discoveryAnalyticsService", () => ({
  recordDiscoveryEvent: vi.fn(),
}));
vi.mock("@/utils/logger", () => ({ logger: { error: vi.fn() } }));

import { POST } from "../route";
import { verifyApiKey } from "@/lib/apiKeyAuth";
import { verifyAuth } from "@/lib/auth";
import { recordDiscoveryEvent } from "@/services/discoveryAnalyticsService";
import { getBuilder } from "@/services/domainService";
import { createManualWorkEntry } from "@/services/workEntryService";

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

/** What source did the route decide to persist? */
function persistedSource(): string | undefined {
  const call = vi.mocked(createManualWorkEntry).mock.calls[0];
  return call?.[1]?.source;
}

describe("POST /api/builder/work-entries — actor attribution", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(createManualWorkEntry).mockResolvedValue({
      id: "work-1",
    } as never);
    vi.mocked(getBuilder).mockResolvedValue({ handle: "ada" } as never);
    vi.mocked(recordDiscoveryEvent).mockResolvedValue(undefined as never);
  });

  it("honors source 'cli' from an API-key (integration) caller", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(null);
    vi.mocked(verifyApiKey).mockResolvedValue(builder as never);

    const res = await POST(
      request({ title: "Shipped the onboarding flow", source: "cli" }),
    );

    expect(res.status).toBe(201);
    expect(persistedSource()).toBe("cli");
    expect(recordDiscoveryEvent).toHaveBeenCalledWith(
      "work_logged",
      expect.objectContaining({ source: "cli", writer: "cli" }),
    );
  });

  it("honors source 'mcp' from an API-key caller", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(null);
    vi.mocked(verifyApiKey).mockResolvedValue(builder as never);

    const res = await POST(request({ title: "Logged via MCP", source: "mcp" }));

    expect(res.status).toBe(201);
    expect(persistedSource()).toBe("mcp");
  });

  it("defaults an unknown integration source to 'mcp', never 'manual'", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(null);
    vi.mocked(verifyApiKey).mockResolvedValue(builder as never);

    const res = await POST(
      request({ title: "Logged by a bot", source: "totally-made-up" }),
    );

    expect(res.status).toBe(201);
    expect(persistedSource()).toBe("mcp");
  });

  it("forces 'manual' for a Firebase session even if the body claims 'cli' (the web UI cannot spoof an integration source)", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(builder as never);

    const res = await POST(
      request(
        { title: "Typed in the browser", source: "cli" },
        "Bearer fb-id-token",
      ),
    );

    expect(res.status).toBe(201);
    expect(persistedSource()).toBe("manual");
    expect(verifyApiKey).not.toHaveBeenCalled();
    expect(recordDiscoveryEvent).toHaveBeenCalledWith(
      "work_logged",
      expect.objectContaining({ source: "manual", writer: "session" }),
    );
  });

  it("requires a title", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(null);
    vi.mocked(verifyApiKey).mockResolvedValue(builder as never);

    const res = await POST(request({ source: "cli" }));

    expect(res.status).toBe(400);
    expect(createManualWorkEntry).not.toHaveBeenCalled();
  });

  it("rejects a caller with neither a session nor a valid API key", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(null);
    vi.mocked(verifyApiKey).mockResolvedValue(null);

    const res = await POST(request({ title: "Nope", source: "cli" }));

    expect(res.status).toBe(401);
    expect(createManualWorkEntry).not.toHaveBeenCalled();
  });

  it("rejects a malformed sourceUrl before writing", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(null);
    vi.mocked(verifyApiKey).mockResolvedValue(builder as never);

    const res = await POST(
      request({ title: "Shipped", source: "cli", sourceUrl: "not a url" }),
    );

    expect(res.status).toBe(400);
    expect(createManualWorkEntry).not.toHaveBeenCalled();
  });
});
