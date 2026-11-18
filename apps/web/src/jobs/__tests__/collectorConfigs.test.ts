import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";

import {
  AUTOMATED_COLLECTOR_CONFIGS,
  JOB_COLLECTOR_CONFIGS,
} from "../collectorConfigs";
import type { RuntimeCollectorConfig } from "../collectorTypes";
import { isWnyLocationText, mayBeWnyListing } from "../geography";
import { normalizeLocation } from "../normalize";
import { PAUSED_SOURCES } from "../pausedSources";

function automatedConfig(sourceId: string): RuntimeCollectorConfig {
  const config = AUTOMATED_COLLECTOR_CONFIGS.find(
    (candidate) => candidate.sourceId === sourceId,
  );
  if (!config) {
    throw new Error(`No automated collector for ${sourceId}`);
  }
  return config;
}

function workdayConfig(sourceId: string) {
  const config = automatedConfig(sourceId);
  if (config.adapter !== "workday-cxs") {
    throw new Error(`${sourceId} is not a Workday source`);
  }
  return config;
}

describe("runtime job collector selection", () => {
  it("keeps the staged acquisition experiment sources out of unattended refresh", () => {
    expect(
      JOB_COLLECTOR_CONFIGS.some((config) => config.adapter === "haley-rss"),
    ).toBe(false);
    for (const organization of [
      "BRICK Networks",
      "Window Nation",
      "solidcore",
      "Sila Services",
      "Whitestone Associates, Inc.",
      "Key Resource Group",
      "Lighthouse Technology Services",
    ]) {
      expect(
        AUTOMATED_COLLECTOR_CONFIGS.some(
          (config) => config.organization === organization,
        ),
      ).toBe(false);
    }
  });
  it("keeps the rate-limited global feed and stale LaBine source out of automatic collection", () => {
    expect(
      JOB_COLLECTOR_CONFIGS.some(
        (config) => config.adapter === "workable-xml-stream",
      ),
    ).toBe(false);
    expect(
      JOB_COLLECTOR_CONFIGS.some(
        (config) => config.organization === "LaBine and Associates",
      ),
    ).toBe(false);
  });
  it("registers current Pinpoint postings endpoints", () => {
    expect(
      automatedConfig(
        "confidence-management-solutions-confidencems-pinpointhq-com",
      ),
    ).toMatchObject({
      adapter: "pinpoint-postings-json",
      siteUrl: "https://confidencems.pinpointhq.com",
    });
    expect(automatedConfig("glory-gloryglobal-pinpointhq-com")).toMatchObject({
      adapter: "pinpoint-postings-json",
      siteUrl: "https://gloryglobal.pinpointhq.com",
    });
  });
  it("keeps Crelate feeds attributed to staffing agencies without guessing client sectors", () => {
    expect(automatedConfig("staffbuffalo-staffbuffalo-com-jobs")).toMatchObject(
      {
        adapter: "crelate-rss",
        tenant: "staffbuffalo",
        sourceTier: "staffing-agency",
        sector: "unknown",
      },
    );
    expect(
      automatedConfig(
        "top-candidate-search-group-jobs-crelate-com-portal-topcandidatesearchgroup",
      ),
    ).toMatchObject({
      adapter: "crelate-rss",
      tenant: "TopCandidateSearchGroup",
      sourceTier: "staffing-agency",
    });
  });
  it("preserves discovered Lever source locations in generated runtime configs", () => {
    const source = automatedConfig(
      "gti-fabrication-jobs-lever-co-gtifabrication",
    );
    expect(source.adapter).toBe("lever-postings-api");
    if (source.adapter === "lever-postings-api") {
      expect(source.locationFilters).toContain("Buffalo, NY");
      expect(source.companySlug).toBe("gtifabrication");
    }
  });
  it("runs only adapters that can prove a complete source inventory", () => {
    expect(
      JOB_COLLECTOR_CONFIGS.some((config) => config.adapter === "jsonld"),
    ).toBe(true);
    expect(AUTOMATED_COLLECTOR_CONFIGS.length).toBeGreaterThan(0);
    expect(
      AUTOMATED_COLLECTOR_CONFIGS.every(
        (config) => config.adapter !== "jsonld",
      ),
    ).toBe(true);
  });

  it("reads GEICO's board through its Getzville office facet", () => {
    const geico = workdayConfig("geico-geico-wd1-myworkdayjobs-com-external");

    expect(geico).toMatchObject({
      organization: "GEICO",
      host: "https://geico.wd1.myworkdayjobs.com",
      tenant: "geico",
      board: "External",
      searchText: "",
      appliedFacets: { locations: ["7f9f219be127019f241d8513f301edd7"] },
      includeDetails: true,
    });
  });

  it("reads West Herr's posting pages, where the base wage is stated", () => {
    // Position records carry empty content; without the page, every West
    // Herr job published without pay (audit 2026-10-26).
    expect(
      automatedConfig("west-herr-automotive-group-westherrjobs-com"),
    ).toMatchObject({ adapter: "wordpress-rest", includeDetails: true });
  });

  it("reads Wegmans' New York stores and keeps only its WNY ones", () => {
    const wegmans = workdayConfig(
      "wegmans-food-markets-jobs-wegmans-com-en-buffalo-jobs",
    );
    const stores = wegmans.siteLocations ?? {};
    const inScope = (store: string) => mayBeWnyListing(stores[store] ?? store);

    expect(wegmans).toMatchObject({
      organization: "Wegmans Food Markets",
      host: "https://wegmans.wd1.myworkdayjobs.com",
      tenant: "wegmans",
      board: "Wegmans",
      appliedFacets: {
        Location_Region_State_Province: ["9819bf0148e54f89adb255aa7bead635"],
      },
    });
    expect(Object.keys(stores)).toHaveLength(10);
    for (const address of Object.values(stores)) {
      expect(isWnyLocationText(address)).toBe(true);
      expect(normalizeLocation(address)).toMatchObject({
        region: "NY",
        postalCode: expect.stringMatching(/^14\d{3}$/u),
      });
    }
    expect(normalizeLocation(stores["McKinley"])).toMatchObject({
      address: "3740 McKinley Pkwy",
      city: "Blasdell",
    });
    // Rochester, Syracuse, and downstate stores are skipped before any
    // detail fetch.
    for (const store of [
      "Pittsford",
      "Rochester - Main Office",
      "Fairmount",
      "Astor Place",
    ]) {
      expect(inScope(store)).toBe(false);
    }
    expect(inScope("Transit Road")).toBe(true);
  });

  it("keeps fixed locations that portals do not report", () => {
    const roswell = workdayConfig(
      "roswell-park-comprehensive-cancer-center-roswellpark-wd5-myworkdayjobs-com-externalcareers",
    );
    expect(roswell.siteLocations?.["Hospital"]).toBe(
      "Elm & Carlton Streets, Buffalo, NY 14263",
    );
  });

  it("emits no collector for a paused source", () => {
    const configured = new Set(
      JOB_COLLECTOR_CONFIGS.map((config) => config.canonicalSourceId),
    );
    for (const { sourceId } of PAUSED_SOURCES) {
      expect(configured.has(sourceId)).toBe(false);
    }
  });

  it("reads StateJobsNY's Western New York region and keeps its eight counties", () => {
    const state = automatedConfig(
      "new-york-state-civil-service-employers-region-5-statejobs-ny-gov-employees-vacancytable-cfm",
    );
    expect(state).toMatchObject({
      adapter: "statejobsny-vacancy-table",
      regions: ["5"],
      sector: "public_service",
      opportunityKind: "civil_service_job",
    });
    expect(
      state.adapter === "statejobsny-vacancy-table" && state.counties,
    ).toEqual([
      "Erie",
      "Niagara",
      "Chautauqua",
      "Cattaraugus",
      "Allegany",
      "Wyoming",
      "Genesee",
      "Orleans",
    ]);
  });

  it("reads the shared RecruitFront board for Western New York districts only", () => {
    const schools = automatedConfig(
      "western-new-york-school-districts-recruitfront-job-board",
    );
    expect(schools).toMatchObject({
      adapter: "recruitfront-board",
      boardUrl: "https://e1boces.recruitfront.com",
      sector: "education",
    });
    const tenants =
      schools.adapter === "recruitfront-board" ? schools.tenants : [];
    expect(tenants).toContain("ktufsd");
    expect(tenants).toContain("e2ccb");
    // Capital Region and Rochester-area districts share the board.
    expect(tenants).not.toContain("shenschools");
    expect(tenants).not.toContain("geneseocsd");
  });

  it("reads GM's board through its Buffalo and Lockport facets", () => {
    const gm = workdayConfig(
      "general-motors-tonawanda-and-lockport-generalmotors-wd5-myworkdayjobs-com-careers-gm",
    );
    expect(gm).toMatchObject({
      host: "https://generalmotors.wd5.myworkdayjobs.com",
      tenant: "generalmotors",
      board: "Careers_GM",
      appliedFacets: {
        locations: [
          "5e70e1905c63013cbc667506b71f6914",
          "899fdb5109a8014dc08020afb61fd238",
        ],
      },
    });
  });

  it("maps every store-named WNY Workday location to a WNY town", () => {
    for (const sourceId of [
      "dick-s-sporting-goods-dickssportinggoods-wd1-myworkdayjobs-com-dsg",
      "bj-s-wholesale-club-bjswholesaleclub-wd1-myworkdayjobs-com-bjscareers",
      "ryder-system-ryder-wd5-myworkdayjobs-com-rydercareers",
      "wkbw-tv-scripps-scripps-wd115-myworkdayjobs-com-scripps-careers",
      "rochester-regional-health-rrhs-wd5-myworkdayjobs-com-rrh",
      "winland-foods-winlandfoods-wd1-myworkdayjobs-com-external",
    ]) {
      const config = workdayConfig(sourceId);
      const places = Object.values(config.siteLocations ?? {});
      expect(places.length).toBeGreaterThan(0);
      for (const place of places) {
        expect(isWnyLocationText(place ?? "")).toBe(true);
        expect(normalizeLocation(place)).toMatchObject({ region: "NY" });
      }
      // Read through one site or town facet, so a larger board stays a WNY read.
      expect(Object.keys(config.appliedFacets ?? {})).toEqual([
        expect.stringMatching(/^location(?:s|Hierarchy1)$/u),
      ]);
    }
  });

  it("reads Paylocity boards whole, so their inventories are authoritative", () => {
    const boards = AUTOMATED_COLLECTOR_CONFIGS.filter(
      (config) => config.adapter === "paylocity-board",
    );
    expect(boards.map((config) => config.organization).sort()).toEqual([
      "Buffalo City Mission",
      "Buffalo Pumps (ITT)",
      "CUBRC",
      "Carrier Process Equipment Group",
      "Chautauqua Opportunities",
      "Christa Construction",
      "Dimar Manufacturing",
      "Dynabrade",
      "FeedMore WNY",
      "Ferguson Electric",
      "Gateway Longview",
      "Graham Corporation",
      "Healthy Kids Programs",
      "Hunt Real Estate",
      "Innovative Concepts in Entertainment",
      "JSC Management Group",
      "Lactalis USA (Buffalo plant)",
      "LandPro Equipment",
      "Maplevale Farms",
      "Medical Health Associates of Western New York",
      "New Directions Youth & Family Services",
      "New View Alliance",
      "P&A Administrative Services",
      "Planned Parenthood of Central & Western New York",
      "RPCI Oncology",
      "Reid Petroleum",
      "Takeform",
      "Venture Forthe",
    ]);
    for (const board of boards) {
      expect(board.adapter === "paylocity-board" && board.boardUrl).toMatch(
        // Paylocity's own canonical URL ends at the company id for some boards.
        /^https:\/\/recruiting\.paylocity\.com\/recruiting\/jobs\/All\/[0-9a-f-]{36}(?:\/[^/]+)?$/u,
      );
    }
  });
});
