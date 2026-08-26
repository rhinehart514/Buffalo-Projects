// oxlint-disable anti-slop/no-module-mocking -- isolate auth, profile ownership, and persistence boundaries.
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  generateShareToken,
  getBuilder,
  loggerError,
  updateBuilder,
  verifyAuth,
} = vi.hoisted(() => ({
    generateShareToken: vi.fn(() => "share-token-new"),
    getBuilder: vi.fn(),
    loggerError: vi.fn(),
    updateBuilder: vi.fn(),
    verifyAuth: vi.fn(),
  }));

vi.mock("@/lib/auth", () => ({ verifyAuth }));
vi.mock("@/lib/privacy", () => ({ generateShareToken }));
vi.mock("@/services/domainService", () => ({ getBuilder, updateBuilder }));
vi.mock("@/utils/logger", () => ({ logger: { error: loggerError } }));

import { POST } from "../route";

const decoded = { uid: "builder-1" };
const builder = { uid: "builder-1", handle: "builder-one" };
interface PrivacyRequestBody {
  privacy?: string;
}

function request(body: PrivacyRequestBody): Request {
  return new Request("http://localhost/api/builder/me/privacy", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function malformedRequest(body: string): Request {
  return new Request("http://localhost/api/builder/me/privacy", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
  });
}

describe("POST /api/builder/me/privacy", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    verifyAuth.mockResolvedValue(decoded);
    getBuilder.mockResolvedValue(builder);
    updateBuilder.mockResolvedValue(undefined);
  });

  it("requires authentication before reading the builder", async () => {
    verifyAuth.mockResolvedValue(null);

    const response = await POST(request({ privacy: "public" }));

    expect(response.status).toBe(401);
    expect(getBuilder).not.toHaveBeenCalled();
    expect(updateBuilder).not.toHaveBeenCalled();
  });

  it("does not update a missing builder profile", async () => {
    getBuilder.mockResolvedValue(null);

    const response = await POST(request({ privacy: "public" }));

    expect(response.status).toBe(404);
    expect(updateBuilder).not.toHaveBeenCalled();
  });

  it.each([
    ["not-json", "malformed JSON"],
    ["null", "null JSON"],
    ["[]", "array JSON"],
    [JSON.stringify({ privacy: "secret" }), "an unsupported value"],
  ])("rejects %s (%s) without writing", async (body) => {
    const response = await POST(malformedRequest(body));

    expect(response.status).toBe(400);
    expect(updateBuilder).not.toHaveBeenCalled();
  });

  it("updates private visibility without issuing a share token", async () => {
    const response = await POST(request({ privacy: "private" }));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ privacy: "private" });
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(updateBuilder).toHaveBeenCalledWith("builder-1", {
      privacy: "private",
    });
    expect(generateShareToken).not.toHaveBeenCalled();
  });

  it("creates a share token only when link visibility needs one", async () => {
    const response = await POST(request({ privacy: "link" }));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      privacy: "link",
      shareToken: "share-token-new",
    });
    expect(updateBuilder).toHaveBeenCalledWith("builder-1", {
      privacy: "link",
      shareToken: "share-token-new",
    });
  });

  it("preserves an existing link token and never replaces it", async () => {
    getBuilder.mockResolvedValue({ ...builder, shareToken: "share-token-old" });

    const response = await POST(request({ privacy: "link" }));

    await expect(response.json()).resolves.toEqual({
      privacy: "link",
      shareToken: "share-token-old",
    });
    expect(generateShareToken).not.toHaveBeenCalled();
    expect(updateBuilder).toHaveBeenCalledWith("builder-1", {
      privacy: "link",
    });
  });

  it("returns a generic error when persistence fails", async () => {
    updateBuilder.mockRejectedValue(new Error("Firestore unavailable"));

    const response = await POST(request({ privacy: "public" }));

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "Failed to update privacy",
    });
  });
});
