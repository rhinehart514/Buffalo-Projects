import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as builderService from "@/builders/service";
import type { Builder } from "@/domain/builderContract";
import { signInAsAdmin } from "@/test/adminNetworkFixture";
import { GET } from "../../admin/builders/route";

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

function request(token: string | null = "admin-token"): Request {
  return new Request("http://localhost/api/admin/builders", {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
}

describe("GET /api/admin/builders", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    signInAsAdmin();
  });
  afterEach(() => vi.restoreAllMocks());

  it("requires admin authority", async () => {
    expect((await GET(request(null))).status).toBe(401);
  });

  it("returns the deliberate account-operations projection", async () => {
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
    vi.spyOn(builderService, "listBuildersForAdmin").mockRejectedValue(
      new Error("DB error"),
    );

    const response = await GET(request());
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Failed to list builders" });
  });
});
