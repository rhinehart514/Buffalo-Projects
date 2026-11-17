import { describe, expect, it } from "vitest";

import {
  candidateCollector,
  careersLinks,
  displayName,
  domainGuesses,
  hiringSystemFromUrl,
  hiringSystemsInPage,
  hostNameScore,
  isPlanVehicle,
  ownSiteJobListPrefix,
  pageIsEmployerSite,
  registeredBoardKeys,
  searchResultUrls,
  sectorForBusinessCode,
  urlNamesEmployer,
  websiteFromResults,
  wnyFacetValues,
  wordpressApiRoot,
  wordpressJobPostType,
  workdayBoard,
} from "./employerAts";
import { isWnyLocationText } from "./geography";
import definitions from "./sourceDefinitions.json";

describe("hiring system fingerprints", () => {
  it.each([
    ["https://moog.wd5.myworkdayjobs.com/en-US/MoogCareers", "workday"],
    ["https://careers-calspan.icims.com/jobs/search", "icims"],
    ["https://job-boards.greenhouse.io/astronicscorporation", "greenhouse"],
    ["https://jobs.lever.co/andersencorp", "lever"],
    [
      "https://fa-eowa-saasfaprod1.fa.ocs.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX",
      "oracle",
    ],
    [
      "https://recruiting.ultipro.com/PEO1000PEOP/JobBoard/7d743a67-21fb",
      "ukg",
    ],
    [
      "https://recruiting.paylocity.com/recruiting/jobs/All/abc/Name",
      "paylocity",
    ],
    [
      "https://workforcenow.adp.com/mascsr/default/mdf/recruitment/recruitment.html",
      "adp",
    ],
    ["https://acme.isolvedhire.com/jobs/", "isolved"],
    ["https://acme.bamboohr.com/careers", "bamboohr"],
    ["https://www.schoolspring.com/jobs?employer=1", "schoolspring"],
    ["https://jobs.dayforcehcm.com/en-US/acv/CANDIDATEPORTAL", "dayforce"],
    ["https://chp.tbe.taleo.net/chp04/ats/careers/v2/searchResults", "taleo"],
  ])("names %s as %s", (url, system) => {
    expect(hiringSystemFromUrl(url)).toBe(system);
  });

  it("names nothing on an employer's own pages or an Oracle marketing page", () => {
    expect(hiringSystemFromUrl("https://www.moog.com/careers.html")).toBeNull();
    expect(hiringSystemFromUrl("https://www.oracle.com/careers/")).toBeNull();
    expect(hiringSystemFromUrl("not a url")).toBeNull();
  });

  it("reads systems from links, embeds and markup on a careers page", () => {
    const html = `
      <a href="https://acme.wd1.myworkdayjobs.com/External">Search jobs</a>
      <iframe src="//careers-acme.icims.com/jobs/search?in_iframe=1"></iframe>
      <script src="https://cdn.phenompeople.com/CareerConnectResources/x.js"></script>
      <script type="application/ld+json">{"@type": "JobPosting"}</script>`;
    expect(
      hiringSystemsInPage(html, "https://www.acme.com/careers").map(
        (match) => `${match.system}:${match.evidence}`,
      ),
    ).toEqual(["workday:url", "icims:url", "phenom:markup", "jsonld:markup"]);
  });
});

describe("careers links", () => {
  it("prefers a hiring-system link and a plain Careers link over service pages", () => {
    const html = `
      <a href="/vocational-and-employment-services/">Employment services</a>
      <a href="/about/careers/">Careers</a>
      <a href="https://www.facebook.com/acme">Facebook</a>
      <a href="https://acme.wd1.myworkdayjobs.com/External">Jobs</a>`;
    expect(careersLinks(html, "https://www.acme.org/", "home")).toEqual([
      "https://acme.wd1.myworkdayjobs.com/External",
      "https://www.acme.org/about/careers/",
    ]);
  });
});

describe("finding the website", () => {
  it("reads DuckDuckGo result links", () => {
    const html = `<a rel="nofollow" class="result__a" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fwww.moog.com%2Fcontact.html&amp;rut=x">Moog</a>
      <a rel="nofollow" class="result__a" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fen.wikipedia.org%2Fwiki%2FMoog_Inc.&amp;rut=y">Wiki</a>`;
    expect(searchResultUrls(html)).toEqual([
      "https://www.moog.com/contact.html",
      "https://en.wikipedia.org/wiki/Moog_Inc.",
    ]);
  });

  it("picks the best-named host and skips directories and hiring systems", () => {
    expect(
      websiteFromResults(
        [
          "https://www.mapquest.com/us/new-york/moog-inc",
          "https://moog.wd5.myworkdayjobs.com/MoogCareers",
          "https://www.moog.com/contact.html",
        ],
        "MOOG INC.",
      )?.url,
    ).toBe("https://www.moog.com/");
    expect(
      websiteFromResults(["https://www.yelp.com/biz/x"], "ACME"),
    ).toBeNull();
  });

  it("scores hosts by the name's distinctive words or initials", () => {
    expect(
      hostNameScore("www.nationalfuel.com", "NATIONAL FUEL GAS COMPANY"),
    ).toBeGreaterThan(0.6);
    expect(hostNameScore("www.people-inc.org", "PEOPLE INC.")).toBe(1);
    expect(hostNameScore("www.example.com", "PEOPLE INC.")).toBe(0);
  });

  it("guesses domains from the filed name, .org first for health and nonprofits", () => {
    expect(
      domainGuesses("ASTRONICS CORPORATION", "336410").slice(0, 2),
    ).toEqual(["astronics.com", "astronics.org"]);
    expect(domainGuesses("PEOPLE INC.", "624100")).toContain("people-inc.org");
    expect(domainGuesses("AURORA CARES, LLC DBA TARA CARES", null)[0]).toBe(
      "taracares.com",
    );
  });

  it("accepts a guessed home page only when it names the employer", () => {
    const moog =
      "<title>Moog Inc.</title><footer>East Aurora, NY 14052</footer>";
    expect(pageIsEmployerSite(moog, "MOOG", "East Aurora")).toBe(true);
    const magazine = "<title>PEOPLE.com</title><p>New York celebrity news</p>";
    expect(pageIsEmployerSite(magazine, "PEOPLE", "Williamsville")).toBe(false);
    const national = "<title>Columbus McKinnon | Motion solutions</title>";
    expect(pageIsEmployerSite(national, "COLUMBUS MCKINNON", "Getzville")).toBe(
      true,
    );
  });

  it("treats union committees and section 125 vehicles as non-employers", () => {
    expect(isPlanVehicle("EMPLOYER SERVICES CORPORATION SEC 125 PL")).toBe(
      true,
    );
    expect(
      isPlanVehicle(
        "GENERAL COMMITTEE OF ADJUSTMENT FOR THE LINES, CSX-WESTERN LINES",
      ),
    ).toBe(true);
    expect(isPlanVehicle("NATIONAL FUEL GAS COMPANY")).toBe(false);
  });

  it("counts a searched board only when its URL carries the employer's name", () => {
    expect(
      urlNamesEmployer(
        "https://job-boards.greenhouse.io/astronicscorporation",
        "ASTRONICS",
      ),
    ).toBe(true);
    expect(
      urlNamesEmployer("https://jobs.lever.co/othercompany", "ASTRONICS"),
    ).toBe(false);
  });
});

describe("candidate collector configs", () => {
  it("reads a Workday board from its public URL", () => {
    expect(
      workdayBoard(
        "https://moog.wd5.myworkdayjobs.com/en-US/MoogCareers/job/x",
      ),
    ).toEqual({
      host: "https://moog.wd5.myworkdayjobs.com",
      tenant: "moog",
      board: "MoogCareers",
    });
    expect(
      workdayBoard("https://moog.wd5.myworkdayjobs.com/wday/cxs/moog/Ext/jobs"),
    ).toMatchObject({
      tenant: "moog",
      board: "Ext",
    });
    expect(workdayBoard("https://moog.wd5.myworkdayjobs.com/")).toBeNull();
  });

  it("builds configs in the shape sourceDefinitions.json stores", () => {
    expect(
      candidateCollector({
        system: "greenhouse",
        url: "https://job-boards.greenhouse.io/astronicscorporation",
        evidence: "url",
      }),
    ).toMatchObject({
      adapter: "greenhouse-board-api",
      collector: {
        adapter: "greenhouse-board-api",
        boardToken: "astronicscorporation",
      },
      boardKey: "greenhouse:astronicscorporation",
    });
    expect(
      candidateCollector({
        system: "paylocity",
        url: "https://recruiting.paylocity.com/Recruiting/Jobs/All/12e25827-bf2d-4260-9e2c-5850b67ab5e5/Buffalo-City-Mission",
        evidence: "url",
      })?.collector,
    ).toMatchObject({
      boardUrl:
        "https://recruiting.paylocity.com/recruiting/jobs/All/12e25827-bf2d-4260-9e2c-5850b67ab5e5/Buffalo-City-Mission",
    });
    expect(
      candidateCollector({
        system: "wordpress",
        url: "https://example.org/wp-json/wp/v2/job-listings",
        evidence: "url",
      })?.collector,
    ).toMatchObject({
      apiBaseUrl: "https://example.org/wp-json/wp/v2",
      postType: "job-listings",
    });
  });

  it("builds no config for a system without an adapter or a board URL", () => {
    expect(
      candidateCollector({
        system: "adp",
        url: "https://workforcenow.adp.com/x",
        evidence: "url",
      }),
    ).toBeNull();
    expect(
      candidateCollector({
        system: "workday",
        url: "https://www.acme.com/careers",
        evidence: "markup",
      }),
    ).toBeNull();
  });

  it("knows the boards already registered, so a match is not added twice", () => {
    const keys = registeredBoardKeys(
      definitions as ReadonlyArray<{
        source: { sourceId: string };
        collector?: Record<string, unknown> | null;
      }>,
    );
    expect(keys.get("paylocity:12e25827-bf2d-4260-9e2c-5850b67ab5e5")).toMatch(
      /buffalo-city-mission/u,
    );
    expect(keys.get("greenhouse:cannondesign")).toBeDefined();
  });

  it("maps a filer's NAICS code to a sector only when it says plainly", () => {
    expect(sectorForBusinessCode("622000")).toBe("healthcare");
    expect(sectorForBusinessCode("336410")).toBe("manufacturing");
    expect(sectorForBusinessCode("541511")).toBe("technology");
    expect(sectorForBusinessCode("111000")).toBeNull();
    expect(sectorForBusinessCode(null)).toBeNull();
  });

  it("writes filed names the way people do", () => {
    expect(displayName("NATIONAL FUEL GAS COMPANY")).toBe(
      "National Fuel Gas Company",
    );
    expect(displayName("WESTERN NEW YORK INDEPENDENT LIVING")).toBe(
      "Western New York Independent Living",
    );
    expect(displayName("ASPIRE OF WNY")).toBe("Aspire of WNY");
  });
});

describe("own-site job lists", () => {
  it("finds a careers page that links its postings under one prefix", () => {
    const html = ["data-engineer-4", "meter-reader-40", "hris-analyst"]
      .map((slug) => `<a href="/careers/${slug}/">x</a>`)
      .join("");
    expect(
      ownSiteJobListPrefix(
        html,
        "https://www.nationalfuel.com/corporate/careers/",
      ),
    ).toBe("/careers/");
    expect(
      ownSiteJobListPrefix('<a href="/careers/one/">x</a>', "https://a.com/"),
    ).toBeNull();
  });

  it("reads the WordPress REST root and a job post type", () => {
    expect(
      wordpressApiRoot(
        '<link rel="https://api.w.org/" href="https://a.org/wp-json/" />',
        "https://a.org/",
      ),
    ).toBe("https://a.org/wp-json");
    expect(
      wordpressJobPostType({
        post: { rest_base: "posts" },
        job_listing: { rest_base: "job-listings" },
      }),
    ).toBe("job-listings");
    expect(
      wordpressJobPostType({
        post: { rest_base: "posts" },
        news: { rest_base: "news" },
      }),
    ).toBeNull();
  });
});

describe("Workday location facets", () => {
  it("keeps the location values that name a WNY place", () => {
    const facets = [
      {
        facetParameter: "locationMainGroup",
        values: [
          {
            facetParameter: "locations",
            values: [
              { id: "a", descriptor: "Buffalo, NY", count: 12 },
              { id: "b", descriptor: "Elma, New York", count: 3 },
              { id: "c", descriptor: "Buffalo, WY", count: 9 },
            ],
          },
        ],
      },
    ];
    expect(wnyFacetValues(facets, isWnyLocationText)).toEqual({
      facetParameter: "locations",
      ids: ["a", "b"],
      count: 15,
    });
    expect(wnyFacetValues([], isWnyLocationText)).toBeNull();
  });
});
