import { describe, expect, it } from "vitest";

import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { metaDescription, pageTitle, TITLE_LIMIT } from "@/lib/searchSnippet";

import { type BuffaloNowJob, getBuffaloNowProjection } from "./buffaloNow";
import {
  applyRoute,
  employerCareersDescription,
  employerCareersTitle,
  employerHiringFacts,
  employerLocationDescription,
  employerLocationTitle,
  getEmployerLocationCollection,
  hiringAnswers,
  hiringFaqPage,
  listEmployerLocationPages,
  MAX_EMPLOYER_TOWN_SHARE,
  MIN_INDEXABLE_EMPLOYER_LOCATION_JOBS,
  postedPayRanges,
  scheduleSplit,
  storeBreakdown,
  storeOf,
} from "./employerCareers";
import {
  getJobCollectionProjection,
  listJobCollectionSlugs,
} from "./jobCollections";

const SNAPSHOT_READ_AT = new Date(
  new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt).getTime() + 60 * 60 * 1_000,
);
const NOW = getBuffaloNowProjection(
  SNAPSHOT_READ_AT.toISOString().slice(0, 10),
  SNAPSHOT_READ_AT.toISOString(),
);

function job(
  overrides: Partial<BuffaloNowJob> & { id: string; title: string },
): BuffaloNowJob {
  return {
    description: null,
    employer: "Tops Friendly Markets",
    organizationId: "org",
    location: "Amherst, NY, US",
    city: "Amherst",
    pay: null,
    deadline: null,
    applicationUrl: "https://careers.northeastgrocery.com/Tops/job/1/",
    sourceId: "tops",
    sourceUrl: "https://www.topsmarkets.com/hiring",
    sourceName: "Tops Friendly Markets",
    checkedAt: "2026-10-19T12:00:00.000Z",
    detailPath: `/jobs/${overrides.id}`,
    image: null,
    employerPath: "/jobs/employer/tops-friendly-markets",
    locationPath: "/jobs/location/amherst",
    sectorPath: "/jobs/sector/retail",
    ...overrides,
  };
}

describe("employer careers pages", () => {
  it("titles every employer page as a careers page inside Google's 60 characters", () => {
    const titles = listJobCollectionSlugs("employer", NOW).map((slug) => {
      const projection = getJobCollectionProjection("employer", slug, NOW)!;
      const facts = employerHiringFacts(slug, projection);
      expect(employerCareersDescription(facts).length).toBeLessThanOrEqual(160);
      return pageTitle(employerCareersTitle(facts.employer, facts.count));
    });
    expect(titles.length).toBeGreaterThan(10);
    for (const title of titles) {
      expect(title.length).toBeLessThanOrEqual(TITLE_LIMIT);
    }
    expect(
      titles.some((title) =>
        /^Tops Friendly Markets Careers: \d+ Jobs in Buffalo & WNY$/u.test(
          title,
        ),
      ),
    ).toBe(true);
  });

  it("falls back gracefully for long employer names", () => {
    const name = "Seneca Buffalo Creek Casino / Seneca Gaming Corporation";
    expect(employerCareersTitle(name, 19)).toBe(`${name} Jobs`);
    expect(employerCareersTitle("Moog", 1)).toBe(
      "Moog Careers: 1 Job in Buffalo & WNY",
    );
    expect(employerCareersTitle("x".repeat(70), 5)).toBe("x".repeat(70));
    expect(
      employerLocationTitle(
        "Tops Friendly Markets",
        "Amherst, NY",
        "Amherst",
        7,
      ),
    ).toBe("Tops Friendly Markets Jobs in Amherst, NY: 7 openings");
  });

  it("describes the employer's openings, towns, schedules and where to apply", () => {
    const projection = getJobCollectionProjection(
      "employer",
      "tops-friendly-markets",
      NOW,
    );
    expect(projection).not.toBeNull();
    const facts = employerHiringFacts("tops-friendly-markets", projection!);
    const description = employerCareersDescription(facts);
    expect(description).toMatch(/^\d+ open jobs at Tops Friendly Markets in /u);
    expect(description).toContain("part-time");
    expect(description).toMatch(
      /[Aa]pply on Tops Friendly Markets’ own site\.$/u,
    );
    // Whole, so the 160-character cut never drops where to apply.
    expect(description.length).toBeLessThanOrEqual(160);
  });

  it("answers hiring questions from the listings and repeats them in FAQ data", () => {
    const projection = getJobCollectionProjection(
      "employer",
      "tops-friendly-markets",
      NOW,
    )!;
    const facts = employerHiringFacts("tops-friendly-markets", projection);
    const answers = hiringAnswers(facts);
    expect(answers.map((entry) => entry.question)).toEqual([
      "Is Tops Friendly Markets hiring?",
      "Where are the Tops Friendly Markets openings?",
      // Tops states pay only in its descriptions, and description pay is
      // held back (PUBLISHED_DECISIONS), so no pay answer is given.
      "How do I apply to Tops Friendly Markets?",
    ]);
    expect(answers[0]!.answer).toContain(`${facts.count} current openings`);
    expect(answers[2]!.answer).toContain("careers.northeastgrocery.com");
    expect(answers[2]!.answer).toContain("topsmarkets.com/hiring");
    const faq = hiringFaqPage(
      answers,
      "https://buffaloprojects.com/jobs/employer/tops-friendly-markets",
    );
    expect(faq.mainEntity.map((entry) => entry.acceptedAnswer.text)).toEqual(
      answers.map((entry) => entry.answer),
    );
  });

  it("names the job board when listings came through one", () => {
    const route = applyRoute("ACV Auctions", [
      job({
        id: "acv",
        title: "Analyst",
        employer: "ACV Auctions",
        sourceName: "43North",
        sourceUrl: "https://jobs.43north.org/jobs",
        applicationUrl: "https://jobs.dayforcehcm.com/en-US/acv/1",
      }),
    ]);
    expect(route).toEqual({
      careersUrl: null,
      applicationHost: "jobs.dayforcehcm.com",
      foundThrough: "43North",
    });
  });
});

describe("employer pay", () => {
  it("reads only the employer's posted rates, never wording or implausible amounts", () => {
    const ranges = postedPayRanges([
      job({
        id: "a",
        title: "Cashier",
        pay: "$16.00 an hour",
        postedPay: { min: 16, max: 16, period: "hour", currency: "USD" },
      }),
      job({
        id: "b",
        title: "Pharmacist",
        pay: "$55.00–$72.00 an hour",
        postedPay: { min: 55, max: 72, period: "hour", currency: "USD" },
      }),
      job({
        id: "c",
        title: "Manager",
        pay: "$66,000 a year",
        postedPay: { min: 66000, max: 66000, period: "year", currency: "USD" },
      }),
      job({
        id: "d",
        title: "Adjunct",
        pay: "Salary Range: $4,500 per 3 credit hour course (employer’s wording)",
      }),
      job({
        id: "e",
        title: "Typo",
        pay: "$0.00 an hour",
        postedPay: { min: 0, max: 0, period: "hour", currency: "USD" },
      }),
      job({ id: "f", title: "Clerk", pay: null }),
    ]);
    expect(ranges).toEqual([
      { period: "hour", min: 16, max: 72, listings: 2 },
      { period: "year", min: 66_000, max: 66_000, listings: 1 },
    ]);
  });

  it("states the schedule split only as the sources report it", () => {
    expect(
      scheduleSplit([
        job({ id: "a", title: "A", employmentType: "full_time" }),
        job({ id: "b", title: "B", employmentType: "part_time" }),
        job({ id: "c", title: "C", employmentType: "unknown" }),
      ]),
    ).toBe("1 full-time and 1 part-time; 1 don't say");
    expect(scheduleSplit([job({ id: "a", title: "A" })])).toBeNull();
    expect(
      scheduleSplit([
        job({ id: "a", title: "A", employmentType: "full_time" }),
      ]),
    ).toBe("all full-time");
  });
});

describe("stores and branches", () => {
  it("reads store numbers, branch names and Wegmans store links", () => {
    const names = new Map([["224", "Maple Road"]]);
    expect(
      storeOf(
        job({ id: "a", title: "Part Time Cake Decorators Clerk Store #224" }),
        names,
      ),
    ).toEqual({
      key: "store-224",
      label: "Store #224 Maple Road",
    });
    expect(
      storeOf(job({ id: "b", title: "Fuel Associate #057 Aurora St. Xpress" })),
    ).toEqual({
      key: "store-57",
      label: "Store #57",
    });
    expect(
      storeOf(
        job({
          id: "c",
          title: "Teller - Fountain Plaza Branch",
          employer: "M&T Bank",
        }),
      ),
    ).toEqual({
      key: "branch-fountain plaza",
      label: "Fountain Plaza Branch",
    });
    expect(
      storeOf(
        job({
          id: "d",
          title: "Cashier",
          employer: "Wegmans Food Markets",
          applicationUrl:
            "https://wegmans.wd1.myworkdayjobs.com/Wegmans/job/Transit-Road/Cashier_R1",
        }),
      ),
    ).toEqual({ key: "store-transit-road", label: "Transit Road" });
    // Other Workday employers put a city or building in that slot.
    expect(
      storeOf(
        job({
          id: "e",
          title: "Branch Manager",
          employer: "KeyBank",
          applicationUrl:
            "https://keybank.wd5.myworkdayjobs.com/External/job/Buffalo-NY/Branch-Manager_R1",
        }),
      ),
    ).toBeNull();
    expect(storeOf(job({ id: "f", title: "Staff Pharmacist" }))).toBeNull();
  });

  it("groups openings by store and counts the ones that name none", () => {
    const breakdown = storeBreakdown([
      job({ id: "a", title: "Store Associate #224 Maple Road" }),
      job({ id: "b", title: "Part Time Cake Decorators Clerk Store #224" }),
      job({ id: "c", title: "Store Associate #42 University Plaza" }),
      job({ id: "d", title: "Staff Pharmacist" }),
    ]);
    expect(breakdown?.unassigned).toBe(1);
    expect(
      breakdown?.stores.map((store) => [
        store.label,
        store.town,
        store.jobs.length,
      ]),
    ).toEqual([
      ["Store #224 Maple Road", "Amherst", 2],
      ["Store #42 University Plaza", "Amherst", 1],
    ]);
    expect(
      storeBreakdown([
        job({ id: "a", title: "Store Associate #224 Maple Road" }),
      ]),
    ).toBeNull();
  });

  it("finds Tops stores in the current snapshot", () => {
    const projection = getJobCollectionProjection(
      "employer",
      "tops-friendly-markets",
      NOW,
    )!;
    const breakdown = storeBreakdown(projection.data.jobs);
    expect(breakdown?.stores.length ?? 0).toBeGreaterThan(10);
    expect(
      breakdown?.stores.some(
        (store) => store.label === "Store #212 Mineral Springs",
      ),
    ).toBe(true);
  });
});

describe("employer by town pages", () => {
  const pages = listEmployerLocationPages(NOW);
  const indexable = pages.filter((page) => page.indexable);

  it("indexes towns with enough openings that do not repeat the employer page", () => {
    expect(indexable.length).toBeGreaterThan(10);
    for (const page of indexable) {
      expect(page.count).toBeGreaterThanOrEqual(
        MIN_INDEXABLE_EMPLOYER_LOCATION_JOBS,
      );
      const total = getJobCollectionProjection("employer", page.employer, NOW)!
        .data.jobs.length;
      expect(page.count).toBeLessThanOrEqual(total * MAX_EMPLOYER_TOWN_SHARE);
    }
    expect(
      pages.some(
        (page) => page.employer === "university-at-buffalo" && !page.indexable,
      ),
    ).toBe(true);
    expect(
      indexable.some(
        (page) =>
          page.employer === "tops-friendly-markets" &&
          page.location === "amherst",
      ),
    ).toBe(true);
  });

  it("scopes a collection to one employer in one town", () => {
    const found = getEmployerLocationCollection(
      "tops-friendly-markets",
      "amherst",
      NOW,
    );
    expect(found).not.toBeNull();
    const { projection, town, employer } = found!;
    expect(town).toEqual({
      slug: "amherst",
      label: "Amherst",
      place: "Amherst, NY",
    });
    expect(
      projection.data.jobs.every((entry) => entry.city === "Amherst"),
    ).toBe(true);
    expect(projection.data.jobs.length).toBeLessThan(employer.data.jobs.length);
    expect(projection.data.collection.indexable).toBe(
      projection.data.jobs.length >= MIN_INDEXABLE_EMPLOYER_LOCATION_JOBS,
    );
    expect(
      getEmployerLocationCollection("tops-friendly-markets", "nowhere", NOW),
    ).toBeNull();
    expect(
      getEmployerLocationCollection("no-such-employer", "amherst", NOW),
    ).toBeNull();
  });

  it("keeps every indexable page's title and description inside Google's limits", () => {
    for (const page of indexable) {
      const found = getEmployerLocationCollection(
        page.employer,
        page.location,
        NOW,
      )!;
      const facts = employerHiringFacts(page.employer, found.projection);
      const title = pageTitle(
        employerLocationTitle(
          facts.employer,
          found.town.place,
          found.town.label,
          facts.count,
        ),
      );
      expect(title.length).toBeLessThanOrEqual(TITLE_LIMIT);
      expect(
        metaDescription(employerLocationDescription(facts, found.town.place))
          .length,
      ).toBeLessThanOrEqual(160);
      const answers = hiringAnswers(facts, found.town.place);
      expect(answers[0]!.question).toBe(
        `Is ${facts.employer} hiring in ${found.town.place}?`,
      );
    }
  });
});
