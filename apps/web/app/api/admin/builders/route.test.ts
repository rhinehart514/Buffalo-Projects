import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/builders/service", () => ({
  listBuildersForAdmin: vi.fn(),
}));

import { listBuildersForAdmin } from "@/builders/service";
import { signInAsAdmin } from "@/test/adminNetworkFixture";
import { GET } from "./route";

const secretBearingBuilder = {
  uid: "builder-1",
  name: "Alice",
  handle: "alice",
  email: "alice@example.com",
  track: "builder" as const,
  role: "builder" as const,
  mode: "solo" as const,
  status: "active" as const,
  tags: ["typescript"],
  oneLiner: "Building useful things",
  privacy: "public" as const,
  showInDirectory: true,
  logVisible: true,
  openTo: ["collab" as const],
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  lastActiveAt: new Date("2026-01-02T00:00:00.000Z"),
  githubAccessToken: "GITHUB_SECRET_SENTINEL",
  apiKeyHash: "API_KEY_HASH_SENTINEL",
  linearAccessToken: "LINEAR_SECRET_SENTINEL",
  linearWebhookSecret: "LINEAR_WEBHOOK_SENTINEL",
  googleCalendarRefreshToken: "GOOGLE_SECRET_SENTINEL",
  shareToken: "PROFILE_SHARE_TOKEN_SENTINEL",
};

describe("/api/admin/builders", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    signInAsAdmin();
  });

  it("returns only the operational Builder projection", async () => {
    vi.mocked(listBuildersForAdmin).mockResolvedValue({
      builders: [secretBearingBuilder],
      skipped: 0,
    });

    const response = await GET(
      new Request("https://example.com/api/admin/builders", {
        headers: { Authorization: "Bearer admin-token" },
      }),
    );
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload).toEqual([
      {
        uid: "builder-1",
        name: "Alice",
        handle: "alice",
        email: "alice@example.com",
        track: "builder",
        role: "builder",
        mode: "solo",
        status: "active",
        tags: ["typescript"],
        oneLiner: "Building useful things",
        privacy: "public",
        showInDirectory: true,
        logVisible: true,
        openTo: ["collab"],
        createdAt: "2026-01-01T00:00:00.000Z",
        lastActiveAt: "2026-01-02T00:00:00.000Z",
      },
    ]);
    expect(JSON.stringify(payload)).not.toContain("SECRET_SENTINEL");
    expect(JSON.stringify(payload)).not.toContain("API_KEY_HASH_SENTINEL");
    expect(JSON.stringify(payload)).not.toContain(
      "PROFILE_SHARE_TOKEN_SENTINEL",
    );
  });

  it("lists the readable builders and says how many it skipped", async () => {
    vi.mocked(listBuildersForAdmin).mockResolvedValue({
      builders: [secretBearingBuilder],
      skipped: 2,
    });

    const response = await GET(
      new Request("https://example.com/api/admin/builders", {
        headers: { Authorization: "Bearer admin-token" },
      }),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("x-skipped-records")).toBe("2");
    expect(await response.json()).toHaveLength(1);
  });
});
