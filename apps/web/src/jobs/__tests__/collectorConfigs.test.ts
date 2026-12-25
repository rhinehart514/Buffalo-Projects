import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";

import {
  AUTOMATED_COLLECTOR_CONFIGS,
  JOB_COLLECTOR_CONFIGS,
} from "../collectorConfigs";
import type { RuntimeCollectorConfig } from "../collectorAdapters";
import { isWnyLocationText } from "@/places/geography";
import { WNY_COUNTIES } from "@/places/wnyMunicipalities";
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

  it("reads GEICO's national board through one office facet, not a search", () => {
    const geico = workdayConfig("geico-geico-wd1-myworkdayjobs-com-external");

    expect(geico.searchText).toBe("");
    expect(geico.appliedFacets?.["locations"]).toHaveLength(1);
  });

  it("reads West Herr's posting pages, where the base wage is stated", () => {
    // Position records carry empty content; without the page, every West
    // Herr job published without pay (audit 2026-10-26).
    expect(
      automatedConfig("west-herr-automotive-group-westherrjobs-com"),
    ).toMatchObject({ adapter: "wordpress-rest", includeDetails: true });
  });

  it("reads Wegmans from its own TalentBrew site, with the page's pay line", () => {
    // Workday answers the collector with a bot challenge since 2026-11-16;
    // jobs.wegmans.com lists the same requisitions (R0305196).
    const wegmans = AUTOMATED_COLLECTOR_CONFIGS.find(
      (config) =>
        config.sourceId ===
        "wegmans-food-markets-jobs-wegmans-com-en-buffalo-jobs",
    );
    expect(wegmans).toMatchObject({
      adapter: "talentbrew-location-pages",
      siteUrl: "https://jobs.wegmans.com",
      payLabel: "Starting Pay",
    });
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
    ).toEqual(WNY_COUNTIES);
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

  it("limits the shared DirectEmployers search to GM", () => {
    expect(
      automatedConfig(
        "general-motors-tonawanda-and-lockport-generalmotors-wd5-myworkdayjobs-com-careers-gm",
      ),
    ).toMatchObject({
      adapter: "direct-employers",
      company: "General Motors",
      siteUrl: "https://dejobs.org",
    });
  });

  it("maps every store-named WNY Workday location to a WNY town", () => {
    for (const sourceId of [
      "bj-s-wholesale-club-bjswholesaleclub-wd1-myworkdayjobs-com-bjscareers",
      "wkbw-tv-scripps-scripps-wd115-myworkdayjobs-com-scripps-careers",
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
    expect(boards.length).toBeGreaterThan(0);
    for (const board of boards) {
      expect(board.adapter === "paylocity-board" && board.boardUrl).toMatch(
        // Paylocity's own canonical URL ends at the company id for some boards.
        /^https:\/\/recruiting\.paylocity\.com\/recruiting\/jobs\/All\/[0-9a-f-]{36}(?:\/[^/]+)?$/u,
      );
    }
  });
});
