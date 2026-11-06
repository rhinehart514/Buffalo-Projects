import "@/lib/http/testRobots";

import { collectHaleyJobsResult } from "../haley";
import type { CollectorFetchOptions } from "@/lib/http/collectionTypes";

const config = {
  feedUrl: "https://jobs.krgstaffing.com/rss/rss.smpl?ff=1",
  organization: "Agency",
};
const item = (id = "1", city = "Buffalo", state = "NY", extra = "") =>
  `<item><title>Engineer</title><guid>${id}</guid><link>https://jobs.krgstaffing.com/job/${id}</link><job:referencenumber>${id}</job:referencenumber><job:city>${city}</job:city><job:state>${state}</job:state>${extra}</item>`;
const rss = (items = "") =>
  `<rss xmlns:job="urn:haley"><channel>${items}</channel></rss>`;
const options = (body: string): CollectorFetchOptions => ({
  fetcher: async () => ({
    ok: true,
    status: 200,
    headers: {
      get: (name: string) =>
        name.toLowerCase() === "content-length"
          ? String(new TextEncoder().encode(body).byteLength)
          : null,
    },
    text: async () => body,
  }),
  robots: { check: async () => ({ allowed: true, rule: null }) },
});

describe("Haley RSS staffing distribution", () => {
  it("preserves a calendar deadline through its Buffalo day and withholds invalid explicit expiry", async () => {
    const fetchOptions = options(
      rss(
        item(
          "1",
          "Buffalo",
          "NY",
          "<expirationDate>2026-11-04</expirationDate>",
        ),
      ),
    );
    const sameDay = await collectHaleyJobsResult(config, {
      ...fetchOptions,
      now: new Date("2026-11-05T02:00:00Z"),
    });
    expect(sameDay.jobs[0]?.deadline).toBe("2026-11-04");
    expect(
      (
        await collectHaleyJobsResult(config, {
          ...fetchOptions,
          now: new Date("2026-11-05T06:00:00Z"),
        })
      ).jobs,
    ).toHaveLength(0);
    const invalid = await collectHaleyJobsResult(
      config,
      options(
        rss(
          item(
            "1",
            "Buffalo",
            "NY",
            "<expirationDate>not-a-date</expirationDate>",
          ),
        ),
      ),
    );
    expect(invalid.jobs).toHaveLength(0);
    expect(invalid.status).toBe("failed");
  });
  it("preserves agency, reference ID, visible pay and namespace-local location", async () => {
    const r = await collectHaleyJobsResult(
      config,
      options(
        rss(
          item(
            "123",
            "Buffalo",
            "NY",
            "<job:payrate>$20/hour</job:payrate><pubDate>Tue, 03 Nov 2026 00:00:00 EST</pubDate><description>Anonymous client.</description><job:requirements>Degree</job:requirements>",
          ),
        ),
      ),
    );
    expect(r.status).toBe("complete");
    expect(r.jobs[0]).toMatchObject({
      externalId: "123",
      employer: "Agency",
      pay: "$20/hour",
      location: "Buffalo, NY",
      description: "Anonymous client.\nDegree",
      postedAt: "2026-11-03T05:00:00.000Z",
      source: { sourceTier: "staffing-agency" },
    });
  });
  it("excludes Buffalo Michigan, absent state and national rows and collapses exact IDs", async () => {
    const r = await collectHaleyJobsResult(
      config,
      options(
        rss(
          item() +
            item() +
            item("2", "Buffalo", "MI") +
            item("3", "Buffalo", "") +
            item("4", "Albany", "NY"),
        ),
      ),
    );
    expect(r.jobs).toHaveLength(1);
    expect(r.evidence).toMatchObject({ sourceTotal: 5, outOfScopeCount: 3 });
  });
  it("allows alternate market boundary without rewriting feed parser", async () => {
    const r = await collectHaleyJobsResult(
      { ...config, listingInScope: (location) => location === "Albany, NY" },
      options(rss(item() + item("2", "Albany", "NY"))),
    );
    expect(r.jobs).toHaveLength(1);
    expect(r.jobs[0]?.externalId).toBe("2");
  });
  it("fails malformed XML and partial inventories rather than claiming absence", async () => {
    expect(
      (await collectHaleyJobsResult(config, options("<rss>"))).status,
    ).toBe("failed");
    expect(
      (await collectHaleyJobsResult(config, options(rss(item() + "<item/>"))))
        .status,
    ).toBe("partial");
    expect((await collectHaleyJobsResult(config, options(rss()))).status).toBe(
      "complete",
    );
    expect(
      (
        await collectHaleyJobsResult(
          config,
          options(rss('<link rel="next" href="?page=2"/>')),
        )
      ).truncated,
    ).toBe(true);
  });
  it("withholds exact city on conflicting WNY description and does not invent dates", async () => {
    const r = await collectHaleyJobsResult(
      config,
      options(
        rss(
          item(
            "1",
            "Buffalo",
            "NY",
            "<description>Worksite Amherst, NY.</description>",
          ),
        ),
      ),
    );
    expect(r.jobs[0]).toMatchObject({
      location: { city: null, display: "Western New York" },
      postedAt: null,
    });
  });
  it("rejects a nonfeed URL before making any HTTP request", async () => {
    const fetcher = vi.fn();
    expect(
      (
        await collectHaleyJobsResult(
          { ...config, feedUrl: "https://jobs.krgstaffing.com/private" },
          { fetcher },
        )
      ).status,
    ).toBe("failed");
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("holds explicit expiry and candidate pools, rejects off-board URLs and conflicting duplicate IDs", async () => {
    const r = await collectHaleyJobsResult(config, {
      ...options(
        rss(
          item(
            "1",
            "Buffalo",
            "NY",
            "<expirationDate>2026-11-03T00:00:00Z</expirationDate>",
          ) +
            item("2").replace("Engineer", "Join Our Talent Network!") +
            item("3").replace(
              "https://jobs.krgstaffing.com/job/3",
              "https://outside.com/job/3",
            ) +
            item("4") +
            item("4").replace("Engineer", "Analyst"),
        ),
      ),
      now: new Date("2026-11-04T12:00:00Z"),
    });
    expect(r.status).toBe("partial");
    expect(r.jobs).toHaveLength(1);
    expect(r.jobs[0]?.externalId).toBe("4");
    expect(r.evidence?.notes).toEqual(
      expect.arrayContaining([
        expect.stringContaining("explicitly expired"),
        expect.stringContaining("talent pool held"),
      ]),
    );
  });
});
