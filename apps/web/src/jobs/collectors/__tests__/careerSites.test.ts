// @vitest-environment jsdom
import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";

import { AUTOMATED_COLLECTOR_CONFIGS } from "../../collectorConfigs";
import { collectEightfoldJobsResult } from "../eightfold";
import {
  collectJsonLdListJobsResult,
  collectJsonLdSitemapJobsResult,
} from "../jsonldSitemap";
import { collectParadoxJobsResult } from "../paradox";
import { collectPhenomJobsResult, phenomSearchPage } from "../phenom";
import {
  collectTalentBrewJobsResult,
  talentBrewLocationPage,
} from "../talentbrew";
import { collectTargetJobsResult } from "../corporateJobSearch";

import type { CollectorResponse } from "@/lib/http/collectionTypes";
import {
  CAREER_SITE_HOSTS,
  CRAWL_DELAY_HOSTS,
  hostLimit,
} from "@/lib/http/hostThrottle";
import { allowAllRobots } from "@/lib/http/robots";

function page(body: string, status = 200): CollectorResponse {
  return {
    ok: status < 400,
    status,
    headers: { get: () => String(Buffer.byteLength(body)) },
    text: async () => body,
  };
}

/**
 * Serves `pages` by URL; a URL in `sequences` answers its responses in turn,
 * then repeats the last. Anything else is a closed posting (410).
 */
function fetchOptions(
  pages: Record<string, CollectorResponse>,
  sequences: Record<string, CollectorResponse[]> = {},
) {
  const requested: string[] = [];
  return {
    requested,
    options: {
      robots: allowAllRobots,
      retries: 0,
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

/** A page carrying one JobPosting, from the posting's fields as JSON. */
function jsonLdPage(fields: string): string {
  const posting = `{"@context":"http://schema.org","@type":"JobPosting",${fields.slice(1)}`;
  return `<html><head><script type="application/ld+json">${posting}</script></head><body></body></html>`;
}

describe("Phenom career sites", () => {
  const SITE = "https://jobs.phenom.example";
  const BASE = `${SITE}/us/en`;
  function ddo(json: string): string {
    return `<html><script>phApp.ddo = ${json}; phApp.sessionParams = {};</script></html>`;
  }
  function search(
    total: number,
    jobs: unknown[],
    cities: Record<string, number> = {},
  ) {
    return ddo(
      JSON.stringify({
        eagerLoadRefineSearch: {
          totalHits: total,
          data: { jobs, aggregations: [{ field: "city", value: cities }] },
        },
      }),
    );
  }
  const buffalo = {
    jobId: "R-0618201",
    title: "Salesperson",
    city: "Buffalo",
    state: "New York",
    country: "United States",
    address: "1 Main St",
  };
  const rochester = { ...buffalo, jobId: "R-1", city: "Rochester" };
  const hamburgPa = {
    ...buffalo,
    jobId: "R-2",
    city: "Hamburg",
    state: "Pennsylvania",
  };
  const multi = {
    ...buffalo,
    jobId: "R-3",
    city: "Erie",
    state: "Pennsylvania",
    multi_location: [
      "Erie, Pennsylvania, United States",
      "Hamburg, New York, United States",
    ],
  };

  it("reads the state's WNY cities one by one and keeps the requisition id", async () => {
    const { options, requested } = fetchOptions({
      [`${BASE}/search-results?qstate=New+York`]: page(
        search(900, [rochester], { Buffalo: 1, Rochester: 40, Hamburg: 2 }),
      ),
      [`${BASE}/search-results?qstate=New+York&qcity=Buffalo&size=100`]: page(
        search(1, [buffalo]),
      ),
      [`${BASE}/search-results?qstate=New+York&qcity=Hamburg&size=100`]: page(
        search(2, [hamburgPa, multi]),
      ),
      [`${BASE}/job/R-0618201`]: page(
        ddo(
          JSON.stringify({
            jobDetail: {
              data: {
                job: {
                  jobId: "R-0618201",
                  title: "Salesperson",
                  description: "<p>Pay Range: $15.00 - $17.00</p>",
                  type: "Part time",
                  remote: "On-Site",
                  postedDate: "2026-11-14T00:00:00.000+0000",
                },
              },
            },
          }),
        ),
      ),
    });
    const result = await collectPhenomJobsResult(
      {
        siteUrl: SITE,
        states: ["New York"],
        organization: "Advance Auto Parts",
      },
      options,
    );
    // Rochester is never read city by city; R-3 is read and then gone (410).
    expect(requested).not.toContain(
      `${BASE}/search-results?qstate=New+York&qcity=Rochester&size=100`,
    );
    expect(result.jobs).toHaveLength(1);
    expect(result.jobs[0]).toMatchObject({
      externalId: "R-0618201",
      url: `${BASE}/job/R-0618201`,
      employmentType: "part_time",
      postedAt: "2026-11-14",
      pay: null,
      location: { city: "Buffalo", region: "New York" },
    });
    expect(result.goneDetails.map((failure) => failure.externalId)).toEqual([
      "R-3",
    ]);
    expect(result.status).toBe("complete");
    expect(result.evidence?.outOfScopeCount).toBe(1);
  });

  it("pages a city again when equal-rank postings traded places, then reports a short read", async () => {
    const first = { ...buffalo, jobId: "R-A" };
    const city = `${BASE}/search-results?qstate=New+York&qcity=Buffalo&size=100`;
    const { options, requested } = fetchOptions({
      [`${BASE}/search-results?qstate=New+York`]: page(
        search(2, [], { Buffalo: 2 }),
      ),
      // Each read of the city shows one of its two postings twice.
      [city]: page(search(2, [first])),
      [`${city}&from=1`]: page(search(2, [first])),
    });
    const result = await collectPhenomJobsResult(
      { siteUrl: SITE, states: ["New York"] },
      options,
    );
    expect(requested.filter((url) => url === city)).toHaveLength(2);
    expect(result.truncated).toBe(true);
    expect(result.failures[0]?.message).toContain("showed 1 of 2");
  });

  it("rejects a page without phApp.ddo search results", () => {
    expect(() => phenomSearchPage("<html></html>")).toThrow("phApp.ddo");
  });
});

describe("Eightfold career sites", () => {
  const SITE = "https://jobs.eightfold.example";
  function search(start: number) {
    return `${SITE}/api/pcsx/search?${new URLSearchParams({
      domain: "ngc.com",
      query: "",
      location: "Buffalo, NY",
      start: String(start),
      sort_by: "distance",
      filter_distance: "160",
      filter_include_remote: "0",
    })}`;
  }
  const position = (id: string, place: string) => ({
    id: Number(id.slice(1)),
    displayJobId: id,
    name: `Engineer ${id}`,
    standardizedLocations: [place],
    workLocationOption: "onsite",
    postedTs: 1793836800,
    positionUrl: `/careers/job/${id.slice(1)}`,
  });

  it("keeps WNY positions with their text and drops the rest", async () => {
    const { options } = fetchOptions({
      [search(0)]: page(
        JSON.stringify({
          data: {
            count: 2,
            positions: [
              position("R10", "Buffalo, NY, US"),
              position("R11", "Erie, PA, US"),
            ],
          },
        }),
      ),
      [`${SITE}/api/pcsx/position_details?position_id=10&domain=ngc.com&hl=en`]:
        page(
          JSON.stringify({
            data: {
              displayJobId: "R10",
              name: "Engineer R10",
              jobDescription: "<p>Build radar.</p>",
              publicUrl: `${SITE}/careers/job/10`,
            },
          }),
        ),
    });
    const result = await collectEightfoldJobsResult(
      { siteUrl: SITE, domain: "ngc.com", location: "Buffalo, NY" },
      options,
    );
    expect(result.status).toBe("complete");
    expect(result.jobs).toEqual([
      expect.objectContaining({
        externalId: "R10",
        url: `${SITE}/careers/job/10`,
        description: "<p>Build radar.</p>",
        location: "Buffalo, NY, US",
        workMode: "onsite",
        postedAt: "2026-11-05",
      }),
    ]);
    expect(result.evidence?.outOfScopeCount).toBe(1);
  });
});

describe("TalentBrew location pages", () => {
  const SITE = "https://careers.talentbrew.example";
  const PATH = "/location/new-york-jobs/47428/6252001-5128638/3";
  // Two tenants' markup: the place in a span inside the link, or in a list
  // after it.
  const listPage = (page_: number, total: number) => `
    <section id="search-results" data-total-results="${total}" data-total-pages="2" data-current-page="${page_}"></section>
    ${
      page_ === 1
        ? `<li><a href="/en/job/amherst/stocker/1839/101" data-job-id="101"><h2>Overnight Stocker</h2><span class="job-location">Amherst, NY</span></a></li>
           <li><a href="/en/job/rochester/cashier/1839/102" data-job-id="102"><h2>Cashier</h2><span class="job-location">Rochester, NY</span></a></li>`
        : `<li><h2><a class="job-link" href="/job/batavia/groomer/47428/103" data-job-id="103" id="job-103">Groomer</a></h2>
           <ul><li class="search-results-list__job-info job-location"> 4226 Veteran's Memorial Dr, Batavia, NY 14020 United States </li></ul></li>`
    }`;

  it("parses both markups and reads only the WNY postings' pages", async () => {
    expect(talentBrewLocationPage(listPage(1, 3)).listings).toEqual([
      {
        path: "/en/job/amherst/stocker/1839/101",
        jobId: "101",
        title: "Overnight Stocker",
        location: "Amherst, NY",
      },
      {
        path: "/en/job/rochester/cashier/1839/102",
        jobId: "102",
        title: "Cashier",
        location: "Rochester, NY",
      },
    ]);
    const posting = (id: string, city: string, payLine = "") =>
      page(
        payLine +
          jsonLdPage(
            JSON.stringify({
              title: `Job ${id}`,
              identifier: {
                "@type": "PropertyValue",
                name: "Job ID",
                value: `R${id}`,
              },
              hiringOrganization: { "@type": "Organization", name: "Petco" },
              employmentType: "Part time",
              datePosted: "2026-07-25",
              baseSalary: {
                "@type": "MonetaryAmount",
                currency: "",
                value: { "@type": "QuantitativeValue", unitText: "" },
              },
              jobLocation: [
                {
                  "@type": "Place",
                  address: { addressLocality: city, addressRegion: "New York" },
                },
              ],
            }),
          ),
      );
    const { options, requested } = fetchOptions({
      [`${SITE}${PATH}`]: page(listPage(1, 3)),
      [`${SITE}${PATH}/2`]: page(listPage(2, 3)),
      [`${SITE}/en/job/amherst/stocker/1839/101`]: posting(
        "101",
        "Amherst",
        "<dl><div><dt>Address</dt><dd>675 Alberta Drive</dd></div><div><dt>Starting Pay</dt> <dd>$18.50 - $19 / hour</dd></div></dl>",
      ),
      [`${SITE}/job/batavia/groomer/47428/103`]: posting("103", "Batavia"),
    });
    const result = await collectTalentBrewJobsResult(
      {
        siteUrl: SITE,
        locationPath: PATH,
        organization: "Petco",
        payLabel: "Starting Pay",
      },
      options,
    );
    expect(requested).not.toContain(
      `${SITE}/en/job/rochester/cashier/1839/102`,
    );
    expect(result.status).toBe("complete");
    expect(
      result.jobs.map((job) => [job.externalId, job.employmentType]),
    ).toEqual([
      ["R101", "part_time"],
      ["R103", "part_time"],
    ]);
    // The page's own pay line is the stated pay; an empty baseSalary is none.
    expect(result.jobs.map((job) => job.pay)).toEqual([
      "$18.50 - $19 / hour",
      null,
    ]);
  });
});

describe("Target careers search", () => {
  const SITE = "https://corporate.target.example";
  it("pages the search by distance and reads the WNY postings' pages", async () => {
    const doc = (id: string, city: string, state: string) => ({
      document: {
        requisitionid: id,
        title: `Guest Advocate ${id}`,
        url: `/jobs/w03/${id}/guest-advocate`,
        city,
        stateabbreviated: state,
        scheduletype: "Part-time",
        dateposted: "2026-09-23T00:00:00Z",
      },
    });
    const { options } = fetchOptions(
      {
        [`${SITE}/jobs/w03/R1/guest-advocate`]: page(
          jsonLdPage(
            JSON.stringify({
              identifier: "R1",
              title: "Guest Advocate R1",
              employmentType: "Part-time",
              datePosted: "2026-09-23",
              validThrough: "12/10/2026",
              description:
                "&lt;p&gt;Starting Hourly Rate: $17.00 USD per hour&lt;/p&gt;",
              jobLocation: {
                "@type": "Place",
                address: {
                  addressLocality: "Buffalo",
                  addressRegion: "New York",
                },
              },
            }),
          ),
        ),
      },
      {
        [`${SITE}/api/jobsearch`]: [
          page(
            JSON.stringify({ count: 2, results: [doc("R1", "Buffalo", "NY")] }),
          ),
          page(
            JSON.stringify({ count: 2, results: [doc("R2", "Erie", "PA")] }),
          ),
        ],
      },
    );
    const result = await collectTargetJobsResult(
      {
        siteUrl: SITE,
        latitude: 42.88,
        longitude: -78.87,
        maxDistanceKm: 200,
        organization: "Target",
      },
      options,
    );
    expect(result.status).toBe("complete");
    expect(result.jobs).toEqual([
      expect.objectContaining({
        externalId: "R1",
        url: `${SITE}/jobs/w03/R1/guest-advocate`,
        employmentType: "part_time",
        postedAt: "2026-09-23",
        deadline: "2026-12-10",
        pay: null,
      }),
    ]);
    expect(result.evidence?.outOfScopeCount).toBe(1);
  });
});

describe("career-site sitemaps with JobPosting pages", () => {
  const SITE = "https://www.sitemap.example";
  it("reads only the postings whose path places them in WNY", async () => {
    const sitemap = `<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
      <url><loc>${SITE}/job/cashier/amherst-ny/202640049/</loc></url>
      <url><loc>${SITE}/job/cashier/victor-ny/202640050/</loc></url>
      <url><loc>${SITE}/job/cashier/hamburg-pa/202640051/</loc></url>
      <url><loc>${SITE}/about/</loc></url>
    </urlset>`;
    const { options, requested } = fetchOptions({
      [`${SITE}/jobs-sitemap.xml`]: page(sitemap),
      [`${SITE}/job/cashier/amherst-ny/202640049/`]: page(
        jsonLdPage(
          JSON.stringify({
            title: "Retail Cashier",
            identifier: "202640049",
            hiringOrganization: {
              "@type": "Organization",
              name: "DICK'S Sporting Goods",
            },
            employmentType: ["PART_TIME"],
            datePosted: "2026-01-28",
            baseSalary: {
              "@type": "MonetaryAmount",
              currency: "USD",
              value: {
                "@type": "QuantitativeValue",
                unitText: "HOUR",
                minValue: 15.5,
                maxValue: 24.25,
              },
            },
            jobLocation: {
              "@type": "Place",
              address: { addressLocality: "Amherst", addressRegion: "NY" },
            },
          }),
        ),
      ),
    });
    const result = await collectJsonLdSitemapJobsResult(
      {
        sitemapUrl: `${SITE}/jobs-sitemap.xml`,
        jobPathPattern:
          "^/job/[^/]+/(?<place>[a-z0-9-]+)-(?<state>[a-z]{2})/(?<id>\\d+)/?$",
        states: ["ny"],
        organization: "Dick's Sporting Goods",
      },
      options,
    );
    expect(requested).toHaveLength(2);
    expect(result.status).toBe("complete");
    expect(result.evidence).toMatchObject({
      sourceTotal: 3,
      outOfScopeCount: 2,
    });
    expect(result.jobs[0]).toMatchObject({
      externalId: "202640049",
      employmentType: "part_time",
      pay: { min: 15.5, max: 24.25, period: "hour", provenance: "disclosed" },
    });
  });
});

describe("boards that are a page of links to JobPosting pages", () => {
  const SITE = "https://acme.board.example";
  const list = (...ids: number[]) =>
    page(ids.map((id) => `<a href="/jobs/${id}">Job ${id}</a>`).join(""));
  const posting = (id: number, city: string, region: string) =>
    page(
      jsonLdPage(
        JSON.stringify({
          title: `Crew Member ${id}`,
          identifier: String(id),
          datePosted: "2026-12-01",
          hiringOrganization: { "@type": "Organization", name: "Acme" },
          jobLocation: {
            "@type": "Place",
            address: { addressLocality: city, addressRegion: region },
          },
        }),
      ),
    );
  const config = {
    listUrl: `${SITE}/jobs`,
    jobPathPattern: "^/jobs/(?<id>\\d+)/?$",
    pageParam: "page",
    organization: "Acme",
  };

  it("turns pages until one brings nothing new", async () => {
    const { options, requested } = fetchOptions({
      [`${SITE}/jobs`]: list(1, 2),
      [`${SITE}/jobs?page=2`]: list(2, 3),
      [`${SITE}/jobs?page=3`]: list(3),
      [`${SITE}/jobs/1`]: posting(1, "Buffalo", "NY"),
      [`${SITE}/jobs/2`]: posting(2, "Amherst", "NY"),
      [`${SITE}/jobs/3`]: posting(3, "Lockport", "NY"),
    });
    const result = await collectJsonLdListJobsResult(config, options);
    expect(result.status).toBe("complete");
    expect(result.jobs.map((job) => job.externalId)).toEqual(["1", "2", "3"]);
    expect(requested).toHaveLength(6);
  });

  it("reads a board with no postings as empty", async () => {
    const { options } = fetchOptions({
      [`${SITE}/jobs`]: page("<p>No open positions right now.</p>"),
    });
    expect(await collectJsonLdListJobsResult(config, options)).toMatchObject({
      jobs: [],
    });
  });
});

describe("Paradox career sites", () => {
  const SITE = "https://careers.paradox.example";
  const listPage = (jobs: unknown[], total: number) =>
    `<script>window.__PRELOAD_STATE__ = ${JSON.stringify({ jobSearch: { totalJob: total, jobs } })};</script>`;
  const job = (id: string, city: string) => ({
    requisitionID: id,
    title: `RN ${id}`,
    originalURL: `rn/job/${id}`,
    locations: [
      {
        city,
        state: "New York",
        zipCode: "14787",
        streetAddress: "189 E Main St",
      },
    ],
  });
  it("pages the state filter and keeps postings in WNY places", async () => {
    const filter = "filter%5Bstate%5D=New+York";
    const { options } = fetchOptions({
      [`${SITE}/jobs?${filter}`]: page(
        listPage([job("J1", "Westfield"), job("J2", "Home")], 3),
      ),
      [`${SITE}/jobs/page/2?${filter}`]: page(
        listPage([job("J3", "Buffalo")], 3),
      ),
      [`${SITE}/rn/job/J1`]: page(
        jsonLdPage(
          JSON.stringify({
            title: "RN J1",
            identifier: {
              "@type": "PropertyValue",
              name: "Highmark Health",
              value: "J1",
            },
            datePosted: "2026-11-10T08:25:47.259784+00:00",
            employmentType: ["FULL_TIME"],
          }),
        ),
      ),
      [`${SITE}/rn/job/J3`]: page(
        jsonLdPage(
          JSON.stringify({ title: "RN J3", datePosted: "2026-11-01" }),
        ),
      ),
    });
    const result = await collectParadoxJobsResult(
      {
        siteUrl: SITE,
        states: ["New York"],
        organization: "Highmark Health / Highmark Inc.",
      },
      options,
    );
    expect(result.status).toBe("complete");
    expect(
      result.jobs.map((posting) => [posting.externalId, posting.postedAt]),
    ).toEqual([
      ["J1", "2026-11-10"],
      ["J3", "2026-11-01"],
    ]);
    expect(result.evidence?.outOfScopeCount).toBe(1);
  });
  it("reads an opening made in Paradox, which has no requisition id", async () => {
    const own = { ...job("", "Buffalo"), uniqueID: "PDX_OS_08A4_21971483" };
    const { options } = fetchOptions({
      [`${SITE}/jobs?filter%5Bstate%5D=New+York`]: page(
        listPage([{ ...own, requisitionID: null }], 1),
      ),
      [`${SITE}/rn/job/`]: page(
        jsonLdPage(
          JSON.stringify({ title: "Line Cook", datePosted: "2026-11-01" }),
        ),
      ),
    });
    const result = await collectParadoxJobsResult(
      { siteUrl: SITE, states: ["New York"], organization: "Example Grill" },
      options,
    );
    expect(result.status).toBe("complete");
    expect(result.jobs.map((posting) => posting.externalId)).toEqual([
      "PDX_OS_08A4_21971483",
    ]);
  });
});

describe("career-site sources in the registry", () => {
  const active = AUTOMATED_COLLECTOR_CONFIGS;

  it("paces every career site read page by page", () => {
    const hosts = active.flatMap((config) => {
      switch (config.adapter) {
        case "direct-employers":
        case "extra-space-careers":
        case "phenom-career-site":
        case "eightfold-career-site":
        case "talentbrew-location-pages":
        case "target-job-search":
        case "paradox-career-site":
          return [new URL(config.siteUrl).hostname];
        case "loxo-board":
          return [new URL(config.boardUrl).hostname];
        case "jsonld-sitemap":
          return [new URL(config.sitemapUrl).hostname];
        default:
          return [];
      }
    });
    expect(hosts.length).toBeGreaterThan(0);
    for (const host of hosts) {
      // Add the host to CAREER_SITE_HOSTS, or to CRAWL_DELAY_HOSTS when its
      // robots.txt sets a Crawl-delay.
      expect(
        CAREER_SITE_HOSTS.has(host) || CRAWL_DELAY_HOSTS.has(host),
        host,
      ).toBe(true);
      expect(hostLimit(host).minIntervalMs).toBeGreaterThanOrEqual(1_000);
    }
    expect(hostLimit("www.dickssportinggoods.jobs").minIntervalMs).toBe(10_000);
  });

  it("reads each employer through one source, so a replaced board cannot list twice", () => {
    const organizations = active.map(({ organization }) => organization);
    const repeated = organizations.filter(
      (organization, index) => organizations.indexOf(organization) !== index,
    );
    // An employer moving off a board changes that source's collector in
    // place (same sourceId, same requisition ids); it does not add a source.
    expect(repeated).toEqual([]);
  });

  it("reads each board through one source", () => {
    // What a source reads, without its labels and read limits: two sources
    // with the same reading list the same postings twice (on 11/18 a second
    // Roswell Park Care Network source repeated the RPCI Oncology board).
    const readings = AUTOMATED_COLLECTOR_CONFIGS.map((config) => {
      const {
        sourceId: _sourceId,
        canonicalSourceId: _canonicalSourceId,
        organization: _organization,
        sourceUrl: _sourceUrl,
        sourceTier: _sourceTier,
        sector: _sector,
        geography: _geography,
        platform: _platform,
        source: _source,
        opportunityKind: _opportunityKind,
        ...reading
      } = config;
      const { maxJobs: _maxJobs, ...rest } = { maxJobs: 0, ...reading };
      return JSON.stringify(rest);
    });
    const repeated = readings.filter(
      (reading, index) => readings.indexOf(reading) !== index,
    );
    expect(repeated).toEqual([]);
  });
});
