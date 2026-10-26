import { describe, expect, it } from "vitest";

import { GET } from "./route";

import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { SourceScorecardSchema } from "@/reports/sourceScorecard";

describe("GET /api/jobs/sources", () => {
  it("returns the scorecard for the published snapshot", async () => {
    const response = GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("s-maxage=3600");
    const body = SourceScorecardSchema.parse(await response.json());
    expect(body.snapshotGeneratedAt).toBe(PUBLISHED_JOBS_SNAPSHOT.generatedAt);
    expect(body.corpus.scorecard).toBe(
      "https://buffaloprojects.com/api/jobs/sources",
    );
    expect(body.sources.reduce((sum, row) => sum + row.postings, 0)).toBe(
      body.corpus.postings,
    );
  });
});
