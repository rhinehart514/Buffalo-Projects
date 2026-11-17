import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";

import {
  collectAdpWorkforceNowJobsResult,
  type AdpWorkforceNowCollectorConfig,
} from "../adp";
import type { CollectorResponse } from "@/lib/http/collectionTypes";
import { allowAllRobots } from "@/lib/http/robots";

const CID = "ba9e7b01-06c5-40a6-b66b-2198b856b599";
const config: AdpWorkforceNowCollectorConfig = {
  cid: CID,
  organization: "Jericho Road Community Health Center",
};
const API =
  "https://workforcenow.adp.com/mascsr/default/careercenter/public/events/staffing/v1/job-requisitions";

/** A requisition as the listing returns it (2026-11-17 Jericho Road shape). */
function requisition(
  itemID: string,
  place: string,
  salaryRange: string | null = null,
) {
  return {
    itemID,
    clientRequisitionID: "1896",
    requisitionTitle: `Role ${itemID}`,
    postDate: "2026-11-17T20:05:00",
    workLevelCode: { shortName: "Part-time Regular - NONCONTRACTED" },
    customFieldGroup: {
      stringFields: [
        {
          nameCode: { codeValue: "ExternalJobID" },
          stringValue: `ext-${itemID}`,
        },
        { nameCode: { codeValue: "CurrencySymbolOrCode" } },
        ...(salaryRange
          ? [
              {
                nameCode: { codeValue: "SalaryRange" },
                stringValue: salaryRange,
              },
            ]
          : []),
      ],
    },
    requisitionLocations: place
      ? [
          {
            address: {
              cityName: place.split(",")[0],
              countrySubdivisionLevel1: { codeValue: "NY" },
              postalCode: "14213",
            },
            nameCode: { shortName: ` ${place}, US` },
          },
        ]
      : [],
  };
}

function json(body: string, status = 200): CollectorResponse {
  return {
    ok: status < 400,
    status,
    headers: { get: () => String(Buffer.byteLength(body)) },
    text: async () => body,
  };
}

/** Serves listing pages by 1-based $skip and details by item id. */
function board(
  rows: ReturnType<typeof requisition>[],
  statuses: Record<string, number> = {},
) {
  const urls: string[] = [];
  const fetcher = async (input: string) => {
    urls.push(input);
    const url = new URL(input);
    if (url.pathname.endsWith("/job-requisitions")) {
      const skip = Number(url.searchParams.get("$skip"));
      return json(
        JSON.stringify({
          jobRequisitions: rows.slice(skip - 1, skip - 1 + 20),
          meta: { startSequence: skip, totalNumber: rows.length },
        }),
      );
    }
    const id = decodeURIComponent(url.pathname.split("/").at(-1) ?? "");
    const status = statuses[id];
    if (status !== undefined) {
      return json("{}", status);
    }
    const row = rows.find((candidate) => candidate.itemID === id);
    return json(
      JSON.stringify({ ...row, requisitionDescription: `<p>About ${id}</p>` }),
    );
  };
  return { fetcher, urls };
}

function collect(
  fetcher: ReturnType<typeof board>["fetcher"],
  overrides: Partial<AdpWorkforceNowCollectorConfig> = {},
) {
  return collectAdpWorkforceNowJobsResult(
    { ...config, ...overrides },
    { fetcher, robots: allowAllRobots, retries: 0 },
  );
}

describe("ADP Workforce Now career center", () => {
  it("maps a requisition, its detail, stated pay and the public board link", async () => {
    const salaried = requisition(
      "9201315685274_23",
      "Buffalo, NY",
      "25 to 30 (USD) Hourly",
    );
    const { fetcher, urls } = board([salaried]);
    const result = await collect(fetcher);
    expect(result.status).toBe("complete");
    expect(result.jobs).toEqual([
      expect.objectContaining({
        externalId: "9201315685274_23",
        title: "Role 9201315685274_23",
        employer: "Jericho Road Community Health Center",
        url: `https://workforcenow.adp.com/mascsr/default/mdf/recruitment/recruitment.html?cid=${CID}&ccId=19000101_000001&lang=en_US&jobId=ext-9201315685274_23`,
        pay: "25 to 30 (USD) Hourly",
        description: "<p>About 9201315685274_23</p>",
        employmentType: "part_time",
        postedAt: "2026-11-17T20:05:00",
        location: expect.objectContaining({
          raw: "Buffalo, NY, US",
          city: "Buffalo",
          region: "NY",
          postalCode: "14213",
        }),
      }),
    ]);
    expect(urls[0]).toBe(
      `${API}?cid=${CID}&ccId=19000101_000001&lang=en_US&%24top=20&%24skip=1`,
    );
    expect(urls[1]).toBe(
      `${API}/9201315685274_23?cid=${CID}&ccId=19000101_000001&lang=en_US`,
    );
    expect(result.evidence).toMatchObject({
      sourceTotal: 1,
      outOfScopeCount: 0,
    });
  });

  it("leaves pay empty when the employer did not state it", async () => {
    const { fetcher } = board([requisition("1", "Buffalo, NY")]);
    const result = await collect(fetcher);
    expect(result.jobs[0]?.pay).toBeNull();
  });

  it("pages by 1-based $skip, dedupes by requisition id and skips non-WNY rows before details", async () => {
    const rows = Array.from({ length: 23 }, (_, index) =>
      requisition(
        `id-${index}`,
        index % 5 === 0 ? "Syracuse, NY" : "West Seneca, NY",
      ),
    );
    rows.push(rows[1]!);
    const { fetcher, urls } = board(rows);
    const result = await collect(fetcher);
    const listings = urls.filter(
      (url) => url.includes("$skip=") || url.includes("%24skip="),
    );
    expect(listings).toHaveLength(2);
    expect(listings[1]).toContain("%24skip=21");
    expect(result.jobs).toHaveLength(18);
    expect(new Set(result.jobs.map((job) => job.externalId)).size).toBe(18);
    expect(result.evidence?.outOfScopeCount).toBe(5);
    expect(urls.some((url) => url.includes("/id-0?"))).toBe(false);
    expect(result.status).toBe("complete");
  });

  it("keeps a requisition with no stated location for source policy to decide", async () => {
    const { fetcher } = board([requisition("nowhere", "")]);
    const result = await collect(fetcher);
    expect(result.jobs).toHaveLength(1);
    expect(result.jobs[0]?.location).toBeNull();
  });

  it("drops a requisition whose detail is gone and keeps one whose detail failed", async () => {
    const { fetcher } = board(
      [requisition("gone", "Buffalo, NY"), requisition("flaky", "Buffalo, NY")],
      { gone: 404, flaky: 500 },
    );
    const result = await collect(fetcher);
    expect(result.jobs.map((job) => job.externalId)).toEqual(["flaky"]);
    expect(result.jobs[0]?.description).toBeNull();
    expect(result.goneDetails).toHaveLength(1);
    expect(result.status).toBe("partial");
  });

  it("fails the listing on an unexpected envelope and refuses an invalid cid", async () => {
    const result = await collectAdpWorkforceNowJobsResult(config, {
      robots: allowAllRobots,
      retries: 0,
      fetcher: async () => json(JSON.stringify({ jobs: [] })),
    });
    expect(result.status).toBe("failed");
    expect(result.failures[0]).toMatchObject({ code: "invalid_response" });
    await expect(collect(board([]).fetcher, { cid: "../x" })).rejects.toThrow(
      "Invalid ADP Workforce Now cid",
    );
  });

  it("reports truncation at the page bound", async () => {
    const rows = Array.from({ length: 45 }, (_, index) =>
      requisition(`r${index}`, "Buffalo, NY"),
    );
    const { fetcher } = board(rows);
    const result = await collect(fetcher, {
      maxPages: 1,
      includeDetails: false,
    });
    expect(result.jobs).toHaveLength(20);
    expect(result.truncated).toBe(true);
    expect(result.failures[0]).toMatchObject({ code: "truncated" });
  });
});
