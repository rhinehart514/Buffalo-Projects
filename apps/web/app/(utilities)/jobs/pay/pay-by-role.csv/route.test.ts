import "@/test/pinJobsSnapshotClock";

import { describe, expect, it } from "vitest";

import { getJobRoles } from "../../_lib/roles";

import { GET } from "./route";

import { payByRole } from "@/queries/jobRoles";

describe("GET /jobs/pay/pay-by-role.csv", () => {
  it("serves one row per role and pay period, with the O*NET credit", async () => {
    const response = GET();
    const csv = await response.text();
    const [headings, ...rows] = csv.split("\n");

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe(
      "text/csv; charset=utf-8",
    );
    expect(response.headers.get("content-disposition")).toMatch(
      /^attachment; filename="buffalo-posted-pay-by-role-\d{4}-\d{2}-\d{2}\.csv"$/u,
    );
    expect(headings?.split(",")).toHaveLength(13);
    expect(rows).toHaveLength(payByRole(getJobRoles().roles).length);
    expect(rows.every((row) => /"(?:hour|year)"/u.test(row))).toBe(true);
    expect(rows[0]).toContain("CC BY 4.0");
  });
});
