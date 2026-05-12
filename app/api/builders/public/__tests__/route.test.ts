import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/middleware/rateLimit", () => ({
  enforceApiRateLimit: vi.fn().mockResolvedValue({ allowed: true }),
}));

vi.mock("@/services/acceleratorService", () => ({
  getBuilderProjects: vi.fn().mockResolvedValue([]),
  getVouchesForBuilder: vi.fn().mockResolvedValue([]),
  listPublicBuilders: vi.fn(),
}));

vi.mock("@/services/workEntryService", () => ({
  getWorkEntries: vi.fn().mockResolvedValue([]),
}));

import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { listPublicBuilders } from "@/services/acceleratorService";
import { GET } from "../route";

function makeGetRequest(): Request {
  return new Request("http://localhost/api/builders/public", {
    method: "GET",
  });
}

describe("GET /api/builders/public", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(enforceApiRateLimit).mockResolvedValue({ allowed: true } as any);
  });

  it("returns rate limit response when rate limited", async () => {
    const rateLimitResponse = new Response(
      JSON.stringify({ error: "Rate limited" }),
      { status: 429 },
    );
    vi.mocked(enforceApiRateLimit).mockResolvedValue({
      allowed: false,
      response: rateLimitResponse,
    } as any);

    const res = await GET(makeGetRequest());
    expect(res.status).toBe(429);
  });

  it("returns public builder data with only safe fields", async () => {
    vi.mocked(listPublicBuilders).mockResolvedValue([
      {
        uid: "u1",
        handle: "alice",
        name: "Alice",
        email: "alice@test.com",
        oneLiner: "Building AI tools",
        track: "builder",
        tags: ["ai"],
        avatarUrl: "https://img.com/alice.jpg",
        mode: "cohort",
        secretField: "should-not-appear",
      },
      {
        uid: "u2",
        handle: "bob",
        name: "Bob",
        email: "bob@test.com",
        oneLiner: "Shipping fast",
        track: "operator",
        tags: [],
        mode: "solo",
      },
    ] as any);

    const res = await GET(makeGetRequest());
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.builders).toHaveLength(2);
    expect(data.count).toBe(2);

    // Verify only safe fields are returned
    expect(data.builders[0]).toEqual({
      handle: "alice",
      name: "Alice",
      oneLiner: "Building AI tools",
      track: "builder",
      tags: ["ai"],
      avatarUrl: "https://img.com/alice.jpg",
      mode: "cohort",
      proofVisibility: {
        handle: "alice",
        name: "Alice",
        oneLiner: "Building AI tools",
        avatarUrl: "https://img.com/alice.jpg",
        projectCount: 0,
        updateCount: 0,
        vouchCount: 0,
        readinessLabel: "Getting started",
        featuredReason: "Add one project to become visible",
      },
    });
    expect(data.builders[0].uid).toBeUndefined();
    expect(data.builders[0].email).toBeUndefined();
    expect(data.builders[0].secretField).toBeUndefined();

    // Verify null avatarUrl
    expect(data.builders[1].avatarUrl).toBeNull();
  });

  it("returns empty list when no builders", async () => {
    vi.mocked(listPublicBuilders).mockResolvedValue([]);

    const res = await GET(makeGetRequest());
    const data = await res.json();

    expect(data.builders).toEqual([]);
    expect(data.count).toBe(0);
  });

  it("returns 500 when service throws", async () => {
    vi.mocked(listPublicBuilders).mockRejectedValue(new Error("DB error"));

    const res = await GET(makeGetRequest());
    expect(res.status).toBe(500);
    expect((await res.json()).error).toBe("Failed to fetch builders");
  });
});
