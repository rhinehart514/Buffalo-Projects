// oxlint-disable anti-slop/no-module-mocking -- isolate auth, profile ownership, and persistence boundaries.
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  BuilderIdentityError,
  clearBuilderPublication,
  getBuilderPrivacyState,
  loggerError,
  verifyBuilderSubject,
} = vi.hoisted(() => ({
  BuilderIdentityError: class BuilderIdentityError extends Error {
    constructor(
      readonly code: string,
      message: string,
    ) {
      super(message);
    }
  },
  clearBuilderPublication: vi.fn(),
  getBuilderPrivacyState: vi.fn(),
  loggerError: vi.fn(),
  verifyBuilderSubject: vi.fn(),
}));

vi.mock("@/builders/requestAuth", () => ({ verifyBuilderSubject }));
vi.mock("@/builders/identity", () => ({
  BuilderIdentityError,
  clearBuilderPublication,
  getBuilderPrivacyState,
}));
vi.mock("@/utils/logger", () => ({ logger: { error: loggerError } }));

import * as route from "../route";

const { GET, POST } = route;
const decoded = { uid: "builder-1" };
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
    verifyBuilderSubject.mockResolvedValue(decoded);
    clearBuilderPublication.mockResolvedValue({ privacy: "private" });
    getBuilderPrivacyState.mockResolvedValue({ privacy: "private" });
  });

  it("requires authentication before reading the builder", async () => {
    verifyBuilderSubject.mockResolvedValue(null);

    const response = await POST(request({ privacy: "private" }));

    expect(response.status).toBe(401);
    expect(clearBuilderPublication).not.toHaveBeenCalled();
  });

  it("requires authentication for the read too", async () => {
    verifyBuilderSubject.mockResolvedValue(null);

    const response = await GET(request({}));

    expect(response.status).toBe(401);
    expect(getBuilderPrivacyState).not.toHaveBeenCalled();
  });

  it("reads the stored choice through the authenticated no-store read", async () => {
    getBuilderPrivacyState.mockResolvedValue({ privacy: "link" });

    const response = await GET(request({}));

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    await expect(response.json()).resolves.toEqual({ privacy: "link" });
    expect(getBuilderPrivacyState).toHaveBeenCalledWith("builder-1");
  });

  it("no longer offers a share-link rotation", () => {
    expect("PATCH" in route).toBe(false);
  });

  it.each(["link", "public"])(
    "refuses to publish a builder page as %s",
    async (privacy) => {
      const response = await POST(request({ privacy }));

      expect(response.status).toBe(400);
      expect(clearBuilderPublication).not.toHaveBeenCalled();
    },
  );

  it("does not update a missing builder profile", async () => {
    clearBuilderPublication.mockRejectedValue(
      new BuilderIdentityError(
        "BUILDER_NOT_FOUND",
        "Builder profile not found",
      ),
    );

    const response = await POST(request({ privacy: "private" }));

    expect(response.status).toBe(404);
    expect(clearBuilderPublication).toHaveBeenCalledWith("builder-1");
  });

  it("does not update an account being deleted", async () => {
    clearBuilderPublication.mockRejectedValue(
      new BuilderIdentityError(
        "BUILDER_DISABLED",
        "Builder is not available for writes",
      ),
    );

    const response = await POST(request({ privacy: "private" }));

    expect(response.status).toBe(400);
  });

  it.each([
    ["not-json", "malformed JSON"],
    ["null", "null JSON"],
    ["[]", "array JSON"],
    [JSON.stringify({ privacy: "secret" }), "an unsupported value"],
  ])("rejects %s (%s) without writing", async (body) => {
    const response = await POST(malformedRequest(body));

    expect(response.status).toBe(400);
    expect(clearBuilderPublication).not.toHaveBeenCalled();
  });

  it("clears an older choice back to private without issuing a token", async () => {
    const response = await POST(request({ privacy: "private" }));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ privacy: "private" });
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(clearBuilderPublication).toHaveBeenCalledWith("builder-1");
  });

  it("returns a generic error when persistence fails", async () => {
    clearBuilderPublication.mockRejectedValue(
      new Error("Firestore unavailable"),
    );

    const response = await POST(request({ privacy: "private" }));

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "Failed to update privacy",
    });
  });
});
