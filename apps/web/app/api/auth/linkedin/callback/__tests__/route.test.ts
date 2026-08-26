import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Hoisted mocks ────────────────────────────────────────────────────
const { mockAdminAuth, mockAdminDb, mockDocRef, mockFetch, _mockCookiesGet } =
  vi.hoisted(() => {
    const _mockUserRecord = {
      uid: "test-uid-123",
      email: "test@example.com",
      displayName: "Test User",
      photoURL: null,
    };

    const _mockAdminAuth = {
      getUserByEmail: vi.fn(async () => _mockUserRecord),
      createUser: vi.fn(async () => _mockUserRecord),
      updateUser: vi.fn(async () => _mockUserRecord),
      createCustomToken: vi.fn(async () => "mock-custom-token"),
    };

    const _mockDocRef = {
      get: vi.fn(async () => ({
        exists: false,
        data: () => ({}),
      })),
      set: vi.fn(async () => {}),
    };

    const _mockAdminDb = {
      collection: vi.fn(() => ({
        doc: vi.fn(() => _mockDocRef),
      })),
    };

    return {
      mockAdminAuth: _mockAdminAuth,
      mockAdminDb: _mockAdminDb,
      mockUserRecord: _mockUserRecord,
      mockDocRef: _mockDocRef,
      mockFetch: vi.fn(),
      _mockCookiesGet: vi.fn(),
    };
  });

vi.mock("@/services/firebaseAdmin", () => ({
  adminAuth: mockAdminAuth,
  adminDb: mockAdminDb,
}));

vi.mock("@/utils/logger", () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

// Mock global fetch
const _originalFetch = global.fetch;
beforeEach(() => {
  global.fetch = mockFetch;
});

// ── Import under test ────────────────────────────────────────────────
import { GET } from "../route";
import type { NextRequest } from "next/server";

// ── Helpers ──────────────────────────────────────────────────────────
function createMockRequest(
  searchParams: Record<string, string> = {},
  cookieValue?: string,
): NextRequest {
  const url = new URL("http://localhost/api/auth/linkedin/callback");
  Object.entries(searchParams).forEach(([key, value]) => {
    url.searchParams.set(key, value);
  });

  return {
    nextUrl: url,
    cookies: {
      get: (name: string) =>
        name === "linkedin_oauth_state" && cookieValue
          ? { value: cookieValue }
          : undefined,
    },
  } as unknown as NextRequest;
}

function mockSuccessfulTokenExchange() {
  mockFetch.mockImplementation((url: string) => {
    if (url.includes("accessToken")) {
      return Promise.resolve({
        ok: true,
        json: async () => ({
          access_token: "mock-access-token",
          expires_in: 3600,
        }),
      });
    }
    if (url.includes("userinfo")) {
      return Promise.resolve({
        ok: true,
        json: async () => ({
          sub: "linkedin-sub-123",
          name: "Test User",
          given_name: "Test",
          family_name: "User",
          email: "test@example.com",
          email_verified: true,
          picture: "https://example.com/photo.jpg",
        }),
      });
    }
    return Promise.reject(new Error("Unknown URL"));
  });
}

// ── Tests ────────────────────────────────────────────────────────────
describe("GET /api/auth/linkedin/callback", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env["NEXT_PUBLIC_SITE_URL"] = "http://localhost:3000";
    process.env["LINKEDIN_CLIENT_ID"] = "test-client-id";
    process.env["LINKEDIN_CLIENT_SECRET"] = "test-client-secret";
  });

  it("redirects to signin with error when LinkedIn returns error", async () => {
    const request = createMockRequest({
      error: "access_denied",
      error_description: "User denied access",
    });

    const response = await GET(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain("/signin?error=");
    expect(response.headers.get("location")).toContain(
      "User%20denied%20access",
    );
  });

  it("redirects to signin when missing code", async () => {
    const request = createMockRequest({ state: "valid-state" }, "valid-state");

    const response = await GET(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain(
      "Missing%20authorization%20code",
    );
  });

  it("redirects to signin when missing state", async () => {
    const request = createMockRequest({ code: "valid-code" });

    const response = await GET(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain(
      "Missing%20authorization%20code",
    );
  });

  it("redirects to signin when state mismatch (CSRF protection)", async () => {
    const request = createMockRequest(
      { code: "valid-code", state: "attacker-state" },
      "original-state",
    );

    const response = await GET(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain(
      "Invalid%20state%20parameter",
    );
  });

  it("redirects to signin when token exchange fails", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      text: async () => "Invalid grant",
    });

    const request = createMockRequest(
      { code: "valid-code", state: "valid-state" },
      "valid-state",
    );

    const response = await GET(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain(
      "Failed%20to%20authenticate%20with%20LinkedIn",
    );
  });

  it("redirects to signin when userinfo fetch fails", async () => {
    mockFetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ access_token: "token", expires_in: 3600 }),
      })
      .mockResolvedValueOnce({
        ok: false,
        text: async () => "Unauthorized",
      });

    const request = createMockRequest(
      { code: "valid-code", state: "valid-state" },
      "valid-state",
    );

    const response = await GET(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain(
      "Failed%20to%20get%20LinkedIn%20profile",
    );
  });

  it("redirects to signin when profile has no email", async () => {
    mockFetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ access_token: "token", expires_in: 3600 }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          sub: "linkedin-123",
          name: "No Email User",
          // No email field
        }),
      });

    const request = createMockRequest(
      { code: "valid-code", state: "valid-state" },
      "valid-state",
    );

    const response = await GET(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain(
      "verified%20email%20address",
    );
  });

  it("rejects a LinkedIn profile without an explicit verified-email claim", async () => {
    mockFetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ access_token: "token", expires_in: 3600 }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          sub: "linkedin-unverified",
          email: "test@example.com",
          email_verified: false,
        }),
      });

    const response = await GET(
      createMockRequest(
        { code: "valid-code", state: "valid-state" },
        "valid-state",
      ),
    );

    expect(response.headers.get("location")).toContain(
      "verified%20email%20address",
    );
    expect(mockAdminAuth.createUser).not.toHaveBeenCalled();
  });

  it("creates new user when email not found in Firebase", async () => {
    mockSuccessfulTokenExchange();
    mockAdminAuth.getUserByEmail.mockRejectedValueOnce(
      Object.assign(new Error("User not found"), { code: "auth/user-not-found" }),
    );

    const request = createMockRequest(
      { code: "valid-code", state: "valid-state" },
      "valid-state",
    );

    const response = await GET(request);

    expect(mockAdminAuth.createUser).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "test@example.com",
        displayName: "Test User",
      }),
    );
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain("/linkedin-complete");
  });

  it("updates existing user profile on successful sign-in", async () => {
    mockSuccessfulTokenExchange();
    mockAdminAuth.getUserByEmail.mockResolvedValueOnce({
      uid: "existing-uid",
      email: "test@example.com",
      displayName: "Old Name",
      photoURL: "https://old-photo.com",
    });
    mockDocRef.get.mockResolvedValueOnce({
      exists: true,
      data: () => ({ linkedinSub: "linkedin-sub-123" }),
    });

    const request = createMockRequest(
      { code: "valid-code", state: "valid-state" },
      "valid-state",
    );

    const response = await GET(request);

    expect(mockAdminAuth.updateUser).toHaveBeenCalledWith(
      "existing-uid",
      expect.objectContaining({
        displayName: "Test User",
        photoURL: "https://example.com/photo.jpg",
      }),
    );
    expect(response.status).toBe(307);
  });

  it("does not merge LinkedIn into an unrelated existing email account", async () => {
    mockSuccessfulTokenExchange();
    mockAdminAuth.getUserByEmail.mockResolvedValueOnce({
      uid: "existing-uid",
      email: "test@example.com",
      displayName: "Existing User",
      photoURL: null,
    });
    mockDocRef.get.mockResolvedValueOnce({
      exists: true,
      data: () => ({ linkedinSub: "different-linkedin-sub" }),
    });

    const response = await GET(
      createMockRequest(
        { code: "valid-code", state: "valid-state" },
        "valid-state",
      ),
    );

    expect(response.headers.get("location")).toContain(
      "already%20registered",
    );
    expect(mockAdminAuth.createCustomToken).not.toHaveBeenCalled();
  });

  it("backfills the builder avatar from LinkedIn when missing", async () => {
    mockSuccessfulTokenExchange();
    mockDocRef.get
      .mockResolvedValueOnce({
        exists: true,
        data: () => ({ linkedinSub: "linkedin-sub-123" }),
      })
      .mockResolvedValueOnce({
        exists: true,
        data: () => ({ avatarUrl: null }),
      });

    const request = createMockRequest(
      { code: "valid-code", state: "valid-state" },
      "valid-state",
    );

    const response = await GET(request);

    expect(mockDocRef.set).toHaveBeenCalledWith(
      { avatarUrl: "https://example.com/photo.jpg" },
      { merge: true },
    );
    expect(response.status).toBe(307);
  });

  it("does not overwrite an existing builder avatar with LinkedIn", async () => {
    mockSuccessfulTokenExchange();
    mockDocRef.get
      .mockResolvedValueOnce({
        exists: true,
        data: () => ({ linkedinSub: "linkedin-sub-123" }),
      })
      .mockResolvedValueOnce({
        exists: true,
        data: () => ({ avatarUrl: "https://example.com/custom-avatar.jpg" }),
      });

    const request = createMockRequest(
      { code: "valid-code", state: "valid-state" },
      "valid-state",
    );

    const response = await GET(request);

    expect(mockDocRef.set).not.toHaveBeenCalledWith(
      { avatarUrl: "https://example.com/photo.jpg" },
      { merge: true },
    );
    expect(response.status).toBe(307);
  });

  it("hands off the custom token without placing it in the URL", async () => {
    mockSuccessfulTokenExchange();
    mockDocRef.get.mockResolvedValueOnce({
      exists: true,
      data: () => ({ linkedinSub: "linkedin-sub-123" }),
    });

    const request = createMockRequest(
      { code: "valid-code", state: "valid-state" },
      "valid-state",
    );

    const response = await GET(request);

    expect(mockAdminAuth.createCustomToken).toHaveBeenCalledWith(
      "test-uid-123",
    );
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "http://localhost:3000/linkedin-complete",
    );
    expect(response.headers.get("location")).not.toContain("mock-custom-token");
    expect(response.headers.get("set-cookie")).toContain(
      "linkedin_firebase_handoff=mock-custom-token",
    );
    expect(response.headers.get("set-cookie")).toContain("HttpOnly");
  });

  it("does not claim a session before Firebase completes sign-in", async () => {
    mockSuccessfulTokenExchange();
    mockDocRef.get.mockResolvedValueOnce({
      exists: true,
      data: () => ({ linkedinSub: "linkedin-sub-123" }),
    });

    const request = createMockRequest(
      { code: "valid-code", state: "valid-state" },
      "valid-state",
    );

    const response = await GET(request);

    const setCookie = response.headers.get("set-cookie");
    expect(setCookie ?? "").not.toContain("buffalo-auth=1");
    expect(setCookie ?? "").toContain("linkedin_firebase_handoff=");
  });
});
