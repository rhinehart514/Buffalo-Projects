// oxlint-disable anti-slop/no-module-mocking -- isolate auth, profile ownership, and persistence boundaries.
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  BuilderIdentityError,
  changeBuilderPrivacy,
  getBuilderPrivacyState,
  loggerError,
  rotateBuilderShareToken,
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
  changeBuilderPrivacy: vi.fn(),
  getBuilderPrivacyState: vi.fn(),
  loggerError: vi.fn(),
  rotateBuilderShareToken: vi.fn(),
  verifyBuilderSubject: vi.fn(),
}));

vi.mock("@/lib/http/networkAuth", () => ({ verifyBuilderSubject }));
vi.mock("@/services/builderIdentityService", () => ({
  BuilderIdentityError,
  changeBuilderPrivacy,
  getBuilderPrivacyState,
  rotateBuilderShareToken,
}));
vi.mock("@/utils/logger", () => ({ logger: { error: loggerError } }));

import { GET, PATCH, POST } from "../route";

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
    changeBuilderPrivacy.mockImplementation(
      async (_uid: string, privacy: string) => ({ privacy }),
    );
    getBuilderPrivacyState.mockResolvedValue({ privacy: "private" });
    rotateBuilderShareToken.mockResolvedValue({
      privacy: "link",
      shareToken: "rotated-token",
    });
  });

  it("requires authentication before reading the builder", async () => {
    verifyBuilderSubject.mockResolvedValue(null);

    const response = await POST(request({ privacy: "public" }));

    expect(response.status).toBe(401);
    expect(changeBuilderPrivacy).not.toHaveBeenCalled();
  });

  it("returns the current token only through the authenticated no-store read", async () => {
    getBuilderPrivacyState.mockResolvedValue({
      privacy: "link",
      shareToken: "existing-token",
    });

    const response = await GET(request({}));

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    await expect(response.json()).resolves.toEqual({
      privacy: "link",
      shareToken: "existing-token",
    });
    expect(getBuilderPrivacyState).toHaveBeenCalledWith("builder-1");
  });

  it("rotates a link credential only for an authenticated owner", async () => {
    const response = await PATCH(request({}));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      privacy: "link",
      shareToken: "rotated-token",
    });
    expect(rotateBuilderShareToken).toHaveBeenCalledWith("builder-1");
  });

  it("does not mint a share credential when the Profile is private", async () => {
    rotateBuilderShareToken.mockRejectedValue(
      new BuilderIdentityError(
        "PROFILE_NOT_LINK_SHARED",
        "Profile is not link-only",
      ),
    );

    const response = await PATCH(request({}));

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({
      error: "Profile is not link-only",
    });
  });

  it("does not update a missing builder profile", async () => {
    changeBuilderPrivacy.mockRejectedValue(
      new BuilderIdentityError(
        "BUILDER_NOT_FOUND",
        "Builder profile not found",
      ),
    );

    const response = await POST(request({ privacy: "public" }));

    expect(response.status).toBe(404);
    expect(changeBuilderPrivacy).toHaveBeenCalledWith("builder-1", "public");
  });

  it.each([
    ["not-json", "malformed JSON"],
    ["null", "null JSON"],
    ["[]", "array JSON"],
    [JSON.stringify({ privacy: "secret" }), "an unsupported value"],
  ])("rejects %s (%s) without writing", async (body) => {
    const response = await POST(malformedRequest(body));

    expect(response.status).toBe(400);
    expect(changeBuilderPrivacy).not.toHaveBeenCalled();
  });

  it("updates private visibility without issuing a share token", async () => {
    const response = await POST(request({ privacy: "private" }));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ privacy: "private" });
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(changeBuilderPrivacy).toHaveBeenCalledWith("builder-1", "private");
  });

  it("creates a share token only when link visibility needs one", async () => {
    changeBuilderPrivacy.mockResolvedValue({
      privacy: "link",
      shareToken: "share-token-new",
    });
    const response = await POST(request({ privacy: "link" }));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      privacy: "link",
      shareToken: "share-token-new",
    });
    expect(changeBuilderPrivacy).toHaveBeenCalledWith("builder-1", "link");
  });

  it("preserves an existing link token and never replaces it", async () => {
    changeBuilderPrivacy.mockResolvedValue({
      privacy: "link",
      shareToken: "share-token-old",
    });

    const response = await POST(request({ privacy: "link" }));

    await expect(response.json()).resolves.toEqual({
      privacy: "link",
      shareToken: "share-token-old",
    });
    expect(changeBuilderPrivacy).toHaveBeenCalledWith("builder-1", "link");
  });

  it("returns a generic error when persistence fails", async () => {
    changeBuilderPrivacy.mockRejectedValue(new Error("Firestore unavailable"));

    const response = await POST(request({ privacy: "public" }));

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "Failed to update privacy",
    });
  });
});
