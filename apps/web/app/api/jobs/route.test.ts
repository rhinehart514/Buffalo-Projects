import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MAX_JOB_EVIDENCE_AGE_MS } from "@/jobs/activeEvidence";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { GET } from "./route";

const READ_AT = new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt);
const request = (query = "") =>
  new Request(`https://buffaloprojects.com/api/jobs${query}`);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(READ_AT);
});
afterEach(() => vi.useRealTimers());

describe("GET /api/jobs", () => {
  it("serves the published inventory with provenance and public cache headers", async () => {
    const response = await GET(request("?limit=1"));
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe(
      "public, max-age=30, s-maxage=60, must-revalidate",
    );
    expect(response.headers.get("vary")).toBe("Accept");
    expect(body.jobs).toHaveLength(1);
    const job = body.jobs[0];
    const published = PUBLISHED_JOBS_SNAPSHOT.jobs.find(
      (row) => row.id === job.id,
    )!;
    expect(job).toMatchObject({
      title: published.title,
      employer: published.employer,
      sourceId: published.sourceId,
      source: {
        sourceUrl: published.source.sourceUrl,
        organization: published.source.organization,
      },
    });
    expect(job.location).not.toHaveProperty("address");
    expect(job.location).not.toHaveProperty("postalCode");
    expect(body.coverage).toMatchObject({
      snapshotGeneratedAt: PUBLISHED_JOBS_SNAPSHOT.generatedAt,
      dataSource: "published-snapshot",
      returnedPostingCount: 1,
    });
  });

  it("withholds an aged corpus while explaining its evidence state", async () => {
    vi.setSystemTime(new Date(READ_AT.getTime() + MAX_JOB_EVIDENCE_AGE_MS + 1));
    const response = await GET(request());
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.jobs).toEqual([]);
    expect(body.coverage).toMatchObject({
      evidenceStatus: "expired",
      activePostingCount: 0,
    });
    expect(body.coverage.expiredPostingCount).toBeGreaterThan(0);
  });

  it("caps page sizes and follows cursors without repeating any returned ID", async () => {
    const first = await (await GET(request("?limit=999"))).json();
    expect(first.pagination.limit).toBe(50);
    expect(first.jobs).toHaveLength(50);
    expect(first.pagination.hasMore).toBe(true);
    const next = await (
      await GET(
        request(
          `?limit=50&cursor=${encodeURIComponent(first.pagination.nextCursor)}`,
        ),
      )
    ).json();
    expect(next.jobs.length).toBeGreaterThan(0);
    const previousIds = new Set(
      first.jobs.map((job: { id: string }) => job.id),
    );
    expect(
      next.jobs.filter((job: { id: string }) => previousIds.has(job.id)),
    ).toEqual([]);
  });

  it.each([
    "?limit=0",
    "?minPay=-1",
    "?sector=not-a-sector",
    `?q=${"x".repeat(121)}`,
    "?cursor=not-a-cursor",
    "?noDegreeRequired=maybe",
    `?skill=${"x".repeat(41)}`,
    "?sort=relevance",
    "?seniority=wizard",
    "?q=nurse&search=engineer",
  ])("rejects invalid query %s with a noncacheable error", async (query) => {
    const response = await GET(request(query));
    expect(response.status).toBe(400);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ error: expect.any(String) });
  });
});
