import { describe, expect, it } from "vitest";

import { GET } from "./route";

import { FIRST_SEEN_LEDGER } from "@/changes/firstSeenLedger";
import { getPublicJobs } from "@/jobs/read";
import { getEntryLevelItJobs } from "@/queries/entryLevelItJobs";
import { BUNDLED_JOBS } from "@/test/publishedReads";

describe("GET /jobs/entry-level-it/employers.csv", () => {
  it("serves one row per trainee-ready opening as a CSV download", async () => {
    const response = await GET(
      new Request(
        "https://buffaloprojects.com/jobs/entry-level-it/employers.csv",
      ),
    );
    const csv = await response.text();
    const [headings, ...rows] = csv.trimEnd().split("\n");

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe(
      "text/csv; charset=utf-8",
    );
    expect(response.headers.get("content-disposition")).toBe(
      'attachment; filename="buffalo-entry-level-it-employers.csv"',
    );
    expect(headings?.split(",")).toHaveLength(11);
    expect(rows).toHaveLength(
      getEntryLevelItJobs(
        getPublicJobs(new Date(), BUNDLED_JOBS),
        FIRST_SEEN_LEDGER.jobs,
      ).openings.length,
    );
    expect(csv).toContain('"employer_open_roles"');
    expect(csv).toContain('"application_url"');
  });

  it("narrows to a credential and names the file for it", async () => {
    const response = await GET(
      new Request(
        "https://buffaloprojects.com/jobs/entry-level-it/employers.csv?credential=comptia-network-plus",
      ),
    );
    expect(response.headers.get("content-disposition")).toBe(
      'attachment; filename="buffalo-entry-level-it-employers-comptia-network-plus.csv"',
    );
  });
});
