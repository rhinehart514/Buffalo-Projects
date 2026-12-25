import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";

import { AUTOMATED_COLLECTOR_CONFIGS } from "../../collectorConfigs";
import { collectDirectEmployersJobsResult } from "../directEmployers";
import { collectExtraSpaceJobsResult } from "../extraSpace";
import { extractJsonLdJobPostingsWithEvidence } from "../jsonld";
import { collectLoxoJobsResult } from "../loxo";

import {
  calendarDay,
  collectTargetJobsResult,
  targetPlace,
  targetSearchPage,
} from "../corporateJobSearch";
import { collectEightfoldJobsResult, eightfoldSearchPage } from "../eightfold";
import {
  collectJsonLdSitemapJobsResult,
  sitemapPostings,
} from "../jsonldSitemap";
import {
  collectTalentBrewJobsResult,
  talentBrewLabeledValue,
  talentBrewLocationPage,
} from "../talentbrew";

import type { CollectorResponse } from "@/lib/http/collectionTypes";
import { HostThrottle } from "@/lib/http/hostThrottle";
import { allowAllRobots, createRobotsGuard } from "@/lib/http/robots";

/** A response; `challenge` adds Cloudflare's `cf-mitigated: challenge`. */
function page(
  body: string,
  status = 200,
  challenge = false,
): CollectorResponse {
  return {
    ok: status < 400,
    status,
    headers: {
      get: (name) =>
        name.toLowerCase() === "cf-mitigated"
          ? challenge
            ? "challenge"
            : null
          : String(Buffer.byteLength(body)),
    },
    text: async () => body,
  };
}

/**
 * Serves `pages` by URL, then a URL's `sequences` in turn (repeating the
 * last); anything else answers 410. Each call has its own throttle, so a
 * challenge in one test closes no host for another.
 */
function serve(
  pages: Record<string, CollectorResponse>,
  sequences: Record<string, CollectorResponse[]> = {},
) {
  const requested: string[] = [];
  return {
    requested,
    options: {
      robots: allowAllRobots,
      retries: 0,
      throttle: new HostThrottle(() => ({ concurrency: 4, minIntervalMs: 0 })),
      fetcher: async (url: string) => {
        const turn = requested.filter((earlier) => earlier === url).length;
        requested.push(url);
        const sequence = sequences[url];
        return (
          sequence?.[Math.min(turn, sequence.length - 1)] ??
          pages[url] ??
          page("gone", 410)
        );
      },
    },
  };
}

/** robots.txt that disallows `path` for every agent. */
function disallowing(path: string) {
  return createRobotsGuard({
    fetcher: async () => page(`User-agent: *\nDisallow: ${path}\n`),
  });
}

function jsonLdPage(fields: string): string {
  const posting = `{"@context":"http://schema.org","@type":"JobPosting",${fields.slice(1)}`;
  return `<html><head><script type="application/ld+json">${posting}</script></head></html>`;
}

describe("Target careers search failures and edges", () => {
  const SITE = "https://corporate.target.example";
  const SEARCH = `${SITE}/api/jobsearch`;
  const config = {
    siteUrl: SITE,
    latitude: 42.88,
    longitude: -78.87,
    maxDistanceKm: 200,
    organization: "Target",
  };
  const doc = (id: string, city: string, url = `/jobs/w03/${id}/role`) => ({
    document: {
      requisitionid: id,
      title: `Role ${id}`,
      url,
      city,
      stateabbreviated: "NY",
      address1: "1 Main St",
      zipcode: "14216",
      scheduletype: "Full-time",
      dateposted: "2026-09-23T00:00:00Z",
    },
  });
  const search = (count: number, rows: ReturnType<typeof doc>[]) =>
    page(JSON.stringify({ count, results: rows }));

  it("refuses a site that is not https", async () => {
    await expect(
      collectTargetJobsResult({
        ...config,
        siteUrl: "http://corporate.target.example",
      }),
    ).rejects.toThrow("Invalid Target site");
  });

  it("fails on a search error, malformed JSON, a challenge and a robots refusal", async () => {
    const error = await collectTargetJobsResult(
      config,
      serve({ [SEARCH]: page("oops", 500) }).options,
    );
    expect(error.status).toBe("failed");
    expect(error.failures[0]).toMatchObject({
      kind: "listing",
      httpStatus: 500,
    });

    const malformed = await collectTargetJobsResult(
      config,
      serve({ [SEARCH]: page("{not json") }).options,
    );
    expect(malformed.failures[0]).toMatchObject({ code: "invalid_response" });
    expect(() => targetSearchPage(JSON.stringify({ results: [] }))).toThrow(
      "without count",
    );

    const challenged = await collectTargetJobsResult(
      config,
      serve({ [SEARCH]: page("challenge", 403, true) }).options,
    );
    expect(challenged.failures[0]).toMatchObject({ code: "challenged" });

    const refused = serve({ [SEARCH]: search(1, [doc("R1", "Buffalo")]) });
    const robots = await collectTargetJobsResult(config, {
      ...refused.options,
      robots: disallowing("/api/"),
    });
    expect(robots.failures[0]).toMatchObject({ code: "robots_disallowed" });
    expect(refused.requested).toEqual([]);
  });

  it("stops at its page limit and reports a short read", async () => {
    const { options, requested } = serve(
      {},
      { [SEARCH]: [search(3, [doc("R1", "Buffalo")])] },
    );
    const result = await collectTargetJobsResult(
      { ...config, maxPages: 2 },
      options,
    );
    // Two passes of two pages, then the one listed posting's page.
    expect(requested.filter((url) => url === SEARCH)).toHaveLength(4);
    expect(result.truncated).toBe(true);
    expect(result.failures[0]?.message).toContain("showed 1 of 3");
  });

  it("drops postings outside WNY or off the site and keeps listing fields the page leaves out", async () => {
    const { options, requested } = serve({
      [SEARCH]: search(5, [
        doc("R1", "Buffalo"),
        doc("R2", "Erie"),
        doc("R3", "Amherst", "https://elsewhere.example/jobs/R3"),
        doc("R4", "Depew"),
        doc("R5", "Lockport"),
      ]),
      // A page stating only its id: the listing supplies the rest.
      [`${SITE}/jobs/w03/R1/role`]: page(
        jsonLdPage(JSON.stringify({ identifier: "R1" })),
      ),
      // No JobPosting on the page.
      [`${SITE}/jobs/w03/R4/role`]: page("<html><body>Closed</body></html>"),
      [`${SITE}/jobs/w03/R5/role`]: page("error", 500),
    });
    const result = await collectTargetJobsResult(config, options);
    expect(requested).not.toContain("https://elsewhere.example/jobs/R3");
    expect(result.jobs).toEqual([
      expect.objectContaining({
        externalId: "R1",
        title: "Role R1",
        employmentType: "full_time",
        postedAt: "2026-09-23",
        deadline: null,
        location: expect.objectContaining({ city: "Buffalo", region: "NY" }),
      }),
    ]);
    expect(result.evidence?.outOfScopeCount).toBe(2);
    expect(result.evidence?.notes?.[0]).toContain(": 1.");
    expect(result.detailFailures.map((failure) => failure.externalId)).toEqual([
      "R5",
    ]);
    expect(result.status).toBe("partial");
  });

  it("reads ISO and month-first dates, and nothing else", () => {
    expect(calendarDay("2026-12-10T00:00:00Z")).toBe("2026-12-10");
    expect(calendarDay(" 12/10/2026 ")).toBe("2026-12-10");
    expect(calendarDay("next week")).toBeNull();
    expect(calendarDay(null)).toBeNull();
    expect(
      targetPlace({
        requisitionid: "R",
        url: "/x",
        city: "Buffalo",
        state: "New York",
      }),
    ).toBe("Buffalo, New York");
  });

  it("finishes at an empty page", async () => {
    const result = await collectTargetJobsResult(
      config,
      serve({ [SEARCH]: search(0, []) }).options,
    );
    expect(result.status).toBe("complete");
    expect(result.jobs).toEqual([]);
  });
});

describe("Eightfold career site failures and edges", () => {
  const SITE = "https://jobs.eightfold.example";
  const config = { siteUrl: SITE, domain: "ngc.com", location: "Buffalo, NY" };
  const searchUrl = (start: number) =>
    `${SITE}/api/pcsx/search?${new URLSearchParams({
      domain: "ngc.com",
      query: "",
      location: "Buffalo, NY",
      start: String(start),
      sort_by: "distance",
      filter_distance: "160",
      filter_include_remote: "0",
    })}`;
  const detailUrl = (id: string) =>
    `${SITE}/api/pcsx/position_details?position_id=${id}&domain=ngc.com&hl=en`;
  const position = (id: string, place: string, extra = {}) => ({
    id: Number(id),
    displayJobId: `R${id}`,
    name: `Engineer ${id}`,
    standardizedLocations: [place],
    ...extra,
  });

  it("refuses a site that is not https", async () => {
    await expect(
      collectEightfoldJobsResult({
        ...config,
        siteUrl: "http://jobs.eightfold.example",
      }),
    ).rejects.toThrow("Invalid Eightfold site");
  });

  it("fails on a search error, malformed JSON, a challenge and a robots refusal", async () => {
    const error = await collectEightfoldJobsResult(
      config,
      serve({ [searchUrl(0)]: page("down", 503) }).options,
    );
    expect(error.status).toBe("failed");
    expect(error.failures[0]).toMatchObject({
      kind: "listing",
      httpStatus: 503,
    });

    const malformed = await collectEightfoldJobsResult(
      config,
      serve({ [searchUrl(0)]: page("<html>") }).options,
    );
    expect(malformed.failures[0]).toMatchObject({ code: "invalid_response" });
    expect(() => eightfoldSearchPage(JSON.stringify({ data: {} }))).toThrow(
      "without data.positions",
    );

    const challenged = await collectEightfoldJobsResult(
      config,
      serve({ [searchUrl(0)]: page("challenge", 429, true) }).options,
    );
    expect(challenged.failures[0]).toMatchObject({ code: "challenged" });

    const refused = await collectEightfoldJobsResult(config, {
      ...serve({}).options,
      robots: disallowing("/api/pcsx"),
    });
    expect(refused.failures[0]).toMatchObject({ code: "robots_disallowed" });
  });

  it("stops at its page limit and reports a short read", async () => {
    const { options, requested } = serve({
      [searchUrl(0)]: page(
        JSON.stringify({
          data: { count: 3, positions: [position("1", "Erie, PA, US")] },
        }),
      ),
    });
    const result = await collectEightfoldJobsResult(
      { ...config, maxPages: 1 },
      options,
    );
    expect(requested).toEqual([searchUrl(0), searchUrl(0)]);
    expect(result.truncated).toBe(true);
    expect(result.failures[0]?.message).toContain("showed 1 of 3");
    expect(result.evidence?.outOfScopeCount).toBe(1);
  });

  it("keeps a posting without dates or a public URL, and counts detail failures", async () => {
    const { options } = serve({
      [searchUrl(0)]: page(
        JSON.stringify({
          data: {
            count: 5,
            positions: [
              position("1", "Buffalo, NY, US", {
                positionUrl: "/careers/job/1",
              }),
              position("2", "Amherst, NY, US"),
              position("3", "Buffalo, NY, US"),
              position("4", "Buffalo, NY, US"),
              position("5", "Buffalo, NY, US"),
            ],
          },
        }),
      ),
      [detailUrl("1")]: page(
        JSON.stringify({
          data: { displayJobId: "R1", jobDescription: "<p>Build.</p>" },
        }),
      ),
      [detailUrl("2")]: page(
        JSON.stringify({
          data: { displayJobId: "R2", name: "Technician" },
        }),
      ),
      // A different posting's details.
      [detailUrl("3")]: page(JSON.stringify({ data: { displayJobId: "R9" } })),
      [detailUrl("4")]: page("error", 500),
      // 5 answers 410: taken down.
    });
    const result = await collectEightfoldJobsResult(config, options);
    expect(result.jobs).toEqual([
      expect.objectContaining({
        externalId: "R1",
        title: "Engineer 1",
        url: `${SITE}/careers/job/1`,
        postedAt: null,
        workMode: null,
        employmentType: null,
      }),
      expect.objectContaining({
        externalId: "R2",
        title: "Technician",
        url: `${SITE}/careers/job/2`,
        description: null,
      }),
    ]);
    expect(
      result.detailFailures.map((failure) => [
        failure.externalId,
        failure.code,
      ]),
    ).toEqual([
      ["R3", "invalid_response"],
      ["R4", "http"],
    ]);
    expect(result.goneDetails.map((failure) => failure.externalId)).toEqual([
      "R5",
    ]);
    expect(result.status).toBe("partial");
  });
});

describe("career-site sitemap failures and edges", () => {
  const SITE = "https://www.sitemap.example";
  const SITEMAP = `${SITE}/jobs-sitemap.xml`;
  const PLACED =
    "^/job/[^/]+/(?<place>[a-z0-9-]+)-(?<state>[a-z]{2})/(?<id>\\d+)/?$";
  const urlset = (locs: string[]) =>
    `<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${locs
      .map((loc) => `<url><loc>${loc}</loc></url>`)
      .join("")}</urlset>`;
  const posting = (fields: string) => page(jsonLdPage(fields));

  it("refuses a sitemap that is not https", async () => {
    await expect(
      collectJsonLdSitemapJobsResult({
        sitemapUrl: "http://www.sitemap.example/s.xml",
        jobPathPattern: PLACED,
      }),
    ).rejects.toThrow("Invalid sitemap");
  });

  it("fails when the sitemap is missing, not a urlset, challenged or refused by robots", async () => {
    const config = { sitemapUrl: SITEMAP, jobPathPattern: PLACED };
    const missing = await collectJsonLdSitemapJobsResult(
      config,
      serve({}).options,
    );
    expect(missing.status).toBe("failed");
    expect(missing.failures[0]).toMatchObject({
      kind: "listing",
      httpStatus: 410,
    });

    const index = await collectJsonLdSitemapJobsResult(
      config,
      serve({
        [SITEMAP]: page('<?xml version="1.0"?><sitemapindex></sitemapindex>'),
      }).options,
    );
    expect(index.failures[0]).toMatchObject({ code: "invalid_response" });

    const challenged = await collectJsonLdSitemapJobsResult(
      config,
      serve({ [SITEMAP]: page("challenge", 403, true) }).options,
    );
    expect(challenged.failures[0]).toMatchObject({ code: "challenged" });

    const refused = await collectJsonLdSitemapJobsResult(config, {
      ...serve({ [SITEMAP]: page(urlset([])) }).options,
      robots: disallowing("/jobs-sitemap.xml"),
    });
    expect(refused.failures[0]).toMatchObject({ code: "robots_disallowed" });
  });

  it("reads every posting when the path names no place, and bounds the reads", async () => {
    const ids = ["1", "2", "3"];
    const { options, requested } = serve({
      [SITEMAP]: page(
        urlset([
          ...ids.map((id) => `${SITE}/postings/${id}`),
          `${SITE}/postings/1`,
          "https://other.example/postings/9",
          `${SITE}/about/`,
        ]),
      ),
      [`${SITE}/postings/1`]: posting(
        JSON.stringify({
          title: "Cashier",
          jobLocation: {
            "@type": "Place",
            address: { addressLocality: "Buffalo", addressRegion: "NY" },
          },
          validThrough: "2026-12-01T23:59",
        }),
      ),
      [`${SITE}/postings/2`]: page("<html>No posting</html>"),
    });
    const result = await collectJsonLdSitemapJobsResult(
      {
        sitemapUrl: SITEMAP,
        jobPathPattern: "^/postings/(?<id>\\d+)$",
        maxJobs: 2,
      },
      options,
    );
    expect(requested).toHaveLength(3);
    expect(result.truncated).toBe(true);
    expect(result.failures[0]?.message).toContain("names 3 postings in scope");
    expect(result.jobs).toEqual([
      expect.objectContaining({
        externalId: "1",
        postedAt: null,
        deadline: "2026-12-01",
        pay: null,
        employmentType: null,
      }),
    ]);
    expect(result.evidence?.notes?.[0]).toContain(": 1.");
  });

  it("places a posting from its path when its page states no place", async () => {
    const { options } = serve({
      [SITEMAP]: page(
        urlset([
          `${SITE}/job/cashier/north-tonawanda-ny/11/`,
          `${SITE}/job/cashier/rochester-ny/12/`,
          `${SITE}/job/cashier/amherst-ny/13/`,
        ]),
      ),
      [`${SITE}/job/cashier/north-tonawanda-ny/11/`]: posting(
        JSON.stringify({ title: "Cashier" }),
      ),
      [`${SITE}/job/cashier/amherst-ny/13/`]: page("error", 500),
    });
    const result = await collectJsonLdSitemapJobsResult(
      { sitemapUrl: SITEMAP, jobPathPattern: PLACED },
      options,
    );
    expect(result.jobs.map((job) => [job.externalId, job.location])).toEqual([
      ["11", "north tonawanda, NY"],
    ]);
    expect(result.evidence?.outOfScopeCount).toBe(1);
    expect(result.detailFailures.map((failure) => failure.externalId)).toEqual([
      "13",
    ]);
    expect(
      sitemapPostings(
        urlset([`${SITE}/job/x/buffalo-ny/1/`]),
        SITE,
        new RegExp(PLACED, "u"),
      ),
    ).toEqual([
      {
        url: `${SITE}/job/x/buffalo-ny/1/`,
        id: "1",
        state: "ny",
        lastmod: null,
        place: "buffalo, NY",
      },
    ]);
  });
});

describe("TalentBrew failures and edges", () => {
  const SITE = "https://careers.talentbrew.example";
  const PATH = "/location/new-york-jobs/47428/6252001-5128638/3";
  const FIRST = `${SITE}${PATH}`;
  const config = { siteUrl: SITE, locationPath: PATH, organization: "Petco" };
  const list = (total: number, pages: number, rows: string) =>
    page(
      `<section data-total-results="${total}" data-total-pages="${pages}"></section>${rows}`,
    );
  const row = (id: string, place?: string, title = `Job ${id}`) =>
    `<li><a href="/job/x/y/47428/${id}" data-job-id="${id}">${title}</a>${
      place === undefined ? "" : `<span class="job-location">${place}</span>`
    }</li>`;

  it("refuses a site that is not https or a path that is not absolute", async () => {
    await expect(
      collectTalentBrewJobsResult({
        ...config,
        siteUrl: "http://careers.talentbrew.example",
      }),
    ).rejects.toThrow("Invalid TalentBrew site");
    await expect(
      collectTalentBrewJobsResult({
        ...config,
        locationPath: "location/new-york-jobs",
      }),
    ).rejects.toThrow("Invalid TalentBrew site");
  });

  it("fails on a page error, a page without totals, a challenge and a robots refusal", async () => {
    const error = await collectTalentBrewJobsResult(
      config,
      serve({ [FIRST]: page("x", 500) }).options,
    );
    expect(error.status).toBe("failed");
    expect(error.failures[0]).toMatchObject({
      kind: "listing",
      httpStatus: 500,
    });

    const bare = await collectTalentBrewJobsResult(
      config,
      serve({ [FIRST]: page("<html>No results block</html>") }).options,
    );
    expect(bare.failures[0]).toMatchObject({ code: "invalid_response" });

    const challenged = await collectTalentBrewJobsResult(
      config,
      serve({ [FIRST]: page("challenge", 403, true) }).options,
    );
    expect(challenged.failures[0]).toMatchObject({ code: "challenged" });

    const refused = await collectTalentBrewJobsResult(config, {
      ...serve({}).options,
      robots: disallowing("/location/"),
    });
    expect(refused.failures[0]).toMatchObject({ code: "robots_disallowed" });
  });

  it("stops at its page limit, and reports a short read", async () => {
    const capped = serve({ [FIRST]: list(30, 3, row("1", "Rochester, NY")) });
    const bounded = await collectTalentBrewJobsResult(
      { ...config, maxPages: 1 },
      capped.options,
    );
    expect(capped.requested).toEqual([FIRST]);
    expect(bounded.truncated).toBe(true);
    expect(bounded.failures[0]?.message).toContain("showed 1 of 30");

    const short = serve({ [FIRST]: list(2, 1, row("1", "Rochester, NY")) });
    const result = await collectTalentBrewJobsResult(config, short.options);
    // One more pass, then a partial read.
    expect(short.requested).toEqual([FIRST, FIRST]);
    expect(result.truncated).toBe(true);
  });

  it("reads unplaced postings' pages, and takes pay only from a readable pay line", async () => {
    const posting = (id: string, extra: string) =>
      page(
        extra +
          jsonLdPage(
            JSON.stringify({
              title: `Job ${id}`,
              jobLocation: {
                "@type": "Place",
                address: { addressLocality: "Batavia", addressRegion: "NY" },
              },
            }),
          ),
      );
    const { options } = serve({
      [FIRST]: list(
        5,
        1,
        [
          row("1", "Batavia, NY"),
          row("2"),
          row("3", "Amherst, NY", ""),
          row("4", "Depew, NY"),
          row("5", "Lockport, NY"),
        ].join(""),
      ),
      // No pay line on the page: no pay.
      [`${SITE}/job/x/y/47428/1`]: posting("1", ""),
      // The pay line is blank: no pay.
      [`${SITE}/job/x/y/47428/2`]: posting(
        "2",
        "<dl><dt>Starting Pay</dt><dd>  </dd></dl>",
      ),
      [`${SITE}/job/x/y/47428/3`]: page("<html>No posting</html>"),
      [`${SITE}/job/x/y/47428/4`]: page("error", 500),
      // 5 answers 410: taken down.
    });
    const result = await collectTalentBrewJobsResult(
      { ...config, payLabel: "Starting Pay" },
      options,
    );
    expect(
      result.jobs.map((job) => [job.externalId, job.pay, job.title]),
    ).toEqual([
      ["1", null, "Job 1"],
      ["2", null, "Job 2"],
    ]);
    expect(result.evidence?.notes?.[0]).toContain(": 1.");
    expect(result.detailFailures.map((failure) => failure.externalId)).toEqual([
      "4",
    ]);
    expect(result.goneDetails.map((failure) => failure.externalId)).toEqual([
      "5",
    ]);
  });

  it("parses labels, entities and rows without a place", () => {
    expect(
      talentBrewLabeledValue(
        "<dt>Pay (USD)</dt><dd>$18 &amp; up</dd>",
        "Pay (USD)",
      ),
    ).toBe("$18 & up");
    expect(
      talentBrewLabeledValue("<dt>Shift</dt><dd>Nights</dd>", "Pay"),
    ).toBeNull();
    expect(
      talentBrewLocationPage(
        `<i data-total-results="1" data-total-pages="1"></i><a href="/job/a/b/1/7" data-job-id="7">Baker&#39;s Aide</a>`,
      ).listings,
    ).toEqual([
      {
        path: "/job/a/b/1/7",
        jobId: "7",
        title: "Baker's Aide",
        location: null,
      },
    ]);
  });
});

describe("employer boards that replaced inaccessible sources", () => {
  it("keeps a Rochester facility's WNY branding out of its location", () => {
    const html = jsonLdPage(
      JSON.stringify({
        title: "Nurse",
        jobLocation: {
          name: "WNY - Breast Center",
          address: {
            addressLocality: "Rochester",
            addressRegion: "New York",
            streetAddress: "1425 Portland Avenue",
          },
        },
      }),
    );
    expect(
      extractJsonLdJobPostingsWithEvidence(html, "https://example.org/job/1")
        .jobs[0]?.location,
    ).toMatchObject({
      raw: "Rochester, New York",
      city: "Rochester",
      address: "1425 Portland Avenue",
    });
  });

  it("reads Rochester Regional Health's encoded JSON-LD type and keeps the Workday requisition", async () => {
    const config = AUTOMATED_COLLECTOR_CONFIGS.find(
      (c) => c.organization === "Rochester Regional Health",
    );
    if (config?.adapter !== "jsonld-sitemap") {
      throw new Error("Expected the employer sitemap");
    }
    const url =
      "https://careers.rochesterregional.org/career-opportunities/req_123456/nurse/";
    const { options } = serve({
      [config.sitemapUrl]: page(
        "<urlset><url><loc>" + url + "</loc></url></urlset>",
      ),
      [url]: page(
        jsonLdPage(
          JSON.stringify({
            identifier: "REQ_123456",
            title: "Nurse",
            hiringOrganization: { name: "Rochester Regional Health Careers" },
            jobLocation: {
              address: {
                addressLocality: "Batavia",
                addressRegion: "New York",
              },
            },
          }),
        ).replace("ld+json", "ld&#x2B;json"),
      ),
    });
    const result = await collectJsonLdSitemapJobsResult(config, options);
    expect(result.jobs).toMatchObject([
      {
        externalId: "REQ_123456",
        employer: "Rochester Regional Health",
        location: { city: "Batavia" },
        url,
      },
    ]);
  });

  const boardUrl = "https://agency.example/university";
  const config = { boardUrl, organization: "Canisius University" };
  const card = (id: string) =>
    '<div class="jobs-listing-card"><a class="job-title" href="/job/' +
    id +
    '">Role</a><a href="/job/' +
    id +
    '">Details</a></div>';
  it("reads one posting per Loxo card, rejecting other clients and mismatched jobs", async () => {
    const listing = (id: string, name: string) =>
      page(
        jsonLdPage(
          JSON.stringify({
            title: "Coach",
            url: "https://client.example/job/" + id,
            hiringOrganization: { name },
          }),
        ),
      );
    const { options, requested } = serve({
      [boardUrl]: page(card("a==") + card("b") + card("c")),
      "https://agency.example/job/a==": listing("a==", config.organization),
      "https://agency.example/job/b": listing("b", "Another employer"),
      "https://agency.example/job/c": listing("different", config.organization),
    });
    const result = await collectLoxoJobsResult(config, options);
    expect(requested).toHaveLength(4);
    expect(result.status).toBe("partial");
    expect(result.jobs).toMatchObject([
      { title: "Coach", url: "https://agency.example/job/a==" },
    ]);
    expect(result.detailFailures).toHaveLength(2);
  });
  it.each(["", card("x") + '<a rel="next">Next</a>', card("../outside")])(
    "does not close jobs from an unreadable or incomplete board %s",
    async (html) => {
      const { options, requested } = serve({ [boardUrl]: page(html) });
      expect((await collectLoxoJobsResult(config, options)).status).toBe(
        "failed",
      );
      expect(requested).toEqual([boardUrl]);
    },
  );

  const siteUrl = "https://storage.example";
  const api = siteUrl + "/api/mcp/jobs?tool=";
  const search = (n: number) => api + "search_jobs&page=" + n + "&pageSize=100";
  const remoteRow = {
    requisitionId: "A",
    title: "Manager",
    location: "Akron, Ohio, US",
    applyUrl: "https://wd5.myworkday.com/extraspace/d/inst/other",
  };
  const localRow = {
    requisitionId: "B",
    title: "Technician",
    location: "Buffalo, New York, US",
  };
  const response = <T>(data: T) => page(JSON.stringify(data));
  const first = response({ page: 1, totalCount: 2, results: [remoteRow] });
  const second = response({ page: 2, totalCount: 2, results: [localRow] });
  const applyUrl =
    "https://extraspace.wd5.myworkdayjobs.com/ESS_External/job/Buffalo-NY/Technician_B/apply";
  const extraDetail = {
    client: "Extra Space Storage",
    requisitionId: "B",
    applyUrl,
    description: "IT support",
    salaryMin: 23,
    salaryMax: 23,
    salRateType: "HOUR",
  };
  it("pages through Extra Space's national results and verifies only WNY details", async () => {
    const { options, requested } = serve({
      [search(1)]: first,
      [search(2)]: second,
      [api + "get_job&jobId=B"]: response({ result: extraDetail }),
    });
    const result = await collectExtraSpaceJobsResult({ siteUrl }, options);
    expect(requested).toEqual([search(1), search(2), api + "get_job&jobId=B"]);
    expect(result.status).toBe("complete");
    expect(result.jobs).toMatchObject([
      {
        externalId: "B",
        applicationUrl: applyUrl,
        pay: { min: 23, period: "hour" },
      },
    ]);
    expect(result.evidence).toMatchObject({
      sourceTotal: 2,
      outOfScopeCount: 1,
    });
  });
  it("reports repeated pages and unreadable listings as incomplete", async () => {
    for (const body of [first, page("bad")]) {
      const { options } = serve({ [search(1)]: first, [search(2)]: body });
      expect(
        (await collectExtraSpaceJobsResult({ siteUrl }, options)).status,
      ).toBe("failed");
    }
  });
  it("withholds the wrong requisition without treating it as a closure", async () => {
    const { options } = serve({
      [search(1)]: first,
      [search(2)]: second,
      [api + "get_job&jobId=B"]: response({
        result: { ...extraDetail, requisitionId: "C" },
      }),
    });
    const result = await collectExtraSpaceJobsResult({ siteUrl }, options);
    expect(result.jobs).toEqual([]);
    expect(result.detailFailures).toMatchObject([{ externalId: "B" }]);
  });
});

describe("DirectEmployers employer searches", () => {
  const siteUrl = "https://dejobs.org";
  const config = {
    siteUrl,
    company: "General Motors",
    organization: "General Motors",
  };
  const search = (n: number) =>
    siteUrl +
    "/api/v1/solr/search?location=New+York&company=General+Motors&page=" +
    n;
  const row = {
    guid: "A".repeat(32),
    reqid: "JR-1234",
    company_member: true,
    company_exact: config.company,
    location_exact: "Buffalo, NY",
    state_short: "NY",
    title_exact: "Engineer",
    title_slug: "engineer_senior",
    description: "Manufacturing engineer",
    date_new: "2026-12-11",
  };
  const result = (n: number, more: boolean, rows: (typeof row)[], total = 3) =>
    page(
      JSON.stringify({
        pagination: { page: n, has_more_pages: more, total },
        jobs: rows,
      }),
    );
  it("checks the full inventory and combines only local locations under the employer requisition", async () => {
    const { options } = serve({
      [search(1)]: result(1, true, [
        row,
        { ...row, guid: "B".repeat(32), location_exact: "Albany, NY" },
      ]),
      [search(2)]: result(2, false, [
        { ...row, guid: "C".repeat(32), location_exact: "Lockport, NY" },
      ]),
    });
    const collected = await collectDirectEmployersJobsResult(config, options);
    expect(collected.status).toBe("complete");
    expect(collected.jobs).toMatchObject([
      {
        externalId: row.reqid,
        location: "Buffalo, NY; Lockport, NY",
        url: siteUrl + "/buffalo-ny/engineer_senior/" + row.guid + "/job/",
      },
    ]);
    expect(collected.jobs[0]?.postedAt).toBeUndefined();
  });
  it.each(
    [
      [{ ...row, company_exact: "Other" }],
      [{ ...row, company_member: false }],
      [row, row],
      [row],
      [],
    ].map((rows) => ({ rows })),
  )("rejects invalid or incomplete inventories", async ({ rows }) => {
    const { options } = serve({ [search(1)]: result(1, false, rows) });
    expect(
      (await collectDirectEmployersJobsResult(config, options)).status,
    ).not.toBe("complete");
  });
  it("refuses a mismatched page or an unavailable employer board", async () => {
    for (const body of [result(2, true, [row]), page("gone", 503)]) {
      const { options } = serve({
        "https://example.org/api/v1/solr/search?location=New+York&page=1": body,
      });
      expect(
        (
          await collectDirectEmployersJobsResult(
            { ...config, siteUrl: "https://example.org" },
            options,
          )
        ).status,
      ).toBe("failed");
    }
  });
});
