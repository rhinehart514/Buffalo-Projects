import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("@/services/discoverySearchService", () => ({
  parseDiscoveryQuery: vi.fn(),
}));

import { POST } from "../route";
import { parseDiscoveryQuery } from "@/services/discoverySearchService";

function makeRequest(body: Record<string, unknown>): Request {
  return new Request("http://localhost/api/discover/parse-query", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/discover/parse-query", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("parses natural language into filters", async () => {
    vi.mocked(parseDiscoveryQuery).mockResolvedValue({
      skills: ["python"],
      graduationYear: 2027,
      evidenceTypes: ["users"],
    });

    const res = await POST(
      makeRequest({
        query: "python builders graduating 2027 with real users",
      }),
    );
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(parseDiscoveryQuery).toHaveBeenCalledWith(
      "python builders graduating 2027 with real users",
    );
    expect(data.filters).toEqual({
      skills: ["python"],
      graduationYear: 2027,
      evidenceTypes: ["users"],
    });
  });

  it("requires a query", async () => {
    const res = await POST(makeRequest({ query: " " }));
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe("query is required");
    expect(parseDiscoveryQuery).not.toHaveBeenCalled();
  });
});
