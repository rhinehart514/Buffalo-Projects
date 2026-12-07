import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/http/adminAuth", () => ({ verifyAdmin: vi.fn() }));

import { verifyAdmin } from "@/lib/http/adminAuth";
import * as builderService from "@/builders/service";
import type { Builder } from "@/domain/builderContract";
import { GET } from "../../admin/builders/route";

const mockAdmin: NonNullable<Awaited<ReturnType<typeof verifyAdmin>>> = {
  aud: "test-project",
  auth_time: 0,
  email: "admin@test.com",
  exp: 1,
  firebase: { identities: {}, sign_in_provider: "password" },
  iat: 0,
  iss: "https://securetoken.google.com/test-project",
  sub: "admin-1",
  uid: "admin-1",
};

const mockBuilder: Builder = {
  createdAt: new Date(0),
  email: "alice@example.com",
  handle: "alice",
  lastActiveAt: new Date(0),
  mode: "solo",
  name: "Alice",
  privacy: "private",
  role: "builder",
  tags: [],
  track: "builder",
  uid: "b-1",
};

function request(): Request {
  return new Request("http://localhost/api/admin/builders", {
    headers: { Authorization: "Bearer mock-token" },
  });
}

describe("GET /api/admin/builders", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => vi.restoreAllMocks());

  it("requires admin authority", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(null);
    expect((await GET(request())).status).toBe(401);
  });

  it("returns the deliberate account-operations projection", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin);
    vi.spyOn(builderService, "listBuildersForAdmin").mockResolvedValue({
      builders: [
        { ...mockBuilder, apiKeyHash: "private-hash", shareToken: "secret" },
      ],
      skipped: 0,
    });

    const response = await GET(request());
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data).toEqual([
      {
        uid: "b-1",
        name: "Alice",
        handle: "alice",
        email: "alice@example.com",
        track: "builder",
        role: "builder",
        mode: "solo",
        tags: [],
        privacy: "private",
        createdAt: "1970-01-01T00:00:00.000Z",
        lastActiveAt: "1970-01-01T00:00:00.000Z",
      },
    ]);
    expect(JSON.stringify(data)).not.toContain("private-hash");
    expect(JSON.stringify(data)).not.toContain("secret");
  });

  it("returns a bounded failure when persistence fails", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin);
    vi.spyOn(builderService, "listBuildersForAdmin").mockRejectedValue(
      new Error("DB error"),
    );

    const response = await GET(request());
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Failed to list builders" });
  });
});
