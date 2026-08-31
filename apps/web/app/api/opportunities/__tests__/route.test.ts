// oxlint-disable anti-slop/no-module-mocking -- route tests isolate auth and supply boundaries.
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  verifyAuth,
  verifyApiKey,
  getBuilder,
  getBuilderProjects,
  getWorkEntries,
  deriveBuilderContext,
  deriveAgentRecordSignal,
  eventMatchContext,
  matchTargetsFromSource,
  buildAgentMatchPacket,
  validateAgentAssessments,
} = vi.hoisted(() => ({
  verifyAuth: vi.fn(),
  verifyApiKey: vi.fn(),
  getBuilder: vi.fn(),
  getBuilderProjects: vi.fn(),
  getWorkEntries: vi.fn(),
  deriveBuilderContext: vi.fn(),
  deriveAgentRecordSignal: vi.fn(),
  eventMatchContext: vi.fn(),
  matchTargetsFromSource: vi.fn(),
  buildAgentMatchPacket: vi.fn(),
  validateAgentAssessments: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ verifyAuth }));
vi.mock("@/lib/apiKeyAuth", () => ({ verifyApiKey }));
vi.mock("@/services/domainService", () => ({ getBuilder, getBuilderProjects }));
vi.mock("@/services/workEntryService", () => ({ getWorkEntries }));
vi.mock("@/data/buffalo-opportunities", () => ({
  CuratedOpportunitySource: { id: "test-source" },
}));
vi.mock("@/lib/targets", () => ({
  buildAgentMatchPacket,
  deriveAgentRecordSignal,
  deriveBuilderContext,
  eventMatchContext,
  matchTargetsFromSource,
  validateAgentAssessments,
}));
vi.mock("@/utils/logger", () => ({
  logger: { error: vi.fn() },
}));

import { GET, POST } from "../route";

const match = {
  opportunity: {
    id: "opp-1",
    name: "Buffalo Build Room",
    sourceUrl: "https://source.example/opportunity",
  },
  why: ["Technical work"],
};

function request(path: string, init?: RequestInit): Request {
  return new Request(`https://buffaloprojects.com${path}`, init);
}

describe("/api/opportunities", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    verifyAuth.mockResolvedValue(null);
    verifyApiKey.mockResolvedValue(null);
    getBuilder.mockResolvedValue({ uid: "builder-1", tags: ["technical"] });
    getBuilderProjects.mockResolvedValue([]);
    getWorkEntries.mockResolvedValue([]);
    deriveBuilderContext.mockReturnValue({ tags: ["technical"] });
    deriveAgentRecordSignal.mockReturnValue({ tags: ["technical"] });
    eventMatchContext.mockReturnValue({ tags: ["founder"] });
    matchTargetsFromSource.mockResolvedValue([match]);
    buildAgentMatchPacket.mockResolvedValue({
      record: { tags: ["technical"] },
      opportunities: [match.opportunity],
    });
    validateAgentAssessments.mockResolvedValue({
      matches: [match],
      rejected: [],
    });
  });

  it("matches an unauthenticated request from explicit inputs without exposing builder data", async () => {
    const response = await GET(
      request(
        "/api/opportunities?tags=technical,%20founder&stage=early-founder&geography=wny-local&limit=2",
      ),
    );
    // SAFETY: this route always returns a matches array for a successful GET.
    const body = (await response.json()) as { matches: unknown[] };

    expect(response.status).toBe(200);
    expect(body).toEqual({ matches: [match] });
    expect(matchTargetsFromSource).toHaveBeenCalledWith(
      {
        tags: ["technical", "founder"],
        stage: "early-founder",
        geography: "wny-local",
      },
      expect.objectContaining({ limit: 2, source: { id: "test-source" } }),
    );
    expect(verifyApiKey).toHaveBeenCalled();
    expect(getBuilder).not.toHaveBeenCalled();
    expect(JSON.stringify(body)).not.toContain("builder-1");
  });

  it("builds the authenticated inbox from the caller's own builder and projects", async () => {
    verifyAuth.mockResolvedValue({ uid: "builder-1" });
    getBuilder.mockResolvedValue({ uid: "builder-1", tags: ["technical"] });
    getBuilderProjects.mockResolvedValue([
      { id: "private-project", title: "Private" },
    ]);

    const response = await GET(request("/api/opportunities?limit=5"));

    expect(response.status).toBe(200);
    expect(deriveBuilderContext).toHaveBeenCalledWith(
      { uid: "builder-1", tags: ["technical"] },
      [{ id: "private-project", title: "Private" }],
    );
    expect(matchTargetsFromSource).toHaveBeenCalledWith(
      { tags: ["technical"] },
      expect.objectContaining({ limit: 5 }),
    );
    expect(verifyApiKey).not.toHaveBeenCalled();
  });

  it("hands authenticated builders a rich agent packet and recent work only to their own agent view", async () => {
    verifyAuth.mockResolvedValue({ uid: "builder-1" });
    const entries = [
      {
        title: "Shipped feature",
        annotation: "Private note",
        githubData: { repoUrl: "https://github.com/example/repo" },
      },
    ];
    getWorkEntries.mockResolvedValue(entries);

    const response = await GET(
      request("/api/opportunities?view=agent&limit=3"),
    );
    expect(response.status).toBe(200);
    expect(getWorkEntries).toHaveBeenCalledWith("builder-1", { limit: 15 });
    expect(deriveAgentRecordSignal).toHaveBeenCalledWith(
      { uid: "builder-1", tags: ["technical"] },
      [],
      [
        {
          title: "Shipped feature",
          note: "Private note",
          sourceUrl: "https://github.com/example/repo",
        },
      ],
    );
    expect(buildAgentMatchPacket).toHaveBeenCalledWith(
      { tags: ["technical"] },
      expect.objectContaining({ limit: 3 }),
    );
  });

  it("supports API-key authentication and degrades a missing builder to an empty inbox", async () => {
    verifyApiKey.mockResolvedValue({
      uid: "builder-1",
      email: "builder@example.com",
    });
    getBuilder.mockResolvedValue(null);

    const response = await GET(request("/api/opportunities"));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ matches: [] });
    expect(matchTargetsFromSource).not.toHaveBeenCalled();
  });

  it("matches a known event and returns no results for an unknown event", async () => {
    const known = await GET(request("/api/opportunities?eventId=founder-room"));
    expect(known.status).toBe(200);
    expect(eventMatchContext).toHaveBeenCalledWith("founder-room");
    expect(matchTargetsFromSource).toHaveBeenCalled();

    eventMatchContext.mockReturnValueOnce(null);
    const unknown = await GET(request("/api/opportunities?eventId=missing"));
    expect(unknown.status).toBe(200);
    expect(await unknown.json()).toEqual({ matches: [] });
  });

  it("requires authentication for agent write-back and rejects malformed assessments", async () => {
    const unauthorized = await POST(
      request("/api/opportunities", {
        method: "POST",
        body: JSON.stringify({ assessments: [] }),
      }),
    );
    expect(unauthorized.status).toBe(401);

    verifyAuth.mockResolvedValue({ uid: "builder-1" });
    const malformed = await POST(
      request("/api/opportunities", {
        method: "POST",
        body: JSON.stringify({ assessments: "not-an-array" }),
      }),
    );
    expect(malformed.status).toBe(200);
    expect(await malformed.json()).toEqual({ matches: [], rejected: [] });
    expect(validateAgentAssessments).not.toHaveBeenCalled();

    const invalidJson = await POST(
      request("/api/opportunities", {
        method: "POST",
        body: "not-json",
      }),
    );
    expect(invalidJson.status).toBe(400);
    expect(await invalidJson.json()).toEqual({ error: "Invalid JSON" });
  });

  it("filters invalid assessment shapes before validating the surviving IDs", async () => {
    verifyAuth.mockResolvedValue({ uid: "builder-1" });

    const response = await POST(
      request("/api/opportunities", {
        method: "POST",
        body: JSON.stringify({
          assessments: [
            null,
            { opportunityId: "" },
            {
              opportunityId: "opp-1",
              fit: "strong",
              why: ["Good fit", 42],
              caveat: "Check deadline",
            },
            { opportunityId: "opp-2", fit: "invented", why: "not-an-array" },
          ],
        }),
      }),
    );

    expect(response.status).toBe(200);
    expect(validateAgentAssessments).toHaveBeenCalledWith(
      [
        {
          opportunityId: "opp-1",
          fit: "strong",
          why: ["Good fit"],
          caveat: "Check deadline",
        },
        { opportunityId: "opp-2", why: [] },
      ],
      expect.objectContaining({ source: { id: "test-source" } }),
    );
  });

  it("returns a safe error when the matching source unexpectedly fails", async () => {
    matchTargetsFromSource.mockRejectedValueOnce(
      new Error("source unavailable"),
    );

    const response = await GET(request("/api/opportunities?tags=technical"));
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Failed to match targets" });
  });
});
