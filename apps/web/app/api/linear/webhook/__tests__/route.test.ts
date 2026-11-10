// oxlint-disable anti-slop/no-module-mocking -- webhook tests isolate owner lookup, signature, and write boundaries.
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  findOwner,
  openSecret,
  verifySignature,
  normalize,
  getProjects,
  createEntry,
} = vi.hoisted(() => ({
  findOwner: vi.fn(),
  openSecret: vi.fn(),
  verifySignature: vi.fn(),
  normalize: vi.fn(),
  getProjects: vi.fn(),
  createEntry: vi.fn(),
}));

vi.mock("@/services/linearService", () => ({
  findBuilderByLinearWebhookId: findOwner,
  openLinearWebhookSecret: openSecret,
  verifyLinearSignature: verifySignature,
  normalizeLinearWebhook: normalize,
}));
vi.mock("@/projects/repository", () => ({
  getBuilderProjects: getProjects,
}));
vi.mock("@/projects/workEntries", () => ({
  createManualWorkEntry: createEntry,
}));
vi.mock("@/utils/logger", () => ({
  logger: { warn: vi.fn(), error: vi.fn() },
}));

import { POST } from "../route";

const payload = {
  webhookId: "linear-hook-1",
  webhookTimestamp: Date.now(),
  type: "Issue",
  data: { id: "issue-1", title: "Ship feature" },
};

type LinearTestBody = {
  webhookId?: string;
  webhookTimestamp?: number;
  type?: string;
  data?: { id?: string; title?: string };
};

function request(body: string): Request {
  return new Request("https://buffaloprojects.com/api/linear/webhook", {
    method: "POST",
    headers: { "linear-signature": "linear-signature" },
    body,
  });
}

function jsonRequest(body: LinearTestBody): Request {
  return request(JSON.stringify(body));
}

describe("POST /api/linear/webhook", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    findOwner.mockResolvedValue({
      builderId: "builder-1",
      creds: { linearWebhookSecret: "sealed-secret" },
    });
    openSecret.mockReturnValue("linear-secret");
    verifySignature.mockReturnValue(true);
    normalize.mockReturnValue({
      sourceRef: "linear:issue:issue-1",
      title: "Ship feature",
      occurredAt: new Date("2026-08-25T12:00:00.000Z"),
      url: "https://linear.app/issue-1",
      linearProjectName: "Launch",
    });
    getProjects.mockResolvedValue([{ id: "project-1", title: "Launch" }]);
    createEntry.mockResolvedValue(undefined);
  });

  it("rejects malformed payloads before owner lookup or writes", async () => {
    expect((await POST(request("not-json"))).status).toBe(400);
    expect((await POST(request("null"))).status).toBe(400);
    const missingId = await POST(jsonRequest({ type: "Issue" }));
    expect(missingId.status).toBe(400);
    expect(findOwner).not.toHaveBeenCalled();
  });

  it("acknowledges unknown or disabled webhook registrations without exposing secrets", async () => {
    findOwner.mockResolvedValueOnce(null);
    const unknown = await POST(jsonRequest(payload));
    expect(unknown.status).toBe(200);
    expect(await unknown.json()).toEqual({
      ok: true,
      ignored: "unknown_webhook",
    });

    openSecret.mockReturnValueOnce(null);
    const unavailable = await POST(jsonRequest(payload));
    expect(unavailable.status).toBe(500);
    const unavailableBody = await unavailable.json();
    expect(unavailableBody).toEqual({ error: "Secret unavailable" });
    expect(JSON.stringify(unavailableBody)).not.toContain("linear-secret");
  });

  it("requires a valid signature before normalizing or creating work", async () => {
    verifySignature.mockReturnValueOnce(false);
    const response = await POST(jsonRequest(payload));
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Bad signature" });
    expect(verifySignature).toHaveBeenCalledWith(
      JSON.stringify(payload),
      "linear-signature",
      "linear-secret",
    );
    expect(normalize).not.toHaveBeenCalled();
  });

  it("rejects a signed delivery outside the one-minute replay window", async () => {
    const response = await POST(
      jsonRequest({ ...payload, webhookTimestamp: Date.now() - 61_000 }),
    );
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Expired webhook" });
    expect(normalize).not.toHaveBeenCalled();
    expect(createEntry).not.toHaveBeenCalled();
  });

  it("acknowledges verified non-completion events without creating entries", async () => {
    normalize.mockReturnValueOnce(null);
    const response = await POST(jsonRequest(payload));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, kept: false });
    expect(createEntry).not.toHaveBeenCalled();
  });

  it("matches a Linear project and creates a private, source-attributed entry", async () => {
    const response = await POST(jsonRequest(payload));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ ok: true, kept: true });
    expect(getProjects).toHaveBeenCalledWith("builder-1");
    expect(createEntry).toHaveBeenCalledWith("builder-1", {
      title: "Ship feature",
      source: "linear",
      sourceRef: "linear:issue:issue-1",
      projectId: "project-1",
      evidenceLinks: ["https://linear.app/issue-1"],
      visibility: "private",
      occurredAt: new Date("2026-08-25T12:00:00.000Z"),
    });
  });

  it("returns safe errors for lookup and write failures", async () => {
    findOwner.mockRejectedValueOnce(new Error("Firestore internals"));
    const lookup = await POST(jsonRequest(payload));
    expect(lookup.status).toBe(500);
    expect(await lookup.json()).toEqual({ error: "Processing failed" });

    getProjects.mockRejectedValueOnce(new Error("Projects internals"));
    const projects = await POST(jsonRequest(payload));
    expect(projects.status).toBe(500);
    expect(await projects.json()).toEqual({ error: "Processing failed" });
  });
});
