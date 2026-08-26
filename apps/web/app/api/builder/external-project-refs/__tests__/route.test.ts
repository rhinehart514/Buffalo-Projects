// oxlint-disable anti-slop/no-module-mocking -- external project route tests isolate auth and attribution persistence boundaries.
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  verifyAuth,
  createExternalProjectRef,
  getExternalProjectRefs,
  loggerError,
} = vi.hoisted(() => ({
  verifyAuth: vi.fn(),
  createExternalProjectRef: vi.fn(),
  getExternalProjectRefs: vi.fn(),
  loggerError: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ verifyAuth }));
vi.mock("@/services/contributionAttributionService", () => ({
  createExternalProjectRef,
  getExternalProjectRefs,
}));
vi.mock("@/utils/logger", () => ({ logger: { error: loggerError } }));

import { GET, POST } from "../route";

type ExternalRefBody = {
  title?: string | number;
  description?: string | number;
  sourceUrl?: string | number;
  githubRepoUrl?: string | number;
  ownerEmail?: string | number;
  ownerName?: string | number;
};

function requestRaw(method: "GET" | "POST", body?: string): Request {
  const init: RequestInit = { method };
  if (body !== undefined) {
    init.headers = { "content-type": "application/json" };
    init.body = body;
  }
  return new Request("https://buffaloprojects.com/api/builder/external-project-refs", init);
}

function request(body: ExternalRefBody): Request {
  return requestRaw("POST", JSON.stringify(body));
}

const externalProjectRef = {
  id: "external-1",
  builderId: "builder-1",
  title: "Contributed project",
  ownershipStatus: "owner_requested",
};

describe("/api/builder/external-project-refs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    verifyAuth.mockResolvedValue({ uid: "builder-1" });
    getExternalProjectRefs.mockResolvedValue([externalProjectRef]);
    createExternalProjectRef.mockResolvedValue(externalProjectRef);
  });

  it("requires authentication and scopes list results to the builder", async () => {
    verifyAuth.mockResolvedValueOnce(null);
    const unauthorized = await GET(requestRaw("GET"));
    expect(unauthorized.status).toBe(401);
    expect(unauthorized.headers.get("cache-control")).toBe("private, no-store");
    expect(getExternalProjectRefs).not.toHaveBeenCalled();

    const response = await GET(requestRaw("GET"));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({ externalProjectRefs: [externalProjectRef] });
    expect(getExternalProjectRefs).toHaveBeenCalledWith("builder-1");
  });

  it("returns safe list failures without exposing database details", async () => {
    getExternalProjectRefs.mockRejectedValueOnce(new Error("Firestore unavailable"));
    const response = await GET(requestRaw("GET"));

    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body).toEqual({ error: "Could not load contributed project contexts." });
    expect(JSON.stringify(body)).not.toContain("Firestore");
    expect(loggerError).toHaveBeenCalled();
  });

  it("rejects malformed external-project data before persistence", async () => {
    expect((await POST(requestRaw("POST", "not-json"))).status).toBe(400);
    expect((await POST(request({ title: 42 }))).status).toBe(400);
    expect((await POST(request({ title: "Project", ownerEmail: 42 }))).status).toBe(400);
    expect((await POST(request({ title: "   " }))).status).toBe(400);
    expect(createExternalProjectRef).not.toHaveBeenCalled();
  });

  it("creates a builder-owned external project reference with normalized title input", async () => {
    const response = await POST(
      request({
        title: "  Contributed project  ",
        description: "A project built elsewhere",
        ownerEmail: "owner@example.com",
      }),
    );

    expect(response.status).toBe(201);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({ externalProjectRef });
    expect(createExternalProjectRef).toHaveBeenCalledWith("builder-1", {
      title: "Contributed project",
      description: "A project built elsewhere",
      sourceUrl: undefined,
      githubRepoUrl: undefined,
      ownerEmail: "owner@example.com",
      ownerName: undefined,
    });
  });

  it("maps external-project persistence failures safely", async () => {
    createExternalProjectRef.mockRejectedValueOnce(new Error("Firestore unavailable"));
    const response = await POST(request({ title: "Project" }));

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Could not save contributed project context." });
    expect(loggerError).toHaveBeenCalled();
  });
});
