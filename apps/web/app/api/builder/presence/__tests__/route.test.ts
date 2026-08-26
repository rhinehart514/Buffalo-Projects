import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockVerifyAuth, mockPresenceBusEnabled, mockReadAgentWritesSince } =
  vi.hoisted(() => ({
    mockVerifyAuth: vi.fn(),
    mockPresenceBusEnabled: vi.fn(),
    mockReadAgentWritesSince: vi.fn(),
  }));

vi.mock("@/lib/auth", () => ({ verifyAuth: mockVerifyAuth }));
vi.mock("@/lib/presenceBus", () => ({
  presenceBusEnabled: mockPresenceBusEnabled,
  readAgentWritesSince: mockReadAgentWritesSince,
}));
vi.mock("@/utils/logger", () => ({ logger: { error: vi.fn() } }));

import { GET, POST } from "../route";

describe("/api/builder/presence", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("SESSION_SECRET", "presence-test-secret");
    mockVerifyAuth.mockResolvedValue({ uid: "builder-1" });
    mockPresenceBusEnabled.mockReturnValue(false);
    mockReadAgentWritesSince.mockResolvedValue([]);
  });

  it("exchanges the Firebase header for a short-lived HttpOnly cookie", async () => {
    const response = await POST(
      new Request("https://buffaloprojects.com/api/builder/presence", {
        method: "POST",
        headers: { Authorization: "Bearer firebase-token" },
      }),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("set-cookie")).toMatch(
      /buffalo-presence=.*Path=\/api\/builder\/presence; Max-Age=300; HttpOnly; SameSite=Strict/,
    );
  });

  it("authenticates the stream from the signed cookie and rejects URL tokens", async () => {
    const handoff = await POST(
      new Request("https://buffaloprojects.com/api/builder/presence", {
        method: "POST",
      }),
    );
    const cookie = handoff.headers.get("set-cookie")?.split(";", 1)[0];
    expect(cookie).toBeTruthy();

    const stream = await GET(
      new Request("https://buffaloprojects.com/api/builder/presence", {
        headers: { cookie: cookie ?? "" },
      }),
    );
    expect(stream.status).toBe(200);
    expect(stream.headers.get("content-type")).toContain("text/event-stream");

    const queryToken = await GET(
      new Request(
        "https://buffaloprojects.com/api/builder/presence?token=firebase-token",
      ),
    );
    expect(queryToken.status).toBe(401);
  });

  it("rejects tampered presence cookies", async () => {
    const response = await GET(
      new Request("https://buffaloprojects.com/api/builder/presence", {
        headers: { cookie: "buffalo-presence=not-a-valid-cookie" },
      }),
    );

    expect(response.status).toBe(401);
  });
});
