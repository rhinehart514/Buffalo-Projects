import { defineQueryProjection } from "@buffalo/projection-contracts";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ProjectFieldCapabilityCatalog } from "@/queries/projectFieldCandidates";
import type { JevRunner } from "@/services/jev";
import { FIT_CHOICES } from "@/services/projectFieldInterpreter";
import { choiceAnswer, fakeJev, scoreAnswer } from "@/test/fakeJev";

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
/** Jev rates every candidate a direct, medium-impact match. */
const jev = fakeJev(() => ({
  fit: choiceAnswer(FIT_CHOICES, "direct"),
  impact: scoreAnswer(1),
  effort: scoreAnswer(0.2),
}));

const POST = createProjectFieldHandler({
  createContextId: () => "ctx-api-test",
  enforceRateLimit,
  getCapabilityCatalog: () => capabilityCatalog,
  getBuffaloNowProjection: () => buffaloNow,
  now: () => NOW,
  jev: jev.run,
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
    expect(body.projections.projectField.data.matches).toMatchObject([
      { candidate: { id: "jobs.opening:inspection-engineer" }, fit: "direct" },
    ]);
    // One Jev decision per admitted candidate; it sees the work and the record.
    expect(jev.calls).toHaveBeenCalledOnce();
    expect(jev.calls.mock.calls[0]?.[0].state).toMatchObject({
      work: "I am building inspection software for manufacturers.",
      record: { kind: "job opening", name: "Inspection engineer" },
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
    expect(jev.calls).not.toHaveBeenCalled();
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
    expect(jev.calls).not.toHaveBeenCalled();
  });

  it("enforces the body limit when content-length is absent", async () => {
    const response = await POST(
      request({ intent: "inspection software", padding: "x".repeat(4_097) }),
    );

    expect(response.status).toBe(413);
    expect(enforceRateLimit).toHaveBeenCalledOnce();
    expect(jev.calls).not.toHaveBeenCalled();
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
    expect(jev.calls).not.toHaveBeenCalled();
  });

  it("redacts model failures behind a stable structured error", async () => {
    jev.calls.mockRejectedValueOnce(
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
    expect(jev.calls).not.toHaveBeenCalled();
  });

  it("answers 503 when Jev is not configured and a candidate qualifies", async () => {
    const unconfigured = createProjectFieldHandler({
      createContextId: () => "ctx-no-jev",
      enforceRateLimit,
      getCapabilityCatalog: () => capabilityCatalog,
      getBuffaloNowProjection: () => buffaloNow,
      now: () => NOW,
      jev: null,
    });

    const response = await unconfigured(
      request({ intent: "inspection software for manufacturers" }),
    );

    expect(response.status).toBe(503);
  });

  it("sends at most 24 admitted candidates to Jev", async () => {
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
    const boundedPost = createProjectFieldHandler({
      createContextId: () => "ctx-bounded-test",
      enforceRateLimit,
      getCapabilityCatalog: () => capabilityCatalog,
      getBuffaloNowProjection: () => projection,
      now: () => NOW,
      jev: jev.run,
    });

    const response = await boundedPost(
      request({ intent: "inspection software for manufacturers" }),
    );

    expect(response.status).toBe(200);
    expect(jev.calls).toHaveBeenCalledTimes(24);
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

  it("refuses with a clear 429 once the shared daily budget is spent", async () => {
    enforceBudget
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(
        Response.json(
          { error: "Too many requests" },
          { status: 429, headers: { "Retry-After": "3600" } },
        ),
      );

    const result = await enforceProductionRateLimit(
      request({ intent: "inspection software" }),
    );

    expect(enforceBudget).toHaveBeenNthCalledWith(
      3,
      "api.project-field-global-day",
      "global",
    );
    expect(result.allowed).toBe(false);
    expect(result.response?.status).toBe(429);
    expect(result.response?.headers.get("Retry-After")).toBe("3600");
    await expect(result.response?.json()).resolves.toMatchObject({
      error: { code: "AI_DAILY_BUDGET_EXHAUSTED" },
    });
  });
});

describe("POST /api/project-field deadline", () => {
  it("passes one abort deadline to every Jev call and stops at it", async () => {
    const signals: (AbortSignal | undefined)[] = [];
    const slow = vi.fn(
      (_request: unknown, options?: { signal?: AbortSignal }) =>
        new Promise<never>((_resolve, reject) => {
          signals.push(options?.signal);
          options?.signal?.addEventListener("abort", () =>
            reject(new Error("aborted")),
          );
        }),
    );
    const deadlinePost = createProjectFieldHandler({
      createContextId: () => "ctx-deadline",
      enforceRateLimit: async () => ({ allowed: true }),
      getCapabilityCatalog: () => capabilityCatalog,
      getBuffaloNowProjection: () => buffaloNow,
      now: () => NOW,
      // SAFETY: the fake never resolves, so its result type is irrelevant.
      jev: slow as unknown as JevRunner,
      deadlineMs: 20,
    });

    const response = await deadlinePost(
      request({ intent: "inspection software for manufacturers" }),
    );

    expect(response.status).toBe(503);
    expect(slow).toHaveBeenCalled();
    expect(signals.every((signal) => signal?.aborted)).toBe(true);
  });
});
