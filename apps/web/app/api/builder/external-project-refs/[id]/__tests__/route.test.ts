// oxlint-disable anti-slop/no-module-mocking -- external-project ownership tests isolate auth and persistence boundaries.
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  verifyAuth,
  getExternalProjectRef,
  updateExternalProjectRef,
  loggerError,
} = vi.hoisted(() => ({
  verifyAuth: vi.fn(),
  getExternalProjectRef: vi.fn(),
  updateExternalProjectRef: vi.fn(),
  loggerError: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ verifyAuth }));
vi.mock("@/services/contributionAttributionService", () => ({
  getExternalProjectRef,
  updateExternalProjectRef,
}));
vi.mock("@/utils/logger", () => ({ logger: { error: loggerError } }));

import { GET, PATCH } from "../route";

const params = { params: Promise.resolve({ id: "external-1" }) };

type UpdateBody = {
  title?: string | number;
  description?: string | number;
  sourceUrl?: string | number;
  githubRepoUrl?: string | number;
  ownerEmail?: string | number;
  ownerName?: string | number;
  ownershipStatus?: string;
};

function requestRaw(body: string): Request {
  return new Request("https://buffaloprojects.com/api/builder/external-project-refs/external-1", {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body,
  });
}

function getRequest(): Request {
  return new Request("https://buffaloprojects.com/api/builder/external-project-refs/external-1", {
    method: "GET",
  });
}

function request(body: UpdateBody): Request {
  return requestRaw(JSON.stringify(body));
}

const externalProjectRef = {
  id: "external-1",
  builderId: "builder-1",
  title: "Contributed project",
  ownershipStatus: "owner_requested",
};

describe("/api/builder/external-project-refs/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    verifyAuth.mockResolvedValue({ uid: "builder-1" });
    getExternalProjectRef.mockResolvedValue(externalProjectRef);
    updateExternalProjectRef.mockResolvedValue(undefined);
  });

  it("requires authentication and keeps lookup scoped to the authenticated builder", async () => {
    verifyAuth.mockResolvedValueOnce(null);
    const unauthorized = await GET(getRequest(), params);
    expect(unauthorized.status).toBe(401);
    expect(unauthorized.headers.get("cache-control")).toBe("private, no-store");
    expect(getExternalProjectRef).not.toHaveBeenCalled();

    const response = await GET(getRequest(), params);
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({ externalProjectRef });
    expect(getExternalProjectRef).toHaveBeenCalledWith("builder-1", "external-1");
  });

  it("hides missing references and database failures safely", async () => {
    getExternalProjectRef.mockResolvedValueOnce(null);
    const missing = await GET(getRequest(), params);
    expect(missing.status).toBe(404);

    getExternalProjectRef.mockRejectedValueOnce(new Error("Firestore unavailable"));
    const failed = await GET(getRequest(), params);
    expect(failed.status).toBe(500);
    const body = await failed.json();
    expect(body).toEqual({ error: "Could not load contributed project context." });
    expect(JSON.stringify(body)).not.toContain("Firestore");
    expect(loggerError).toHaveBeenCalled();
  });

  it("validates malformed updates and ownership status values", async () => {
    expect((await PATCH(requestRaw("not-json"), params)).status).toBe(400);
    expect((await PATCH(request({ title: 42 }), params)).status).toBe(400);
    expect((await PATCH(request({ ownershipStatus: "owner_is_admin" }), params)).status).toBe(400);
    expect(updateExternalProjectRef).not.toHaveBeenCalled();
  });

  it("updates only the authenticated builder's reference and returns the new value", async () => {
    const response = await PATCH(
      request({
        title: "Updated project",
        ownershipStatus: "owner_claimed_project",
      }),
      params,
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({ externalProjectRef });
    expect(updateExternalProjectRef).toHaveBeenCalledWith("builder-1", "external-1", {
      title: "Updated project",
      ownershipStatus: "owner_claimed_project",
    });
    expect(getExternalProjectRef).toHaveBeenLastCalledWith("builder-1", "external-1");
  });

  it("maps update persistence failures to a safe response", async () => {
    updateExternalProjectRef.mockRejectedValueOnce(new Error("Firestore unavailable"));
    const response = await PATCH(request({ description: "Changed" }), params);

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Could not update contributed project context." });
    expect(loggerError).toHaveBeenCalled();
  });
});
