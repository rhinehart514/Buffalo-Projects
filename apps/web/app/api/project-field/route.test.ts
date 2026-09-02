import { defineQueryProjection } from "@buffalo/projection-contracts";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ProjectFieldCapabilityCatalog } from "@/queries/projectFieldCandidates";

import { createProjectFieldHandler } from "./handler";
import { createProjectFieldRateLimiter } from "./rateLimit";

const NOW = "2026-08-31T18:00:00.000Z";

const capabilityCatalog: ProjectFieldCapabilityCatalog = [
  {
    moduleId: "jobs",
    recordTypes: ["jobs.opening"],
    capability: {
      id: "jobs.find-opening",
      kind: "inspect",
      label: "Resolve one published opening by its stable public detail slug.",
      effect: "read",
    },
  },
];

const buffaloNow = defineQueryProjection({
  contractVersion: "1.0.0",
  id: "public.buffalo-now",
  kind: "buffalo-now",
  version: "1.0.0",
  generatedAt: NOW,
  scope: { kind: "public" },
  evidence: [{ sourceId: "source:acme-careers", observedAt: NOW }],
  data: {
    asOf: "2026-08-31",
    activeDomains: ["jobs", "events"] as const,
    counts: { currentOpenings: 1, upcomingEvents: 0 },
    jobs: [
      {
        id: "inspection-engineer",
        title: "Inspection engineer",
        description: "Build inspection systems for a local manufacturer.",
        employer: "ACME Robotics",
        organizationId: "organization:acme",
        location: "Cheektowaga, NY",
        pay: null,
        deadline: null,
        applicationUrl: "https://example.com/jobs/inspection-engineer",
        sourceId: "source:acme-careers",
        sourceUrl: "https://example.com/jobs/inspection-engineer",
        sourceName: "ACME Careers",
        checkedAt: NOW,
        detailPath: "/jobs/inspection-engineer",
        image: null,
        employerPath: "/organizations/acme",
      },
    ],
    events: [],
  },
});

const enforceRateLimit = vi.fn().mockResolvedValue({ allowed: true });
const runner = {
  run: vi.fn(),
};

const POST = createProjectFieldHandler({
  createContextId: () => "ctx-api-test",
  enforceRateLimit,
  getCapabilityCatalog: () => capabilityCatalog,
  getBuffaloNowProjection: () => buffaloNow,
  identify: () => "ip:project-field-test",
  now: () => NOW,
  runner,
});

function request(
  body: Readonly<Record<string, string>>,
  headers: HeadersInit = {},
): Request {
  return new Request("https://buffaloprojects.com/api/project-field", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

describe("POST /api/project-field", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    runner.run.mockImplementation(async (serialized: string) => {
      const input = JSON.parse(serialized) as {
        candidates: Array<{
          id: string;
          evidence: Array<{ sourceId: string }>;
          capabilities: Array<{ id: string }>;
        }>;
      };
      const candidate = input.candidates[0];
      if (!candidate) {
        throw new Error("expected a candidate");
      }
      return {
        matches: [
          {
            candidateId: candidate.id,
            fit: "direct",
            whyItMatters: "The opening describes current inspection work.",
            evidenceSourceIds: [candidate.evidence[0]?.sourceId],
            uncertainties: [
              "An opening does not establish interest in a pilot.",
            ],
          },
        ],
        meaningfulChanges: [],
        moves: [
          {
            candidateId: candidate.id,
            capabilityId: candidate.capabilities[0]?.id,
            title: "Inspect the opening",
            rationale: "Review the current source-owned requirements.",
            impact: "medium",
            effort: "low",
            timing: "now",
            evidenceSourceIds: [candidate.evidence[0]?.sourceId],
            uncertainty: "The opening is not an invitation to propose a pilot.",
          },
        ],
      };
    });
  });

  it("returns grounded ephemeral projections and a Project Brief", async () => {
    const response = await POST(
      request({
        intent: "I am building inspection software for manufacturers.",
      }),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(response.headers.get("Pragma")).toBe("no-cache");
    expect(body).toMatchObject({
      contextId: "ctx-api-test",
      projections: {
        projectField: {
          kind: "project-field",
          scope: {
            kind: "working-context",
            contextId: "ctx-api-test",
            retention: "ephemeral",
          },
        },
        meaningfulChanges: {
          kind: "meaningful-changes",
          data: { changes: [] },
        },
        strongestMoves: {
          kind: "strongest-moves",
          data: { moves: [{ status: "recommendation" }] },
        },
        projectBrief: {
          kind: "project-brief",
          data: {
            boundary: {
              kind: "work-product",
              actions: "not-performed",
              results: "not-claimed",
            },
          },
        },
      },
      markdown: expect.stringContaining("# Buffalo Project Brief"),
    });
    expect(runner.run).toHaveBeenCalledOnce();
    expect(runner.run.mock.calls[0]?.[1]).toBe("ip:project-field-test");
    expect(JSON.parse(runner.run.mock.calls[0]?.[0] as string)).toMatchObject({
      context: {
        scope: { retention: "ephemeral" },
        summary: "I am building inspection software for manufacturers.",
      },
      candidates: [
        {
          id: "jobs.opening:inspection-engineer",
          recordType: "jobs.opening",
          payload: {
            kind: "job",
            record: { id: "inspection-engineer" },
          },
          capabilities: [{ id: "jobs.find-opening" }],
        },
      ],
      comparativeChanges: [],
    });
  });

  it("rejects unknown fields and oversized intents at the strict input boundary", async () => {
    const unknownField = await POST(
      request({ intent: "inspection software", url: "https://example.com" }),
    );
    const oversizedIntent = await POST(request({ intent: "x".repeat(2_001) }));

    expect(unknownField.status).toBe(400);
    await expect(unknownField.json()).resolves.toEqual({
      error: {
        code: "INVALID_REQUEST",
        message:
          "Request must contain only an intent between 1 and 2000 characters",
      },
    });
    expect(oversizedIntent.status).toBe(400);
    expect(runner.run).not.toHaveBeenCalled();
  });

  it("rejects an oversized body before parsing or invoking the model", async () => {
    const response = await POST(
      request({ intent: "inspection software" }, { "Content-Length": "4097" }),
    );

    expect(response.status).toBe(413);
    await expect(response.json()).resolves.toEqual({
      error: {
        code: "REQUEST_TOO_LARGE",
        message: "Project Field request is too large",
      },
    });
    expect(enforceRateLimit).not.toHaveBeenCalled();
    expect(runner.run).not.toHaveBeenCalled();
  });

  it("enforces the body limit when content-length is absent", async () => {
    const response = await POST(
      request({ intent: "inspection software", padding: "x".repeat(4_097) }),
    );

    expect(response.status).toBe(413);
    expect(enforceRateLimit).toHaveBeenCalledOnce();
    expect(runner.run).not.toHaveBeenCalled();
  });

  it("passes through rate-limit status while preserving private response headers", async () => {
    enforceRateLimit.mockResolvedValueOnce({
      allowed: false,
      response: Response.json(
        { error: { code: "RATE_LIMITED", message: "Too many requests" } },
        { status: 429, headers: { "Retry-After": "60" } },
      ),
    });

    const response = await POST(request({ intent: "inspection software" }));

    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("60");
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(runner.run).not.toHaveBeenCalled();
  });

  it("redacts model failures behind a stable structured error", async () => {
    runner.run.mockRejectedValueOnce(
      new Error("provider failed with secret-key-material"),
    );

    const response = await POST(
      request({ intent: "inspection software for manufacturers" }),
    );
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body).toEqual({
      error: {
        code: "PROJECT_FIELD_UNAVAILABLE",
        message: "Project Field is temporarily unavailable",
      },
    });
    expect(JSON.stringify(body)).not.toContain("secret-key-material");
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("returns grounded empty projections without spending a model call when nothing qualifies", async () => {
    const response = await POST(
      request({ intent: "quantum submarine archaeology" }),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.projections.projectField.data.matches).toEqual([]);
    expect(body.projections.meaningfulChanges.data.changes).toEqual([]);
    expect(body.projections.strongestMoves.data.moves).toEqual([]);
    expect(runner.run).not.toHaveBeenCalled();
  });

  it("sends at most 24 admitted candidates to the model", async () => {
    const jobs = Array.from({ length: 30 }, (_, index) => ({
      ...buffaloNow.data.jobs[0]!,
      id: `inspection-engineer-${index}`,
      title: `Inspection engineer ${index}`,
      detailPath: `/jobs/inspection-engineer-${index}`,
    }));
    const projection = defineQueryProjection({
      ...buffaloNow,
      data: {
        ...buffaloNow.data,
        counts: { currentOpenings: jobs.length, upcomingEvents: 0 },
        jobs,
      },
    });
    const boundedRunner = {
      run: vi.fn().mockResolvedValue({
        matches: [],
        meaningfulChanges: [],
        moves: [],
      }),
    };
    const boundedPost = createProjectFieldHandler({
      createContextId: () => "ctx-bounded-test",
      enforceRateLimit,
      getCapabilityCatalog: () => capabilityCatalog,
      getBuffaloNowProjection: () => projection,
      identify: () => "ip:bounded-test",
      now: () => NOW,
      runner: boundedRunner,
    });

    const response = await boundedPost(
      request({ intent: "inspection software for manufacturers" }),
    );
    const modelInput = JSON.parse(
      boundedRunner.run.mock.calls[0]?.[0] as string,
    ) as { candidates: Array<{ id: string }> };

    expect(response.status).toBe(200);
    expect(modelInput.candidates).toHaveLength(24);
  });
});

describe("POST /api/project-field production rate limits", () => {
  const enforceBudget = vi.fn();
  const enforceGeneric = vi.fn().mockResolvedValue({ allowed: true });
  const identify = vi.fn().mockReturnValue("ip:route-test");
  const enforceProductionRateLimit = createProjectFieldRateLimiter({
    enforceBudget,
    enforceGeneric,
    identify,
  });

  beforeEach(() => {
    vi.clearAllMocks();
    enforceGeneric.mockResolvedValue({ allowed: true });
    identify.mockReturnValue("ip:route-test");
  });

  it("uses the locally bounded hourly paid-model budget", async () => {
    enforceBudget.mockResolvedValueOnce(
      Response.json({ error: "Too many requests" }, { status: 429 }),
    );

    const result = await enforceProductionRateLimit(
      request({ intent: "inspection software" }),
    );

    expect(result.response?.status).toBe(429);
    expect(enforceBudget).toHaveBeenCalledWith(
      "api.map-search-public",
      "ip:route-test",
    );
  });

  it("uses the locally bounded daily paid-model budget", async () => {
    enforceBudget
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(
        Response.json({ error: "Daily budget exhausted" }, { status: 429 }),
      );

    const result = await enforceProductionRateLimit(
      request({ intent: "inspection software" }),
    );

    expect(result.response?.status).toBe(429);
    expect(enforceBudget).toHaveBeenNthCalledWith(
      2,
      "api.map-search-ai-day",
      "ip:route-test",
    );
  });
});
