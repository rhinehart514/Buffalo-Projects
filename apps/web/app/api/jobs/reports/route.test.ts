// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "./route";

// The first job in the committed snapshot, by the id /api/jobs returns.
const JOB_ID = "43north-jobs-43north-org-jobs:40335";

interface ReportBody {
  jobId: string;
  reason: string;
}

function report(body: ReportBody, headers: Record<string, string> = {}) {
  return new Request("https://buffaloprojects.com/api/jobs/reports", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  // The per-IP limit uses its process-local budget, not .env.test's Redis.
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
  vi.stubEnv("JOB_REPORT_IP_SALT", "test-salt");
});

describe("POST /api/jobs/reports", () => {
  it("resolves a script's API id and answers honestly when the store is unreachable", async () => {
    // Unit tests carry no admin credentials, so the save itself fails.
    const response = await POST(report({ jobId: JOB_ID, reason: "closed" }));

    expect(response.status).toBe(503);
  });

  it("answers 404 for a job that is not published", async () => {
    const response = await POST(
      report({ jobId: "no-such-source:0", reason: "closed" }),
    );

    expect(response.status).toBe(404);
  });

  it("refuses a browser on another site", async () => {
    const response = await POST(
      report(
        { jobId: JOB_ID, reason: "closed" },
        { Origin: "https://elsewhere.example" },
      ),
    );

    expect(response.status).toBe(403);
  });
});
