import { describe, expect, it, vi } from "vitest";

import {
  createJobReportHandler,
  reportRequestChannel,
  type JobReportHandlerDependencies,
} from "./http";
import { submitJobReport } from "./submit";
import { isTrustedSiteOrigin as isTrustedReportOrigin } from "@/lib/http/origin";
import { JobReportInputSchema, type JobReportRecord } from "./schema";
import { hashReporter } from "./store";

const SITE = "https://buffaloprojects.com";

function setup(overrides: Partial<JobReportHandlerDependencies> = {}) {
  const saved: JobReportRecord[] = [];
  const deps: JobReportHandlerDependencies = {
    channel: () => "web",
    identify: () => "ip:203.0.113.9",
    limit: vi.fn(async () => null),
    findJob: (jobId) =>
      jobId === "known-job" || jobId === "source-1:42"
        ? {
            slug: "known-job",
            recordId: "source-1:42",
            employer: "ACV Auctions",
            sourceId: "source-1",
            sourceOrganization: "43North",
          }
        : null,
    save: vi.fn(async (record: JobReportRecord) => {
      saved.push(record);
    }),
    salt: () => "test-salt",
    now: () => new Date("2026-10-16T14:00:00.000Z"),
    ...overrides,
  };
  return { POST: createJobReportHandler(deps), deps, saved };
}

const postText = (text: string) =>
  new Request(`${SITE}/api/jobs/reports`, {
    method: "POST",
    headers: { origin: SITE, "content-type": "application/json" },
    body: text,
  });

interface ReportBody {
  jobId: string;
  reason: string;
  note?: string;
  website?: string;
}

const post = (body: ReportBody) => postText(JSON.stringify(body));

describe("POST /api/jobs/reports", () => {
  it("stores a report with server-resolved employer and a hashed reporter", async () => {
    const { POST, saved } = setup();
    const response = await POST(
      post({ jobId: "known-job", reason: "wrong-pay", note: " Pay is $18 " }),
    );
    expect(response.status).toBe(201);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("set-cookie")).toBeNull();
    await expect(response.json()).resolves.toEqual({ status: "received" });
    expect(saved).toEqual([
      {
        jobId: "known-job",
        jobRecordId: "source-1:42",
        employer: "ACV Auctions",
        sourceId: "source-1",
        sourceOrganization: "43North",
        reason: "wrong-pay",
        note: "Pay is $18",
        createdAt: "2026-10-16T14:00:00.000Z",
        ipHash: hashReporter("ip:203.0.113.9", "test-salt"),
        channel: "web",
      },
    ]);
    expect(JSON.stringify(saved)).not.toContain("203.0.113.9");
  });

  it("rejects an unknown reason", async () => {
    const { POST, saved } = setup();
    const response = await POST(post({ jobId: "known-job", reason: "spam" }));
    expect(response.status).toBe(400);
    expect(saved).toHaveLength(0);
  });

  it("rejects a note longer than 500 characters", async () => {
    const { POST, saved } = setup();
    const response = await POST(
      post({ jobId: "known-job", reason: "other", note: "x".repeat(501) }),
    );
    expect(response.status).toBe(400);
    expect(saved).toHaveLength(0);
  });

  it("rejects malformed JSON", async () => {
    const { POST } = setup();
    expect((await POST(postText("{not json"))).status).toBe(400);
  });

  it("returns 404 for a job that is not in the published snapshot", async () => {
    const { POST, saved } = setup();
    const response = await POST(post({ jobId: "made-up", reason: "closed" }));
    expect(response.status).toBe(404);
    expect(saved).toHaveLength(0);
  });

  it("answers a filled honeypot like a person but stores nothing", async () => {
    const { POST, saved } = setup();
    const response = await POST(
      post({ jobId: "known-job", reason: "closed", website: "http://spam" }),
    );
    expect(response.status).toBe(201);
    expect(saved).toHaveLength(0);
  });

  it("returns the limiter response when the caller is over budget", async () => {
    const limited = Response.json({ code: "RATE_LIMITED" }, { status: 429 });
    const { POST, saved, deps } = setup({ limit: vi.fn(async () => limited) });
    const response = await POST(post({ jobId: "known-job", reason: "closed" }));
    expect(response.status).toBe(429);
    expect(deps.limit).toHaveBeenCalledWith("ip:203.0.113.9");
    expect(saved).toHaveLength(0);
  });

  it("accepts a script's JSON post by record id and stores the page slug", async () => {
    const { POST, saved } = setup({ channel: () => "api" });
    const response = await POST(
      new Request(`${SITE}/api/jobs/reports`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jobId: "source-1:42", reason: "closed" }),
      }),
    );
    expect(response.status).toBe(201);
    expect(saved).toMatchObject([
      { jobId: "known-job", jobRecordId: "source-1:42", channel: "api" },
    ]);
  });

  it("refuses cross-site posts", async () => {
    const { POST, saved } = setup({ channel: () => null });
    expect(
      (await POST(post({ jobId: "known-job", reason: "closed" }))).status,
    ).toBe(403);
    expect(saved).toHaveLength(0);
  });

  it("returns 503 when storage fails", async () => {
    const { POST } = setup({
      save: vi.fn(async () => {
        throw new Error("down");
      }),
    });
    expect(
      (await POST(post({ jobId: "known-job", reason: "closed" }))).status,
    ).toBe(503);
  });
});

describe("reportRequestChannel", () => {
  const request = (origin: string | null, url = `${SITE}/api/jobs/reports`) =>
    new Request(url, {
      method: "POST",
      headers: origin ? { origin } : {},
    });

  it("treats the site origin as web, no origin as an API client, and refuses others", () => {
    expect(reportRequestChannel(request(SITE), SITE, true)).toBe("web");
    expect(reportRequestChannel(request(null), SITE, true)).toBe("api");
    expect(
      reportRequestChannel(request("https://evil.example"), SITE, true),
    ).toBeNull();
    expect(reportRequestChannel(request("null"), SITE, true)).toBeNull();
  });

  it("accepts the request's own origin only outside production", () => {
    const local = request("http://localhost:3000", "http://localhost:3000/x");
    expect(reportRequestChannel(local, SITE, false)).toBe("web");
    expect(reportRequestChannel(local, SITE, true)).toBeNull();
  });
});

describe("isTrustedReportOrigin", () => {
  it("still refuses a missing origin for browser-only endpoints", () => {
    const request = (origin: string | null) =>
      new Request(`${SITE}/api/alerts/email`, {
        method: "POST",
        headers: origin ? { origin } : {},
      });
    expect(isTrustedReportOrigin(request(SITE), SITE, true)).toBe(true);
    expect(isTrustedReportOrigin(request(null), SITE, true)).toBe(false);
  });
});

describe("submitJobReport", () => {
  const deps = () => {
    const saved: JobReportRecord[] = [];
    return {
      saved,
      deps: {
        findJob: (jobId: string) =>
          jobId === "known-job"
            ? {
                slug: "known-job",
                recordId: null,
                employer: "ACV Auctions",
                sourceId: "source-1",
                sourceOrganization: null,
              }
            : null,
        save: async (record: JobReportRecord) => {
          saved.push(record);
        },
        salt: () => "salt",
        now: () => new Date("2026-10-26T12:00:00.000Z"),
      },
    };
  };
  const reporter = { identifier: "ip:198.51.100.1", channel: "mcp" as const };

  const input = (jobId: string) =>
    JobReportInputSchema.parse({ jobId, reason: "not-real" });

  it("records the channel it was given", async () => {
    const { deps: d, saved } = deps();
    await expect(
      submitJobReport(input("known-job"), reporter, d),
    ).resolves.toEqual({ kind: "received", jobId: "known-job" });
    expect(saved[0]).toMatchObject({ channel: "mcp", reason: "not-real" });
  });

  it("names each failure without storing anything", async () => {
    const { deps: d, saved } = deps();
    expect((await submitJobReport(input("gone"), reporter, d)).kind).toBe(
      "not-found",
    );
    expect(
      (
        await submitJobReport(input("known-job"), reporter, {
          ...d,
          save: async () => {
            throw new Error("down");
          },
        })
      ).kind,
    ).toBe("unavailable");
    expect(saved).toHaveLength(0);
  });
});
