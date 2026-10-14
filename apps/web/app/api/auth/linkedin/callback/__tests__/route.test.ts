import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Hoisted mocks ────────────────────────────────────────────────────
const {
  mockAdminAuth,
  mockAdminDb,
  mockDocRef,
  mockBuilderDocRef,
  mockDeletionDocRef,
  mockFetch,
  _mockCookiesGet,
} = vi.hoisted(() => {
  const _mockUserRecord = {
    uid: "test-uid-123",
    email: "test@example.com",
    displayName: "Test User",
    photoURL: null,
  };

  const _mockAdminAuth = {
    getUserByEmail: vi.fn(async () => _mockUserRecord),
    getUser: vi.fn(async () => ({ ..._mockUserRecord, disabled: false })),
    createUser: vi.fn(async () => _mockUserRecord),
    deleteUser: vi.fn(async () => undefined),
    updateUser: vi.fn(async () => _mockUserRecord),
    createCustomToken: vi.fn(async () => "mock-custom-token"),
  };

  const _mockDocRef = {
    get: vi.fn(async () => ({
      exists: true,
      data: () => ({ linkedinSub: "linkedin-sub-123" }),
    })),
    set: vi.fn(async (_data?: unknown, _options?: unknown) => {}),
    update: vi.fn(async (_data?: unknown) => {}),
  };
  const _mockBuilderDocRef = {
    get: vi.fn(async () => ({
      exists: true,
      data: () => ({ status: "active", avatarUrl: null }),
    })),
    update: vi.fn(async (_data?: unknown) => {}),
  };
  const _mockDeletionDocRef = {
    get: vi.fn(async () => ({
      exists: false,
      data: () => undefined,
    })),
  };
  type MockTransactionSnapshot =
    | Awaited<ReturnType<typeof _mockDocRef.get>>
    | Awaited<ReturnType<typeof _mockBuilderDocRef.get>>
    | Awaited<ReturnType<typeof _mockDeletionDocRef.get>>;

  const _mockAdminDb = {
    collection: vi.fn((collectionName: string) => ({
      doc: vi.fn(() =>
        collectionName === "builders"
          ? _mockBuilderDocRef
          : collectionName === "accountDeletionOperations"
            ? _mockDeletionDocRef
            : _mockDocRef,
      ),
    })),
    runTransaction: vi.fn(
      async <Result>(
        callback: (transaction: {
          get: (
            ref:
              | typeof _mockDocRef
              | typeof _mockBuilderDocRef
              | typeof _mockDeletionDocRef,
          ) => Promise<MockTransactionSnapshot>;
          set: (
            ref: typeof _mockDocRef,
            data: unknown,
            options: unknown,
          ) => void;
          update: (
            ref: typeof _mockDocRef | typeof _mockBuilderDocRef,
            data: unknown,
          ) => void;
        }) => Promise<Result>,
      ): Promise<Result> => {
        const pending: Array<() => Promise<void>> = [];
        const result = await callback({
          get: (ref) => ref.get(),
          set: (ref, data, options) => {
            pending.push(() => ref.set(data, options));
          },
          update: (ref, data) => {
            pending.push(() => ref.update(data));
          },
        });
        for (const write of pending) {
          await write();
        }
        return result;
      },
    ),
  };

  return {
    mockAdminAuth: _mockAdminAuth,
    mockAdminDb: _mockAdminDb,
    mockUserRecord: _mockUserRecord,
    mockDocRef: _mockDocRef,
    mockBuilderDocRef: _mockBuilderDocRef,
    mockDeletionDocRef: _mockDeletionDocRef,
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
import { NextRequest } from "next/server";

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
    expect(response.headers.get("location")).toBe(
      "http://localhost:3000/signin?error=linkedin_denied",
    );
    expect(response.headers.get("location")).not.toContain("denied%20access");
  });

  it("redirects to signin when missing code", async () => {
    const request = createMockRequest({ state: "valid-state" }, "valid-state");

    const response = await GET(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain(
      "error=linkedin_missing_code",
    );
  });

  it("redirects to signin when missing state", async () => {
    const request = createMockRequest({ code: "valid-code" });

    const response = await GET(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain(
      "error=linkedin_missing_code",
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
      "error=linkedin_invalid_state",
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
      "error=linkedin_token_failed",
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
      "error=linkedin_profile_failed",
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
      "error=linkedin_unverified_email",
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
      "error=linkedin_unverified_email",
    );
    expect(mockAdminAuth.createUser).not.toHaveBeenCalled();
  });

  it("creates new user when email not found in Firebase", async () => {
    mockSuccessfulTokenExchange();
    mockAdminAuth.getUserByEmail.mockRejectedValueOnce(
      Object.assign(new Error("User not found"), {
        code: "auth/user-not-found",
      }),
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
    expect(mockDocRef.set).toHaveBeenCalledWith(
      { linkedinSub: "linkedin-sub-123" },
      { merge: true },
    );
    for (const [payload] of mockDocRef.set.mock.calls) {
      expect(payload).not.toHaveProperty("displayName");
      expect(payload).not.toHaveProperty("firstName");
      expect(payload).not.toHaveProperty("subscriptionTier");
    }
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain("/linkedin-complete");
  });

  it("carries the verified attempt's destination into completion without credentials in the URL", async () => {
    mockSuccessfulTokenExchange();
    mockAdminAuth.getUserByEmail.mockRejectedValueOnce(
      Object.assign(new Error("User not found"), {
        code: "auth/user-not-found",
      }),
    );
    const request = new NextRequest(
      "http://localhost/api/auth/linkedin/callback?code=valid-code&state=valid-state",
    );
    request.cookies.set("linkedin_oauth_state", "valid-state");
    request.cookies.set("linkedin_oauth_return", "valid-state:/app?new=1");

    const response = await GET(request);
    const location = new URL(response.headers.get("location") ?? "");

    expect(location.pathname).toBe("/linkedin-complete");
    expect(location.searchParams.get("redirect")).toBe("/app?new=1");
    expect([...location.searchParams.keys()]).toEqual(["redirect"]);
    expect(response.cookies.get("linkedin_oauth_return")?.value).toBe("");
  });

  it("removes a newly created Auth user when provider binding persistence fails", async () => {
    mockSuccessfulTokenExchange();
    mockAdminAuth.getUserByEmail.mockRejectedValueOnce(
      Object.assign(new Error("User not found"), {
        code: "auth/user-not-found",
      }),
    );
    mockDocRef.set.mockRejectedValueOnce(new Error("Firestore unavailable"));

    const response = await GET(
      createMockRequest(
        { code: "valid-code", state: "valid-state" },
        "valid-state",
      ),
    );

    expect(mockAdminAuth.deleteUser).toHaveBeenCalledWith("test-uid-123");
    expect(response.headers.get("set-cookie") ?? "").not.toContain(
      "linkedin_firebase_handoff=",
    );
    expect(response.headers.get("location")).toContain("signin?error=");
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
    expect(mockDocRef.update).toHaveBeenCalledWith({
      linkedinSub: "linkedin-sub-123",
    });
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
      "error=linkedin_email_exists",
    );
    expect(mockAdminAuth.createCustomToken).not.toHaveBeenCalled();
  });

  it("fails closed when deletion starts after the initial identity read", async () => {
    mockSuccessfulTokenExchange();
    mockDocRef.get
      .mockResolvedValueOnce({
        exists: true,
        data: () => ({ linkedinSub: "linkedin-sub-123" }),
      })
      .mockResolvedValueOnce({
        exists: true,
        data: () => ({ linkedinSub: "linkedin-sub-123" }),
      });
    mockBuilderDocRef.get.mockResolvedValueOnce({
      exists: true,
      data: () => ({ status: "deleting", avatarUrl: null }),
    });

    const response = await GET(
      createMockRequest(
        { code: "valid-code", state: "valid-state" },
        "valid-state",
      ),
    );

    expect(response.headers.get("location")).toContain("signin?error=");
    expect(response.headers.get("set-cookie") ?? "").not.toContain(
      "linkedin_firebase_handoff=",
    );
    expect(mockAdminAuth.createCustomToken).not.toHaveBeenCalled();
    expect(mockDocRef.set).not.toHaveBeenCalled();
    expect(mockBuilderDocRef.update).not.toHaveBeenCalled();
  });

  it("fails closed when a deletion operation exists despite an active Builder snapshot", async () => {
    mockSuccessfulTokenExchange();
    mockDeletionDocRef.get.mockResolvedValueOnce({
      exists: true,
      data: () => ({ uid: "test-uid-123", confirmHandle: "test" }),
    });

    const response = await GET(
      createMockRequest(
        { code: "valid-code", state: "valid-state" },
        "valid-state",
      ),
    );

    expect(response.headers.get("location")).toContain("signin?error=");
    expect(mockAdminAuth.createCustomToken).not.toHaveBeenCalled();
    expect(mockDocRef.update).not.toHaveBeenCalled();
    expect(mockBuilderDocRef.update).not.toHaveBeenCalled();
  });

  it("rechecks Firebase Auth disabled state before minting a token", async () => {
    mockSuccessfulTokenExchange();
    mockAdminAuth.getUser.mockResolvedValueOnce({
      uid: "test-uid-123",
      email: "test@example.com",
      displayName: "Test User",
      photoURL: null,
      disabled: true,
    });

    const response = await GET(
      createMockRequest(
        { code: "valid-code", state: "valid-state" },
        "valid-state",
      ),
    );

    expect(response.headers.get("location")).toContain("signin?error=");
    expect(mockAdminAuth.createCustomToken).not.toHaveBeenCalled();
    expect(mockDocRef.update).not.toHaveBeenCalled();
    expect(mockBuilderDocRef.update).not.toHaveBeenCalled();
  });

  it("does not mint a token for an existing Auth user whose Builder disappeared", async () => {
    mockSuccessfulTokenExchange();
    mockBuilderDocRef.get.mockResolvedValueOnce({
      exists: false,
      data: () => undefined,
    });

    const response = await GET(
      createMockRequest(
        { code: "valid-code", state: "valid-state" },
        "valid-state",
      ),
    );

    expect(response.headers.get("location")).toContain("signin?error=");
    expect(mockAdminAuth.createCustomToken).not.toHaveBeenCalled();
    expect(mockDocRef.set).not.toHaveBeenCalled();
  });

  it("backfills the builder avatar from LinkedIn when missing", async () => {
    mockSuccessfulTokenExchange();
    mockBuilderDocRef.get.mockResolvedValueOnce({
      exists: true,
      data: () => ({ status: "active", avatarUrl: null }),
    });

    const request = createMockRequest(
      { code: "valid-code", state: "valid-state" },
      "valid-state",
    );

    const response = await GET(request);

    expect(mockBuilderDocRef.update).toHaveBeenCalledWith({
      avatarUrl: "https://example.com/photo.jpg",
    });
    expect(response.status).toBe(307);
  });

  it("does not overwrite an existing builder avatar with LinkedIn", async () => {
    mockSuccessfulTokenExchange();
    mockBuilderDocRef.get.mockResolvedValueOnce({
      exists: true,
      data: () => ({
        status: "active",
        avatarUrl: "https://example.com/custom-avatar.jpg",
      }),
    });

    const request = createMockRequest(
      { code: "valid-code", state: "valid-state" },
      "valid-state",
    );

    const response = await GET(request);

    expect(mockBuilderDocRef.update).not.toHaveBeenCalledWith({
      avatarUrl: "https://example.com/photo.jpg",
    });
    expect(response.status).toBe(307);
  });

  it("does not persist a non-web LinkedIn picture URL", async () => {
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
            email: "test@example.com",
            email_verified: true,
            picture: "javascript:alert(1)",
          }),
        });
      }
      return Promise.reject(new Error("Unknown URL"));
    });
    mockDocRef.get.mockResolvedValueOnce({
      exists: true,
      data: () => ({ linkedinSub: "linkedin-sub-123" }),
    });

    const response = await GET(
      createMockRequest(
        { code: "valid-code", state: "valid-state" },
        "valid-state",
      ),
    );

    expect(mockDocRef.set).not.toHaveBeenCalledWith(
      { avatarUrl: "javascript:alert(1)" },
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
