import { describe, expect, it } from "vitest";

import { PUBLIC_JOBS } from "@/jobs/publicIndex";

import { GET } from "./route";

describe("GET /reports/buffalo-jobs-august-2026.csv", () => {
  it("serves the published job snapshot as an attributed CSV download", async () => {
    const response = GET();
    const csv = await response.text();
    const [headings, ...rows] = csv.split("\n");

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe(
      "text/csv; charset=utf-8",
    );
    expect(response.headers.get("content-disposition")).toBe(
      'attachment; filename="buffalo-jobs-august-2026.csv"',
    );
    expect(response.headers.get("cache-control")).toBe(
      "public, max-age=3600, s-maxage=86400",
    );
    expect(headings?.split(",")).toHaveLength(13);
    expect(rows).toHaveLength(PUBLIC_JOBS.length);
    expect(rows.every((row) => row.startsWith('"') && row.endsWith('"'))).toBe(
      true,
    );
    expect(csv).toContain('"source_organization"');
    expect(csv).toContain('"application_url"');
  });
});
