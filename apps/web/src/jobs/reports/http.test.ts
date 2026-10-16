import { describe, expect, it, vi } from "vitest";

import {
  createJobReportHandler,
  isTrustedReportOrigin,
  type JobReportHandlerDependencies,
} from "./http";
import type { JobReportRecord } from "./schema";
import { hashReporter } from "./store";

const SITE = "https://buffaloprojects.com";

function setup(overrides: Partial<JobReportHandlerDependencies> = {}) {
  const saved: JobReportRecord[] = [];
  const deps: JobReportHandlerDependencies = {
    isTrustedOrigin: () => true,
    identify: () => "ip:203.0.113.9",
    limit: vi.fn(async () => null),
    findJob: (jobId) =>
      jobId === "known-job"
        ? {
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

  it("refuses cross-site posts", async () => {
    const { POST, saved } = setup({ isTrustedOrigin: () => false });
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

describe("isTrustedReportOrigin", () => {
  const request = (origin: string | null, url = `${SITE}/api/jobs/reports`) =>
    new Request(url, {
      method: "POST",
      headers: origin ? { origin } : {},
    });

  it("accepts the site origin and rejects others or a missing origin", () => {
    expect(isTrustedReportOrigin(request(SITE), SITE, true)).toBe(true);
    expect(
      isTrustedReportOrigin(request("https://evil.example"), SITE, true),
    ).toBe(false);
    expect(isTrustedReportOrigin(request(null), SITE, true)).toBe(false);
  });

  it("accepts the request's own origin only outside production", () => {
    const local = request("http://localhost:3000", "http://localhost:3000/x");
    expect(isTrustedReportOrigin(local, SITE, false)).toBe(true);
    expect(isTrustedReportOrigin(local, SITE, true)).toBe(false);
  });
});
