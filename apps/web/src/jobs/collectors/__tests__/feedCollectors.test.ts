import "@/lib/http/testRobots";

import type { CollectorFetcher } from "@/lib/http/collectionTypes";
import { collectFindlyJobsResult } from "../findly";
import { collectInforLandmarkJobsResult } from "../infor";
import {
  collectIcimsCareerSiteJobsResult,
  collectIcimsPortalJobsResult,
} from "../icims";
import { normalizeCompensation } from "../../normalize";
import {
  collectPeopleAdminAtomJobsResult,
  postingPageFacts,
} from "../peopleadmin";
import {
  collectSuccessFactorsRssJobsResult,
  successFactorsPostingPage as successFactorsPostingPageFacts,
} from "../successfactors";
import { collectUkgRecruitingJobsResult } from "../ukg";
import {
  collectWordPressRestJobsResult,
  postingPageDetail,
} from "../wordpress";
import { sourceTotalFromHtml } from "../xml";
import {
  buffaloStatePostingPage,
  findlySearchResults,
  icimsCareerSiteJobs,
  icimsJobPage,
  icimsSitemap,
  inforListPage,
  inforListRow,
  inforPostingForm,
  peopleAdminAtom,
  peopleAdminSearchPage,
  successFactorsPostingPage,
  successFactorsSearchPage,
  successFactorsTableRow,
  successFactorsTileSearchPage,
  ubPostingPage,
  ukgDetailPage,
  ukgOpportunities,
  westHerrPositionPage,
  wordPressPositions,
} from "./feedFixtures";

function textResponse(body: string, headers: Record<string, string> = {}) {
  const lowered = new Map(
    Object.entries({
      "content-length": String(new TextEncoder().encode(body).byteLength),
      ...headers,
    }).map(([key, value]) => [key.toLowerCase(), value]),
  );
  return {
    ok: true,
    status: 200,
    headers: { get: (name: string) => lowered.get(name.toLowerCase()) ?? null },
    text: async () => body,
  };
}

describe("SuccessFactors career-site collector", () => {
  const config = {
    siteUrl: "https://careers.northeastgrocery.com/Tops",
    sourceId: "tops",
    organization: "Tops Friendly Markets",
  };
  const origin = "https://careers.northeastgrocery.com";
  const search = `${origin}/Tops/search/?q=&locale=en_US`;
  const depewPath =
    "/Tops/job/Depew-Buffalo-Area-Pharmacist-Floater-NY-14043/1423609500/";
  const auburnPath = "/Tops/job/Auburn-Pharmacist-Manager-NY-13021/1404667100/";
  const depewRow = successFactorsTableRow(
    depewPath,
    "Buffalo Area Pharmacist Floater",
    "Depew, NY, US, 14043",
    "Sep 24, 2026",
  );
  const auburnRow = successFactorsTableRow(
    auburnPath,
    "Pharmacist Manager",
    "Auburn, NY, US, 13021",
    "Sep 25, 2026",
  );
  // Another brand's job on the shared host is not this brand's.
  const priceChopperRow = successFactorsTableRow(
    "/PriceChopper/job/W_-Lebanon-Cashier-NH-03784/1354066800/",
    "Cashier",
    "W. Lebanon, NH, US, 03784",
    "Sep 25, 2026",
  );
  const depewPage = successFactorsPostingPage({
    title: "Buffalo Area Pharmacist Floater",
    description:
      "<p>Fill pharmacist shifts across Buffalo-area Tops stores.</p>",
    listed: ["Depew, NY, US, 14043"],
    address: ["Depew", "NY", "14043"],
    datePosted: "Thu Sep 24 07:00:00 UTC 2026",
  });

  function site(pages: Record<string, string>): {
    fetcher: CollectorFetcher;
    calls: string[];
  } {
    const calls: string[] = [];
    const fetcher: CollectorFetcher = async (url) => {
      calls.push(url);
      const body = pages[url];
      return body === undefined
        ? { ...textResponse(""), ok: false, status: 404 }
        : textResponse(body);
    };
    return { fetcher, calls };
  }

  it("lists the brand's search pages and reads each posting page", async () => {
    const { fetcher, calls } = site({
      [search]: successFactorsSearchPage(2, [
        depewRow,
        priceChopperRow,
        auburnRow,
      ]),
      [`${origin}${depewPath}`]: depewPage,
      [`${origin}${auburnPath}`]: successFactorsPostingPage({
        title: "Pharmacist Manager",
        description: "<p>Lead the Auburn pharmacy.</p>",
        listed: ["Auburn, NY, US, 13021"],
        address: ["Auburn", "NY", "13021"],
        datePosted: "Fri Sep 25 07:00:00 UTC 2026",
      }),
    });

    const result = await collectSuccessFactorsRssJobsResult(config, {
      fetcher,
    });

    expect(calls).toEqual([
      search,
      `${origin}${depewPath}`,
      `${origin}${auburnPath}`,
    ]);
    expect(calls.some((url) => url.includes("/services/"))).toBe(false);
    expect(result.status).toBe("complete");
    expect(result.evidence).toEqual({ sourceTotal: 2, outOfScopeCount: 0 });
    expect(result.jobs).toHaveLength(2);
    expect(result.jobs[0]).toMatchObject({
      externalId: "1423609500",
      title: "Buffalo Area Pharmacist Floater",
      location: "Depew, NY, US, 14043",
      employer: "Tops Friendly Markets",
      url: `${origin}${depewPath}`,
      description:
        '<span class="jobdescription"><p>Fill pharmacist shifts across Buffalo-area Tops stores.</p></span>',
      postedAt: "2026-09-24T07:00:00.000Z",
    });
    expect(result.jobs[0]?.applicationUrl).toBe(result.jobs[0]?.url);
  });

  it("asks the site's own place search when one is configured", async () => {
    const { fetcher, calls } = site({
      [`${search}&locationsearch=NY`]: successFactorsSearchPage(1, [depewRow]),
      [`${origin}${depewPath}`]: depewPage,
    });
    const result = await collectSuccessFactorsRssJobsResult(
      { ...config, locationSearch: "NY" },
      { fetcher },
    );
    expect(calls[0]).toBe(`${search}&locationsearch=NY`);
    expect(result.status).toBe("complete");
    expect(result.jobs).toHaveLength(1);
  });

  it("skips posting pages for rows that state an out-of-scope place", async () => {
    const { fetcher, calls } = site({
      [search]: successFactorsSearchPage(2, [depewRow, auburnRow]),
      [`${origin}${depewPath}`]: depewPage,
    });

    const result = await collectSuccessFactorsRssJobsResult(
      {
        ...config,
        listingInScope: (text) => text === null || text.startsWith("Depew"),
      },
      { fetcher },
    );

    expect(calls).toEqual([search, `${origin}${depewPath}`]);
    expect(result.status).toBe("complete");
    expect(result.evidence).toEqual({ sourceTotal: 2, outOfScopeCount: 1 });
  });

  it("keeps the first listed place of a multi-site posting, and the address when the listing names no state", async () => {
    const { fetcher } = site({
      [search]: successFactorsSearchPage(1, [depewRow]),
      [`${origin}${depewPath}`]: successFactorsPostingPage({
        title: "Senior Engineering Manager - Automation",
        description: "<p>Lead automation.</p>",
        listed: ["Buffalo, NY, US, 14213", "Brockton, MA, US, 02302"],
        address: ["Brockton", "MA", "02302"],
        datePosted: "Tue Oct 06 00:00:00 UTC 2026",
      }),
    });
    const multi = await collectSuccessFactorsRssJobsResult(config, {
      fetcher,
    });
    expect(multi.jobs[0]?.location).toBe("Buffalo, NY, US, 14213");

    const nypa = successFactorsPostingPage({
      title: "Protection & Control Engineer I",
      description: "<p>Engineering.</p>",
      listed: ["White Plains, US"],
      address: ["White Plains", "NY", "10601"],
      datePosted: "Mon Oct 26 07:00:00 UTC 2026",
    });
    expect(successFactorsPostingPageFacts(nypa)).toMatchObject({
      title: "Protection & Control Engineer I",
      location: "White Plains, NY, US, 10601",
      postedAt: "2026-10-26T07:00:00.000Z",
    });
    expect(successFactorsPostingPageFacts("<p>Not a posting</p>")).toBeNull();
  });

  it("keeps the listing row when its posting page cannot be read", async () => {
    const { fetcher } = site({
      [search]: successFactorsSearchPage(1, [depewRow]),
      [`${origin}${depewPath}`]: "<html><body>Maintenance</body></html>",
    });

    const result = await collectSuccessFactorsRssJobsResult(config, {
      fetcher,
    });

    expect(result.status).toBe("partial");
    expect(result.detailFailures[0]).toMatchObject({
      code: "invalid_response",
      externalId: "1423609500",
    });
    expect(result.jobs[0]).toMatchObject({
      title: "Buffalo Area Pharmacist Floater",
      location: "Depew, NY, US, 14043",
      description: null,
    });
  });

  it("reads the tile layout's rows", async () => {
    const richSearch = "https://careers.rich.com/search/?q=&locale=en_US";
    const { fetcher, calls } = site({
      [richSearch]: successFactorsTileSearchPage,
    });

    const result = await collectSuccessFactorsRssJobsResult(
      {
        siteUrl: "https://careers.rich.com",
        sourceId: "rich",
        organization: "Rich Products",
        listingInScope: (text) => text === "Buffalo, NY, US",
      },
      { fetcher },
    );

    expect(calls).toEqual([
      richSearch,
      `${richSearch}&startrow=25`,
      "https://careers.rich.com/job/Buffalo-Captain-Atrium-Banquet-NY-14213/1418716100/",
    ]);
    expect(result.evidence).toEqual({ sourceTotal: 152, outOfScopeCount: 1 });
    expect(result.jobs[0]).toMatchObject({
      externalId: "1418716100",
      title: "Captain - Atrium Banquet",
      location: "Buffalo, NY, US",
    });
    expect(result.status).toBe("partial");
  });

  it("stays partial when the search lists fewer jobs than it states", async () => {
    const { fetcher } = site({
      [search]: successFactorsSearchPage(3, [depewRow]),
      [`${search}&startrow=25`]: successFactorsSearchPage(3, []),
      [`${origin}${depewPath}`]: depewPage,
    });

    const result = await collectSuccessFactorsRssJobsResult(config, {
      fetcher,
    });

    expect(result.status).toBe("partial");
    expect(result.truncated).toBe(true);
    expect(result.failures[0]?.message).toBe(
      "SuccessFactors search listed 1 of 3 jobs",
    );
  });

  it("fails when the search page states no total", async () => {
    const { fetcher } = site({
      [search]: "<html><body>Maintenance</body></html>",
    });

    const result = await collectSuccessFactorsRssJobsResult(config, {
      fetcher,
    });

    expect(result.status).toBe("failed");
    expect(result.failures[0]?.code).toBe("invalid_response");
  });

  it("reads both RMK total label layouts", () => {
    const pattern =
      /\b(?:Showing|Results)\s+\d+\s*(?:to|–|-)\s*\d+\s+of\s+([\d,]+)/i;
    expect(sourceTotalFromHtml(successFactorsTileSearchPage, pattern)).toBe(
      152,
    );
    expect(sourceTotalFromHtml(successFactorsSearchPage(1284), pattern)).toBe(
      1284,
    );
  });
});

describe("PeopleAdmin Atom collector", () => {
  const config = {
    siteUrl: "https://www.ubjobs.buffalo.edu",
    sourceId: "ub",
    organization: "University at Buffalo",
  };

  const postingPage = `<table>
  <tr><th>Posting Category</th><td>Staff</td></tr>
  <tr><th>Salary Range</th><td>$48,000 - $50,000</td></tr>
  <tr><th>Job Type</th><td>Full-Time</td></tr>
  <tr><th>Campus</th><td>South Campus</td></tr>
  <tr><th>Application Deadline Date</th><td>10/31/2026</td></tr>
</table>`;

  it("maps entries with the portal's place and each page's stated facts", async () => {
    const calls: string[] = [];
    const fetcher: CollectorFetcher = async (url) => {
      calls.push(url);
      return url.endsWith(".atom")
        ? textResponse(peopleAdminAtom)
        : url.endsWith("/postings/64503")
          ? textResponse(postingPage)
          : url.endsWith("/postings/64504")
            ? textResponse("<p>No fields.</p>")
            : textResponse(peopleAdminSearchPage(2));
    };

    const result = await collectPeopleAdminAtomJobsResult(
      { ...config, location: "Buffalo, NY" },
      { fetcher },
    );

    expect(calls).toEqual([
      "https://www.ubjobs.buffalo.edu/postings/search.atom",
      "https://www.ubjobs.buffalo.edu/postings/64503",
      "https://www.ubjobs.buffalo.edu/postings/64504",
      "https://www.ubjobs.buffalo.edu/postings/search",
    ]);
    expect(result.status).toBe("complete");
    expect(result.evidence).toEqual({ sourceTotal: 2 });
    expect(result.jobs[0]).toMatchObject({
      externalId: "64503",
      title:
        "Research Operations Coordinator, UBMD Pediatrics - Department of Pediatrics",
      url: "https://www.ubjobs.buffalo.edu/postings/64503",
      description:
        "<div>UBMD Pediatrics is recruiting a Research Operations Coordinator.</div>",
      postedAt: "2026-09-24T20:10:09.000Z",
      location: "Buffalo, NY",
      employmentType: "full_time",
      deadline: "2026-10-31",
    });
    expect(result.jobs[1]).toMatchObject({
      title: "Postdoctoral Associate, Structural Biology Department",
      employmentType: null,
      deadline: null,
    });
  });

  it("dates a posting by its page, not the feed's republish time", async () => {
    const fetcher: CollectorFetcher = async (url) =>
      url.endsWith(".atom")
        ? textResponse(peopleAdminAtom)
        : url.endsWith("/postings/64504")
          ? textResponse(ubPostingPage)
          : textResponse(peopleAdminSearchPage(2));

    const result = await collectPeopleAdminAtomJobsResult(config, {
      fetcher,
    });

    // The entry was published 2026-09-25; the page says posted 09/02/2026.
    expect(result.jobs[1]).toMatchObject({
      postedAt: "2026-09-02",
      pay: "Salary Range: $60,000",
      employmentType: "full_time",
      deadline: null,
    });
    expect(normalizeCompensation(result.jobs[1]?.pay)).toMatchObject({
      min: 60000,
      max: 60000,
      period: "year",
      currency: "USD",
    });
    // A page without a posted date keeps the feed's.
    expect(result.jobs[0]?.postedAt).toBe("2026-09-24T20:10:09.000Z");
  });

  it("reads Buffalo State's posting date and temporary appointment", () => {
    expect(postingPageFacts(buffaloStatePostingPage)).toEqual({
      postedAt: "2025-04-01",
      employmentType: "temporary",
      deadline: null,
    });
  });

  it("publishes no rate for a salary field that is not one", () => {
    const pay = (salary: string) =>
      postingPageFacts(
        `<table><tr><th>Salary Range</th><td>${salary}</td></tr></table>`,
      ).pay;
    expect(pay("Competitive")).toBeUndefined();
    // Posted pay that is not a rate keeps the employer's words, no amounts.
    expect(pay("$4,500 per 3 credit hour course")).toEqual({
      original: "Salary Range: $4,500 per 3 credit hour course",
    });
  });

  it("keeps a posting whose page fails, as a partial run", async () => {
    const fetcher: CollectorFetcher = async (url) => {
      if (url.endsWith("/postings/64504")) {
        throw new Error("socket hang up");
      }
      return url.endsWith(".atom")
        ? textResponse(peopleAdminAtom)
        : textResponse(peopleAdminSearchPage(2));
    };

    const result = await collectPeopleAdminAtomJobsResult(config, {
      fetcher,
    });

    expect(result.status).toBe("partial");
    expect(result.jobs).toHaveLength(2);
    expect(result.detailFailures).toMatchObject([
      { kind: "detail", externalId: "64504" },
    ]);
  });

  it("follows rel=next pages on the portal host", async () => {
    const [head, tail] = peopleAdminAtom.split(
      "  <entry>\n    <id>https://www.ubjobs.buffalo.edu/postings/64504",
    );
    const firstPage = `${head}  <link rel="next" href="https://www.ubjobs.buffalo.edu/postings/search.atom?page=2"/>\n</feed>`;
    const secondPage = `${peopleAdminAtom.split("  <entry>")[0]}  <entry>\n    <id>https://www.ubjobs.buffalo.edu/postings/64504${tail}`;
    const fetcher: CollectorFetcher = async (url) =>
      url.endsWith("page=2")
        ? textResponse(secondPage)
        : url.endsWith(".atom")
          ? textResponse(firstPage)
          : textResponse(peopleAdminSearchPage(2));

    const result = await collectPeopleAdminAtomJobsResult(config, {
      fetcher,
    });

    expect(result.status).toBe("complete");
    expect(result.jobs.map((job) => job.externalId)).toEqual([
      "64503",
      "64504",
    ]);
  });

  it("stays partial when the portal reports more postings than the feed", async () => {
    const fetcher: CollectorFetcher = async (url) =>
      url.endsWith(".atom")
        ? textResponse(peopleAdminAtom)
        : textResponse(peopleAdminSearchPage(286));

    const result = await collectPeopleAdminAtomJobsResult(config, {
      fetcher,
    });

    expect(result.status).toBe("partial");
    expect(result.failures[0]?.message).toContain("returned 2 of 286");
  });
});

describe("WordPress REST collector", () => {
  const config = {
    apiBaseUrl: "https://westherrjobs.com/wp-json/wp/v2",
    postType: "position",
    locationTaxonomy: "location",
    employmentTaxonomy: "position-type",
    sourceId: "west-herr",
    organization: "West Herr Automotive Group",
  };

  it("reads an empty record's description and base wage from its page", async () => {
    const pages = new Map([
      [
        "https://westherrjobs.com/position/vehicle-accessories-outside-sales-professional/",
        westHerrPositionPage(
          "Sales Manager",
          "$59,228/yr.",
          "$80,000-$140,000/yr.",
        ),
      ],
      [
        "https://westherrjobs.com/position/parts-warehouse-shipping-receiving-clerk/",
        westHerrPositionPage("Sales Assistant", "$16-$19/hr.", ""),
      ],
    ]);
    const fetcher: CollectorFetcher = async (url) =>
      url.includes("/wp-json/")
        ? textResponse(JSON.stringify(wordPressPositions), {
            "X-WP-Total": "2",
            "X-WP-TotalPages": "1",
          })
        : textResponse(pages.get(url) ?? "");

    const result = await collectWordPressRestJobsResult(
      { ...config, includeDetails: true },
      { fetcher },
    );

    expect(result.status).toBe("complete");
    const [manager, assistant] = result.jobs;
    expect(manager?.pay).toBe("Base Wage: $59,228/yr.");
    expect(normalizeCompensation(manager?.pay)).toMatchObject({
      min: 59228,
      max: 59228,
      period: "year",
      provenance: "disclosed",
    });
    expect(normalizeCompensation(assistant?.pay)).toMatchObject({
      min: 16,
      max: 19,
      period: "hour",
    });
    expect(manager?.description).toContain("Base Wage:");
    expect(manager?.description).toContain("What To Expect:");
    expect(manager?.description).toContain("Create meaningful employment");
    for (const excluded of [
      "Sales Manager</h1>",
      "Share this position",
      "Audi of Buffalo",
      "Voted Best Place",
      "Copyright",
    ]) {
      expect(manager?.description).not.toContain(excluded);
    }
  });

  it("reads a base wage with cents and never the bonus potential", () => {
    // westherrjobs.com/position/accounting-manager/, read 2026-10-26.
    const { pay } = postingPageDetail(
      westHerrPositionPage(
        "Accounting Manager",
        "$66,405.80- $76,400/yr.",
        "$66,405.80- $80,000.00/yr.",
      ),
    );
    expect(pay).toBe("Base Wage: $66,405.80- $76,400/yr.");
    expect(normalizeCompensation(pay)).toMatchObject({
      min: 66405.8,
      max: 76400,
      period: "year",
      provenance: "disclosed",
      annualization: "disclosed",
    });
  });

  it.each([
    ["$16.50 Per Hour Starting", { min: 16.5, max: null, period: "hour" }],
    [
      "Starting wage $20.00 and increasing based on role, experience, education, etc.",
      { min: 20, max: null, period: "hour" },
    ],
    ["$21-29 Hourly", { min: 21, max: 29, period: "hour" }],
  ])("reads HoliMont's Salary heading: %s", (stated, expected) => {
    // holimont.com/careers/general-maintenance/, read 2026-12-21.
    const heading = (tag: string, text: string) =>
      `<div class="elementor-widget-container"><${tag} class="elementor-heading-title elementor-size-default">${text}</${tag}></div>`;
    const { pay } = postingPageDetail(
      [
        heading("h4", "Job Duration:"),
        heading("p", "Seasonal"),
        heading("h4", "Salary:"),
        heading("p", stated),
        heading("h2", "Qualifications"),
      ].join("\n"),
    );
    expect(pay).toBe(stated);
    expect(normalizeCompensation(pay)).toMatchObject(expected);
  });

  it("publishes no pay when the page states none", () => {
    expect(
      postingPageDetail(westHerrPositionPage("Porter", "", "")).pay,
    ).toBeNull();
  });

  it("maps embedded taxonomy terms and proves completeness from headers", async () => {
    const calls: string[] = [];
    const fetcher: CollectorFetcher = async (url) => {
      calls.push(url);
      return textResponse(JSON.stringify(wordPressPositions), {
        "X-WP-Total": "2",
        "X-WP-TotalPages": "1",
      });
    };

    const result = await collectWordPressRestJobsResult(config, { fetcher });

    expect(calls).toEqual([
      "https://westherrjobs.com/wp-json/wp/v2/position?per_page=100&page=1&_embed=wp%3Aterm",
    ]);
    expect(result.status).toBe("complete");
    expect(result.evidence).toEqual({ sourceTotal: 2 });
    expect(result.jobs[1]).toMatchObject({
      externalId: "5949",
      title: "Parts Warehouse Shipping & Receiving Clerk",
      location: "Buffalo, NY; Rochester, NY; Syracuse, NY",
      url: "https://westherrjobs.com/position/parts-warehouse-shipping-receiving-clerk/",
      description: null,
      employmentType: null,
      opportunityKind: "job",
      postedAt: "2026-06-19T11:49:27Z",
    });
    expect(result.jobs[1]?.pay).toBeUndefined();
  });

  it("pages until X-WP-TotalPages", async () => {
    const calls: string[] = [];
    const fetcher: CollectorFetcher = async (url) => {
      calls.push(url);
      const post = url.includes("&page=1&")
        ? wordPressPositions[0]
        : wordPressPositions[1];
      return textResponse(JSON.stringify([post]), {
        "X-WP-Total": "2",
        "X-WP-TotalPages": "2",
      });
    };

    const result = await collectWordPressRestJobsResult(
      { ...config, pageSize: 1 },
      { fetcher },
    );

    expect(calls).toHaveLength(2);
    expect(result.status).toBe("complete");
    expect(result.jobs).toHaveLength(2);
  });

  it("stays partial without WordPress total headers", async () => {
    const fetcher: CollectorFetcher = async () =>
      textResponse(JSON.stringify(wordPressPositions));

    const result = await collectWordPressRestJobsResult(config, { fetcher });

    expect(result.status).toBe("partial");
    expect(result.failures[0]?.message).toContain("X-WP-Total");
  });
});

describe("UKG Pro Recruiting collector", () => {
  const boardUrl =
    "https://ecmc462.rec.pro.ukg.net/ERI1003ECMC/JobBoard/4d1858fb-5b2a-499b-a320-4f1f4e5bcb06";
  const config = {
    boardUrl,
    sourceId: "ecmc",
    organization: "Erie County Medical Center (ECMC)",
  };
  const searchUrl = `${boardUrl}/JobBoardView/LoadSearchResults`;
  const description =
    "<p>Provides first-line computer support. Requires A+ certification.</p>";

  function ukgFetcher(
    pages: readonly (readonly unknown[])[],
    totalCount: number,
    detail: string = ukgDetailPage(description),
  ): { fetcher: CollectorFetcher; bodies: unknown[]; urls: string[] } {
    const bodies: unknown[] = [];
    const urls: string[] = [];
    const fetcher: CollectorFetcher = async (url, init) => {
      urls.push(url);
      if (url === searchUrl) {
        const body = JSON.parse(String(init?.body));
        bodies.push(body);
        const page = pages[bodies.length - 1] ?? [];
        return textResponse(
          JSON.stringify({ opportunities: page, totalCount }),
        );
      }
      return textResponse(detail);
    };
    return { fetcher, bodies, urls };
  }

  it("maps board rows and reads descriptions from the detail page", async () => {
    const { fetcher, bodies, urls } = ukgFetcher([ukgOpportunities], 2);

    const result = await collectUkgRecruitingJobsResult(config, { fetcher });

    expect(bodies).toEqual([
      {
        opportunitySearch: expect.objectContaining({
          Top: 50,
          Skip: 0,
          QueryString: "",
          Filters: [],
        }),
      },
    ]);
    expect(urls).toContain(
      `${boardUrl}/OpportunityDetail?opportunityId=0b6f4c1e-2f53-4c8e-9a3e-6f1d2c9b7a10`,
    );
    expect(result.status).toBe("complete");
    expect(result.evidence).toEqual({ sourceTotal: 2 });
    expect(result.jobs[0]).toMatchObject({
      externalId: "0b6f4c1e-2f53-4c8e-9a3e-6f1d2c9b7a10",
      title: "Senior Technical Asst Info Systems (NY Helps) - FT - Day Shift",
      employer: "Erie County Medical Center (ECMC)",
      url: `${boardUrl}/OpportunityDetail?opportunityId=0b6f4c1e-2f53-4c8e-9a3e-6f1d2c9b7a10`,
      description,
      location: {
        city: "Buffalo",
        region: "NY",
        postalCode: "14215",
        country: "USA",
      },
      employmentType: "full_time",
      opportunityKind: "job",
      postedAt: "2026-09-24T14:02:11.12Z",
    });
    expect(result.jobs[0]?.applicationUrl).toBe(result.jobs[0]?.url);
    expect(result.jobs[0]?.pay).toBeUndefined();
    // Several work sites stay visible to the WNY scope check.
    expect(result.jobs[1]).toMatchObject({
      location: "Williamsville, NY; Rochester, NY",
      employmentType: "part_time",
    });
  });

  it("dates a posting by the detail page's original posted date", async () => {
    // ECMC Psychiatric Case Manager, 2026-10-16: the search row's PostedDate
    // was its UpdatedDate; the detail page kept the 10/01 posting date.
    const row = {
      ...ukgOpportunities[0],
      PostedDate: "2026-10-12T13:36:33.916Z",
    };
    const { fetcher } = ukgFetcher(
      [[row]],
      1,
      ukgDetailPage(description, {
        PostedDate: "2026-10-01T17:40:04.675Z",
        UpdatedDate: "2026-10-12T13:36:33.916Z",
      }),
    );

    const result = await collectUkgRecruitingJobsResult(config, { fetcher });

    expect(result.jobs[0]?.postedAt).toBe("2026-10-01T17:40:04.675Z");

    const listingOnly = await collectUkgRecruitingJobsResult(
      { ...config, includeDetails: false },
      { fetcher: ukgFetcher([[row]], 1).fetcher },
    );
    expect(listingOnly.jobs[0]?.postedAt).toBe("2026-10-12T13:36:33.916Z");
  });

  it("pages with Skip until totalCount", async () => {
    const { fetcher, bodies } = ukgFetcher(
      [[ukgOpportunities[0]], [ukgOpportunities[1]]],
      2,
    );

    const result = await collectUkgRecruitingJobsResult(
      { ...config, pageSize: 1 },
      { fetcher },
    );

    expect(bodies).toEqual([
      { opportunitySearch: expect.objectContaining({ Skip: 0 }) },
      { opportunitySearch: expect.objectContaining({ Skip: 1 }) },
    ]);
    expect(result.status).toBe("complete");
    expect(result.jobs).toHaveLength(2);
  });

  it("stays partial when the board holds more than it returned", async () => {
    const { fetcher } = ukgFetcher([ukgOpportunities], 3);

    const result = await collectUkgRecruitingJobsResult(config, { fetcher });

    expect(result.status).toBe("partial");
    expect(result.truncated).toBe(true);
    expect(result.failures[0]?.message).toContain("2 of 3");
  });

  it("records a detail failure when the page has no embedded posting", async () => {
    const { fetcher } = ukgFetcher(
      [[ukgOpportunities[0]]],
      1,
      "<html><body>Not Found</body></html>",
    );

    const result = await collectUkgRecruitingJobsResult(config, { fetcher });

    expect(result.status).toBe("partial");
    expect(result.detailFailures[0]?.code).toBe("invalid_response");
    expect(result.jobs[0]?.description).toBe("HOURS: 8 hour day shift");
  });
});

describe("iCIMS portal collector", () => {
  const portalUrl = "https://canisiusuniversity-puzzlehr.icims.com";
  const config = {
    portalUrl,
    sourceId: "canisius",
    organization: "Canisius University",
  };
  const pages = {
    [`${portalUrl}/jobs/12350/facilities-operations-coordinator/job?in_iframe=1`]:
      icimsJobPage(
        "Facilities Operations Coordinator",
        "12350",
        "facilities-operations-coordinator",
      ),
    [`${portalUrl}/jobs/12165/human-resources-coordinator/job?in_iframe=1`]:
      icimsJobPage(
        "Human Resources Coordinator",
        "12165",
        "human-resources-coordinator",
      ),
  };

  function portalFetcher(sitemap: string, jobPages = pages) {
    const urls: string[] = [];
    const fetcher: CollectorFetcher = async (url) => {
      urls.push(url);
      return textResponse(
        url === `${portalUrl}/sitemap.xml` ? sitemap : (jobPages[url] ?? ""),
      );
    };
    return { fetcher, urls };
  }

  it("reads the sitemap inventory and each job page's JSON-LD", async () => {
    const { fetcher, urls } = portalFetcher(icimsSitemap);

    const result = await collectIcimsPortalJobsResult(config, { fetcher });

    // The disallowed /jobs/search page is never requested.
    expect(urls).toEqual([`${portalUrl}/sitemap.xml`, ...Object.keys(pages)]);
    expect(result.status).toBe("complete");
    expect(result.evidence).toEqual({ sourceTotal: 2 });
    expect(result.jobs[0]).toMatchObject({
      externalId: "12350",
      title: "Facilities Operations Coordinator",
      employer: "Canisius University",
      url: `${portalUrl}/jobs/12350/facilities-operations-coordinator/job`,
      location: { city: "Buffalo", region: "NY", country: "US" },
      employmentType: "full_time",
      postedAt: "2026-09-24T04:00:00.000Z",
      deadline: null,
      pay: { min: 25.65, max: 25.65, currency: "USD" },
    });
    expect(result.jobs[0]?.applicationUrl).toBe(result.jobs[0]?.url);
    expect(result.jobs[1]?.externalId).toBe("12165");
  });

  it("stays partial when a job page carries no JSON-LD", async () => {
    const { fetcher } = portalFetcher(icimsSitemap, {
      ...pages,
      [`${portalUrl}/jobs/12165/human-resources-coordinator/job?in_iframe=1`]:
        "<html><body>This job is no longer available.</body></html>",
    });

    const result = await collectIcimsPortalJobsResult(config, { fetcher });

    expect(result.status).toBe("partial");
    expect(result.jobs).toHaveLength(1);
    expect(result.detailFailures[0]).toMatchObject({
      code: "invalid_response",
      externalId: "12165",
    });
  });

  it("fails when the sitemap is an index rather than the job list", async () => {
    const { fetcher } = portalFetcher(
      `<?xml version="1.0"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><sitemap><loc>${portalUrl}/sitemap1.xml</loc></sitemap></sitemapindex>`,
    );

    const result = await collectIcimsPortalJobsResult(config, { fetcher });

    expect(result.status).toBe("failed");
    expect(result.failures[0]?.code).toBe("invalid_response");
  });
});

describe("iCIMS career-site collector", () => {
  const config = {
    siteUrl: "https://careers.ctg.com",
    query: { state: "New York" },
    sourceId: "ctg",
    organization: "Computer Task Group (CTG)",
  };

  function careerSiteFetcher(
    pages: readonly (readonly unknown[])[],
    totalCount: number,
  ) {
    const urls: string[] = [];
    const fetcher: CollectorFetcher = async (url) => {
      urls.push(url);
      return textResponse(
        JSON.stringify({ jobs: pages[urls.length - 1] ?? [], totalCount }),
      );
    };
    return { fetcher, urls };
  }

  it("filters the search at the source and maps the rows", async () => {
    const { fetcher, urls } = careerSiteFetcher([icimsCareerSiteJobs], 2);

    const result = await collectIcimsCareerSiteJobsResult(config, {
      fetcher,
    });

    expect(urls).toEqual([
      "https://careers.ctg.com/api/jobs?state=New+York&page=1&limit=100",
    ]);
    expect(result.status).toBe("complete");
    expect(result.evidence).toEqual({ sourceTotal: 2 });
    expect(result.jobs[0]).toMatchObject({
      externalId: "17676",
      title: "Infrastructure Analyst II",
      employer: "Computer Task Group (CTG)",
      url: "https://careers.ctg.com/jobs/17676",
      location: {
        city: "Buffalo",
        region: "New York",
        postalCode: "14201",
        country: "US",
      },
      employmentType: "contract",
      opportunityKind: "contract",
      postedAt: "2026-09-24T18:24:00.000Z",
    });
    expect(result.jobs[0]?.applicationUrl).toBe(result.jobs[0]?.url);
    expect(result.jobs[0]?.deadline).toBeUndefined();
    expect(result.jobs[1]).toMatchObject({
      employmentType: null,
      opportunityKind: "job",
    });
  });

  it("pages until totalCount", async () => {
    const { fetcher, urls } = careerSiteFetcher(
      [[icimsCareerSiteJobs[0]], [icimsCareerSiteJobs[1]]],
      2,
    );

    const result = await collectIcimsCareerSiteJobsResult(
      { ...config, pageSize: 1 },
      { fetcher },
    );

    expect(urls.map((url) => new URL(url).searchParams.get("page"))).toEqual([
      "1",
      "2",
    ]);
    expect(result.status).toBe("complete");
    expect(result.jobs).toHaveLength(2);
  });

  it("stays partial when the site holds more than it returned", async () => {
    const { fetcher } = careerSiteFetcher([icimsCareerSiteJobs], 3);

    const result = await collectIcimsCareerSiteJobsResult(config, {
      fetcher,
    });

    expect(result.status).toBe("partial");
    expect(result.truncated).toBe(true);
    expect(result.failures[0]?.message).toContain("2 of 3");
  });
});

describe("Findly search collector", () => {
  const config = {
    apiUrl: "https://jobsapi-google.m-cloud.io/api/job/search",
    companyName: "companies/e4ff9e54-3b15-487d-b2e6-ff44ed5f54d1",
    query: "Buffalo",
    atsPortalIds: ["iCIMS-External", "iCIMS-Hourly"],
    regions: ["NY"],
    sourceId: "delaware-north",
    organization: "Delaware North / Patina Group",
  };

  function findlyFetcher(
    pages: readonly (readonly unknown[])[],
    totalHits: number,
  ) {
    const urls: string[] = [];
    const fetcher: CollectorFetcher = async (url) => {
      urls.push(url);
      const page = urls.length - 1;
      return textResponse(
        JSON.stringify({
          searchResults: pages[page] ?? [],
          totalHits,
          nextPageToken: page + 1 < pages.length ? `token-${page + 1}` : null,
        }),
      );
    };
    return { fetcher, urls };
  }

  it("keeps public-portal rows in the configured regions", async () => {
    const { fetcher, urls } = findlyFetcher([findlySearchResults], 3);

    const result = await collectFindlyJobsResult(config, { fetcher });

    expect(new URL(urls[0] ?? "").searchParams.get("query")).toBe("Buffalo");
    expect(result.status).toBe("complete");
    // The internal copy and the Florida venue are counted, not kept.
    expect(result.evidence).toEqual({ sourceTotal: 3, outOfScopeCount: 2 });
    expect(result.jobs).toHaveLength(1);
    expect(result.jobs[0]).toMatchObject({
      externalId: "54986",
      title: "IT Administrative Assistant",
      employer: "Delaware North / Patina Group",
      url: "https://careers.delawarenorth.com/job/23912687/it-administrative-assistant-buffalo-ny/",
      location: {
        address: "250 Delaware Ave",
        city: "Buffalo",
        region: "NY",
        postalCode: "14202",
        country: "US",
      },
      employmentType: "full_time",
      postedAt: "2026-09-24T09:08:36",
    });
    expect(result.jobs[0]?.deadline).toBeUndefined();
  });

  it("follows nextPageToken until it runs out", async () => {
    const { fetcher, urls } = findlyFetcher(
      [[findlySearchResults[0]], findlySearchResults.slice(1)],
      3,
    );

    const result = await collectFindlyJobsResult(config, { fetcher });

    expect(
      urls.map((url) => new URL(url).searchParams.get("pageToken")),
    ).toEqual([null, "token-1"]);
    expect(result.status).toBe("complete");
  });

  it("stays partial when fewer rows arrive than totalHits", async () => {
    const { fetcher } = findlyFetcher([findlySearchResults], 4);

    const result = await collectFindlyJobsResult(config, { fetcher });

    expect(result.status).toBe("partial");
    expect(result.failures[0]?.message).toContain("3 of 4");
  });

  it("fails the listing when the response omits totalHits", async () => {
    const fetcher: CollectorFetcher = async () =>
      textResponse(JSON.stringify({ searchResults: [] }));

    const result = await collectFindlyJobsResult(config, { fetcher });

    expect(result.status).toBe("failed");
    expect(result.failures[0]).toMatchObject({
      kind: "listing",
      code: "invalid_response",
    });
    expect(result.truncated).toBe(false);
  });

  it("records a fetch failure without claiming truncation", async () => {
    const fetcher: CollectorFetcher = async () => {
      throw new Error("offline");
    };

    const result = await collectFindlyJobsResult(config, { fetcher });

    expect(result.failures).toHaveLength(1);
    expect(result.truncated).toBe(false);
    expect(result.evidence).toEqual({ sourceTotal: null, outOfScopeCount: 0 });
  });

  it("skips malformed and repeated rows and keeps every region without a filter", async () => {
    const [first, internal, florida] = findlySearchResults;
    const { fetcher } = findlyFetcher(
      [[first, { job: { title: "No id" } }, first, internal, florida]],
      4,
    );

    const result = await collectFindlyJobsResult(
      { ...config, regions: undefined, query: undefined },
      { fetcher },
    );

    // The internal posting is still out of scope; Florida is now kept.
    expect(result.jobs.map((job) => job.location.region)).toEqual(["NY", "FL"]);
    expect(result.evidence).toEqual({ sourceTotal: 4, outOfScopeCount: 1 });
    expect(result.failures[0]?.message).toContain("3 of 4");
  });

  it("stops at maxPages and reports the unread pages", async () => {
    const { fetcher, urls } = findlyFetcher(
      findlySearchResults.map((row) => [row]),
      3,
    );

    const result = await collectFindlyJobsResult(
      { ...config, maxPages: 1 },
      { fetcher },
    );

    expect(urls).toHaveLength(1);
    expect(result.truncated).toBe(true);
    expect(result.failures[0]?.code).toBe("truncated");
  });

  it("falls back to the numeric id when a row has no ref", async () => {
    const [first] = findlySearchResults;
    const job = { ...(first?.job ?? {}), ref: null, id: 777 };
    const { fetcher } = findlyFetcher([[{ job }]], 1);

    const result = await collectFindlyJobsResult(config, { fetcher });

    expect(result.jobs[0]?.externalId).toBe("777");
  });
});

describe("Infor Landmark collector", () => {
  const appUrl = "https://css-tenant-prd.inforcloudsuite.com/hcm/Jobs";
  const config = {
    appUrl,
    hrOrganization: "1000",
    jobBoards: ["KH-EXTERNAL"],
    sourceId: "kaleida",
    organization: "Kaleida Health",
  };
  const description =
    "<h3>Radiologic Technologist</h3><p>Department: GCH Radiology</p>";
  const radTech = inforListRow(
    25544,
    1,
    "Radiologic Technologist",
    "US:NY:Buffalo",
    "Part-Time Benefit Eligible",
    "20261023",
  );
  const cyber = inforListRow(
    26439,
    1,
    "Cyber Security Engineer",
    "US:NY:Buffalo",
    "Full-Time",
    "20261021",
  );
  const oleanNurse = inforListRow(
    26443,
    1,
    "Registered Nurse",
    "US:NY:Olean",
    "Per-Diem",
    "20261021",
  );

  interface InforRequest {
    url: string;
    cookie: string | null;
    redirect: RequestRedirect | undefined;
  }

  function redirectResponse(location: string, setCookie: string) {
    return {
      ok: false,
      status: 302,
      headers: {
        get: (name: string) =>
          ({ location, "set-cookie": setCookie, "content-length": "0" })[
            name.toLowerCase()
          ] ?? null,
      },
      text: async () => "",
    };
  }

  /**
   * A board that, like the live one, sends a cookieless read through its
   * anonymous SSO servlet and back before answering.
   */
  function inforFetcher(
    lists: Readonly<Record<string, string>>,
    form: (url: string) => string = () => inforPostingForm(description),
  ): {
    fetcher: CollectorFetcher;
    requests: InforRequest[];
    userAgents: (string | null)[];
  } {
    const requests: InforRequest[] = [];
    const userAgents: (string | null)[] = [];
    const fetcher: CollectorFetcher = async (url, init) => {
      const headers = new Headers(init?.headers);
      const cookie = headers.get("cookie");
      userAgents.push(headers.get("user-agent"));
      requests.push({ url, cookie, redirect: init?.redirect });
      const parsed = new URL(url);
      if (parsed.pathname === "/sso/SSOServlet") {
        return redirectResponse(
          parsed.searchParams.get("_ssoOrigUrl") ?? "",
          "C.LWSN=anon-session; Path=/; Secure; HttpOnly, SSO.CSRF=csrf; Path=/",
        );
      }
      if (!cookie?.includes("C.LWSN=anon-session")) {
        return redirectResponse(
          `https://CSS-TENANT-PRD.INFORCLOUDSUITE.COM:443/sso/SSOServlet?_action=LOGINASSERT&_ssoOrigUrl=${encodeURIComponent(url)}`,
          "AWSALB=lb1; Path=/",
        );
      }
      if (parsed.pathname.includes("/form/")) {
        return textResponse(form(url));
      }
      const board = parsed.searchParams.get("csk.JobBoard") ?? "";
      const page = parsed.searchParams.get("pageop") ?? "";
      return textResponse(
        lists[`${board}:${page}`] ?? "<html>Candidate Experience</html>",
      );
    };
    return { fetcher, requests, userAgents };
  }

  it("rides the anonymous SSO redirect and maps postings with descriptions", async () => {
    const { fetcher, requests, userAgents } = inforFetcher(
      {
        "KH-EXTERNAL:load": inforListPage([radTech, cyber], 2),
      },
      (url) =>
        url.includes("26439")
          ? inforPostingForm(
              "<p>Protect clinical systems.</p>",
              "106,587 - 159,900 USD per year",
            )
          : inforPostingForm(description),
    );

    const result = await collectInforLandmarkJobsResult(config, { fetcher });

    expect(requests[0]).toMatchObject({ cookie: null, redirect: "manual" });
    expect(userAgents[0]).toBe(
      "Mozilla/5.0 (compatible; BuffaloProjectsJobsCollector/1.0; +https://buffaloprojects.com)",
    );
    expect(requests[1]?.url).toContain("/sso/SSOServlet?_action=LOGINASSERT");
    expect(requests[2]?.url).toBe(
      `${appUrl}/list/JobPosting.JobSearchList?pageop=load&pagesize=100&output=json&csk.JobBoard=KH-EXTERNAL&csk.HROrganization=1000`,
    );
    // Cookies from both hops ride every later read; none is invented.
    expect(requests[2]?.cookie).toBe(
      "AWSALB=lb1; C.LWSN=anon-session; SSO.CSRF=csrf",
    );
    expect(requests.at(-1)?.url).toBe(
      `${appUrl}/form/JobPosting%281000%2C26439%2C1%29.JobPostingDisplay?pageop=load&pagesize=1&csk.JobBoard=KH-EXTERNAL&csk.HROrganization=1000`,
    );
    expect(result.status).toBe("complete");
    expect(result.evidence).toEqual({
      sourceTotal: 2,
      notes: ["KH-EXTERNAL: 2 postings"],
    });
    const postingPage = `${appUrl}/form/JobPosting%281000%2C25544%2C1%29.JobPostingDisplay?navigation=JobPosting%281000%2C25544%2C1%29.JobPostingDisplayNav&csk.JobBoard=KH-EXTERNAL&csk.HROrganization=1000`;
    expect(result.jobs[0]).toMatchObject({
      externalId: "1000-25544",
      title: "Radiologic Technologist",
      employer: "Kaleida Health",
      url: postingPage,
      applicationUrl: postingPage,
      description,
      location: { city: "Buffalo", region: "NY", country: "US" },
      employmentType: "part_time",
      postedAt: "2026-10-23",
      opportunityKind: "job",
    });
    // The board's empty `0 - 0 per hour` is no pay; a posted range is.
    expect(result.jobs[0]?.pay).toBeNull();
    expect(result.jobs[1]).toMatchObject({
      employmentType: "full_time",
      pay: "106,587 - 159,900 USD per year",
    });
    expect(result.jobs[1]?.deadline).toBeUndefined();
  });

  it("keeps a requisition posted to several boards once, from the first", async () => {
    const oleanCopy = inforListRow(
      25544,
      4,
      "Radiologic Technologist",
      "US:NY:Buffalo",
      "Part-Time Benefit Eligible",
      "20261023",
    );
    const { fetcher } = inforFetcher({
      "KH-EXTERNAL:load": inforListPage([radTech], 1),
      "OLEAN-EXTERNAL:load": inforListPage([oleanCopy, oleanNurse], 2),
    });

    const result = await collectInforLandmarkJobsResult(
      { ...config, jobBoards: ["KH-EXTERNAL", "OLEAN-EXTERNAL"] },
      { fetcher },
    );

    expect(result.status).toBe("complete");
    expect(result.jobs.map((job) => job.externalId)).toEqual([
      "1000-25544",
      "1000-26443",
    ]);
    expect(result.jobs[0]?.url).toContain("csk.JobBoard=KH-EXTERNAL");
    expect(result.jobs[1]).toMatchObject({
      url: expect.stringContaining("csk.JobBoard=OLEAN-EXTERNAL"),
      location: { city: "Olean", region: "NY" },
      employmentType: "per_diem",
    });
    expect(result.evidence?.notes).toEqual([
      "KH-EXTERNAL: 1 postings",
      "OLEAN-EXTERNAL: 2 postings",
    ]);
  });

  it("follows nextPageUrl as JSON until the board has no next page", async () => {
    const next = `${appUrl}/list/JobPosting.JobSearchList?sortOrderName=JobPosting.ByPostDateBeginSet&fk=a&pageop=next&pagesize=1&lk=b&csk.JobBoard=KH-EXTERNAL&csk.HROrganization=1000`;
    const { fetcher, requests } = inforFetcher({
      "KH-EXTERNAL:load": inforListPage([radTech], 2, next),
      "KH-EXTERNAL:next": inforListPage([cyber], 2),
    });

    const result = await collectInforLandmarkJobsResult(
      { ...config, pageSize: 1, includeDetails: false },
      { fetcher },
    );

    expect(requests.map((request) => request.url)).toContain(
      `${next}&output=json`,
    );
    expect(result.status).toBe("complete");
    expect(result.pagesFetched).toBe(2);
    expect(result.jobs).toHaveLength(2);
    expect(result.jobs[0]?.description).toBeNull();
  });

  it("stays partial when a board holds more than it returned", async () => {
    const { fetcher } = inforFetcher({
      "KH-EXTERNAL:load": inforListPage([radTech, cyber], 3),
    });

    const result = await collectInforLandmarkJobsResult(config, { fetcher });

    expect(result.status).toBe("partial");
    expect(result.truncated).toBe(true);
    expect(result.failures[0]?.message).toContain("2 of 3");
  });

  it("fails rather than reading an empty board when the session never takes", async () => {
    const { fetcher } = inforFetcher({});

    const result = await collectInforLandmarkJobsResult(config, { fetcher });

    expect(result.status).toBe("failed");
    expect(result.jobs).toEqual([]);
    expect(result.failures[0]).toMatchObject({
      kind: "listing",
      code: "invalid_json",
    });
  });

  it("refuses a redirect off the board's host", async () => {
    const fetcher: CollectorFetcher = async () =>
      redirectResponse("https://login.example.com/sso", "x=1; Path=/");

    const result = await collectInforLandmarkJobsResult(config, { fetcher });

    expect(result.status).toBe("failed");
    expect(result.failures[0]?.code).toBe("unapproved_host");
  });

  it("records a detail failure when the posting form has no description", async () => {
    const { fetcher } = inforFetcher(
      { "KH-EXTERNAL:load": inforListPage([radTech], 1) },
      () => inforPostingForm(""),
    );

    const result = await collectInforLandmarkJobsResult(config, { fetcher });

    expect(result.status).toBe("partial");
    expect(result.detailFailures[0]).toMatchObject({
      code: "invalid_response",
      externalId: "1000-25544",
    });
    expect(result.jobs[0]?.title).toBe("Radiologic Technologist");
  });
});
