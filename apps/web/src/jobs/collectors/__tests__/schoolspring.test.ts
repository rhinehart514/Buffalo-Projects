import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";

import { collectSchoolSpringJobsResult } from "../schoolspring";
import type {
  CollectorFetcher,
  CollectorResponse,
} from "@/lib/http/collectionTypes";

function json<T>(body: T, status = 200): CollectorResponse {
  const text = JSON.stringify(body);
  return {
    ok: status < 400,
    status,
    headers: {
      get: (name) =>
        name.toLowerCase() === "content-length" ? String(text.length) : null,
    },
    text: async () => text,
  };
}

const ok = <T>(value: T) => ({
  success: true,
  message: "",
  validationErrors: [],
  value,
});

/** A detail in the 2026-11-17 api.schoolspring.com shape. */
function detail(
  jobId: number,
  place: string,
  pay: { payDisplay: number; payMin: number; payMax: number } = {
    payDisplay: 0,
    payMin: 0,
    payMax: 0,
  },
) {
  return ok({
    jobInfo: {
      jobId,
      jobTitle: `Teacher Aide ${jobId}`,
      jobDescription: "<p>Support students.</p>",
      jobTypeName: "Part-time",
      shiftType: "Part-Time",
      employerName: "Williamsville Central School District",
      displayEmployer: "Williamsville North High School",
      applicationDeadline: "2026-11-28T04:59:00",
      closeDate: "2026-11-28T04:59:00",
      postDate: "2026-11-17T14:33:51",
      salaryCode: "Per Hour",
      ...pay,
    },
    jobLocations: [{ displayLocation: place, locationName: "North High" }],
  });
}

function boards(routes: Record<string, CollectorResponse>) {
  const urls: string[] = [];
  const fetcher: CollectorFetcher = async (url) => {
    urls.push(url);
    const parsed = new URL(url);
    const domain = parsed.searchParams.get("domainName");
    const key = parsed.pathname.endsWith("GetJobsCountWithSearch")
      ? `count:${domain}`
      : parsed.pathname.endsWith("GetPagedJobsWithSearch")
        ? `page:${domain}:${parsed.searchParams.get("page")}`
        : `detail:${parsed.pathname.split("/").at(-1)}`;
    return routes[key] ?? json({ success: false }, 404);
  };
  return { fetcher, urls };
}

describe("collectSchoolSpringJobsResult", () => {
  it("reads each board once, a shared posting once, with stated pay and dates", async () => {
    const { fetcher, urls } = boards({
      "count:wnyric.schoolspring.com": json(ok(2)),
      "page:wnyric.schoolspring.com:1": json(
        ok({
          jobsList: [
            { jobId: 1, title: "A", location: "Williamsville, New York" },
            { jobId: 2, title: "B", location: "Dunkirk, New York" },
          ],
        }),
      ),
      "count:williamsville.schoolspring.com": json(ok(1)),
      "page:williamsville.schoolspring.com:1": json(
        ok({
          jobsList: [
            { jobId: 1, title: "A", location: "Williamsville, New York" },
          ],
        }),
      ),
      "detail:1": json(
        detail(1, "Williamsville, New York", {
          payDisplay: 1,
          payMin: 18.9,
          payMax: 18.9,
        }),
      ),
      "detail:2": json(detail(2, "Dunkirk, New York")),
    });
    const result = await collectSchoolSpringJobsResult(
      {
        domains: ["wnyric.schoolspring.com", "williamsville.schoolspring.com"],
        organization: "WNY school districts",
      },
      { fetcher },
    );
    expect(result.status).toBe("complete");
    expect(result.evidence?.sourceTotal).toBe(3);
    expect(result.jobs).toHaveLength(2);
    expect(result.jobs[0]).toMatchObject({
      externalId: "1",
      title: "Teacher Aide 1",
      employer: "Williamsville Central School District",
      url: "https://wnyric.schoolspring.com/jobdetail?jobId=1",
      location: "Williamsville, New York",
      employmentType: "part_time",
      postedAt: "2026-11-17",
      deadline: "2026-11-28",
      pay: {
        min: 18.9,
        max: 18.9,
        period: "hourly",
        original: "$18.9 Per Hour",
      },
    });
    // Pay the district did not display stays absent.
    expect(result.jobs[1]?.pay).toBeNull();
    expect(
      urls.filter((url) =>
        url.endsWith("/1?domainName=wnyric.schoolspring.com"),
      ),
    ).toHaveLength(1);
  });

  it("leaves out postings outside WNY and fails a board that lists fewer than it counts", async () => {
    const { fetcher } = boards({
      "count:wnyric.schoolspring.com": json(ok(3)),
      "page:wnyric.schoolspring.com:1": json(
        ok({
          jobsList: [
            { jobId: 1, title: "A", location: "Albany, New York" },
            { jobId: 2, title: "B", location: "Buffalo, New York" },
          ],
        }),
      ),
      "detail:2": json(detail(2, "Buffalo, New York")),
    });
    const result = await collectSchoolSpringJobsResult(
      { domains: ["wnyric.schoolspring.com"] },
      { fetcher },
    );
    expect(result.jobs.map((job) => job.externalId)).toEqual(["2"]);
    expect(result.evidence?.outOfScopeCount).toBe(1);
    expect(result.status).not.toBe("complete");
    expect(result.failures[0]).toMatchObject({ code: "truncated" });
  });

  it("refuses a domain that is not a SchoolSpring board", async () => {
    await expect(
      collectSchoolSpringJobsResult({ domains: ["example.com"] }),
    ).rejects.toThrow("schoolspring.com");
  });
});
