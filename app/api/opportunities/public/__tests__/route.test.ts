import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/middleware/rateLimit", () => ({
  enforceApiRateLimit: vi.fn().mockResolvedValue({ allowed: true }),
}));

vi.mock("@/services/acceleratorService", () => ({
  listOpportunities: vi.fn(),
}));

import { GET } from "../route";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { listOpportunities } from "@/services/acceleratorService";

function makeRequest(): Request {
  return new Request("http://localhost/api/opportunities/public", {
    method: "GET",
  });
}

describe("GET /api/opportunities/public", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(enforceApiRateLimit).mockResolvedValue({ allowed: true });
  });

  it("returns opportunities without auth", async () => {
    const opps = [
      { id: "opp-1", title: "Internship", active: true },
      { id: "opp-2", title: "Grant", active: true },
    ];
    vi.mocked(listOpportunities).mockResolvedValue(opps as any);

    const res = await GET(makeRequest());
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.opportunities).toEqual(opps);
    expect(vi.mocked(listOpportunities)).toHaveBeenCalledWith(true);
  });

  it("returns 429 when rate limited", async () => {
    const rateLimitResponse = new Response(
      JSON.stringify({ error: "Too many requests" }),
      { status: 429 },
    );
    vi.mocked(enforceApiRateLimit).mockResolvedValue({
      allowed: false,
      response: rateLimitResponse,
    });

    const res = await GET(makeRequest());
    expect(res.status).toBe(429);
  });

  it("returns empty array when no opportunities exist", async () => {
    vi.mocked(listOpportunities).mockResolvedValue([]);

    const res = await GET(makeRequest());
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.opportunities).toEqual([]);
  });

  it("returns 500 on service error", async () => {
    vi.mocked(listOpportunities).mockRejectedValue(
      new Error("Firestore unavailable"),
    );

    const res = await GET(makeRequest());
    const data = await res.json();

    expect(res.status).toBe(500);
    expect(data.error).toBe("Failed to fetch opportunities");
  });

  it("includes error message in development mode", async () => {
    const originalEnv = process.env["NODE_ENV"];
    process.env["NODE_ENV"] = "development";

    vi.mocked(listOpportunities).mockRejectedValue(
      new Error("Specific DB error"),
    );

    const res = await GET(makeRequest());
    const data = await res.json();

    expect(res.status).toBe(500);
    expect(data.error).toBe("Specific DB error");

    process.env["NODE_ENV"] = originalEnv;
  });
});
