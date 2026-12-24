import { describe, expect, it } from "vitest";

import { type BuffaloNowJob } from "./buffaloNow";
import { getJobCollectionProjection } from "./jobCollections";
import {
  getJobFacetPage,
  getTownFacetPage,
  jobFacetDescription,
  isInternship,
  jobFacetAnswers,
  jobFacetTitle,
  listIndexableJobFacetPages,
  listIndexableTownHubs,
  listFacetTowns,
  MIN_INDEXABLE_FACET_JOBS,
  MIN_INDEXABLE_EMPLOYMENT_TOWN_JOBS,
  needsNoDegree,
  townJobsTitle,
} from "./jobFacets";

import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { retiredJobDestination } from "@/jobs/retiredJobRedirects";
import { retiredJobRedirectTable } from "@/jobs/retiredJobRedirectTable";
import { TITLE_LIMIT } from "@/lib/searchSnippet";
import { bundledProjection } from "@/test/publishedReads";

// Read the committed snapshot an hour after it was made, so the data is current.
const READ_AT = new Date(
  new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt).getTime() + 60 * 60 * 1_000,
);
const now = bundledProjection(
  READ_AT.toISOString().slice(0, 10),
  READ_AT.toISOString(),
);

function withJobs(jobs: readonly BuffaloNowJob[]) {
  return { ...now, data: { ...now.data, jobs: [...jobs] } };
}

function job(overrides: Partial<BuffaloNowJob>): BuffaloNowJob {
  return { ...now.data.jobs[0]!, ...overrides };
}

describe("job facet gating", () => {
  it("indexes a Buffalo-wide facet page only at the minimum", () => {
    const partTime = now.data.jobs.filter(
      (entry) => entry.employmentType === "part_time",
    );
    expect(partTime.length).toBeGreaterThanOrEqual(MIN_INDEXABLE_FACET_JOBS);
    const below = getJobFacetPage(
      "part-time",
      withJobs(partTime.slice(0, MIN_INDEXABLE_FACET_JOBS - 1)),
    );
    const at = getJobFacetPage(
      "part-time",
      withJobs(partTime.slice(0, MIN_INDEXABLE_FACET_JOBS)),
    );
    expect(below?.projection.data.collection.indexable).toBe(false);
    expect(at?.projection.data.collection.indexable).toBe(true);
    expect(
      getJobFacetPage(
        "internships",
        withJobs(now.data.jobs.filter((entry) => !isInternship(entry))),
      ),
    ).toBeNull();
  });

  it("indexes a part-time town page only at five part-time openings", () => {
    for (const town of listFacetTowns("part-time", now)) {
      expect(town.indexable).toBe(
        town.count >= MIN_INDEXABLE_EMPLOYMENT_TOWN_JOBS,
      );
      const page = getTownFacetPage("part-time", town.slug, now);
      expect(page?.projection.data.jobs).toHaveLength(town.count);
      expect(
        page?.projection.data.jobs.every(
          (entry) => entry.employmentType === "part_time",
        ),
      ).toBe(true);
    }
    expect(getTownFacetPage("part-time", "no-such-town", now)).toBeNull();
  });

  it("lists only indexable pages for the sitemap", () => {
    const pages = listIndexableJobFacetPages(now);
    expect(pages.length).toBeGreaterThan(0);
    for (const page of pages) {
      expect(page.projection.data.collection.indexable).toBe(true);
      expect(page.projection.data.jobs.length).toBeGreaterThanOrEqual(
        page.town
          ? MIN_INDEXABLE_EMPLOYMENT_TOWN_JOBS
          : MIN_INDEXABLE_FACET_JOBS,
      );
    }
    expect(new Set(pages.map((page) => page.path)).size).toBe(pages.length);
  });

  it("builds a projection's pages once, and a new projection's afresh", () => {
    // /jobs asks for these on every search; rebuilding them per ask took
    // over a second a request.
    expect(listIndexableJobFacetPages(now)).toBe(
      listIndexableJobFacetPages(now),
    );
    expect(listFacetTowns("full-time", now)).toBe(
      listFacetTowns("full-time", now),
    );
    const fewer = withJobs(now.data.jobs.slice(0, 10));
    expect(listIndexableJobFacetPages(fewer)).not.toBe(
      listIndexableJobFacetPages(now),
    );
    expect(listFacetTowns("full-time", fewer).length).toBeLessThan(
      listFacetTowns("full-time", now).length,
    );
  });

  it("counts no degree only from a confident or stated decision", () => {
    const decision = (basis: "posting" | "classified", confidence: number) =>
      job({
        attributes: {
          workMode: null,
          seniority: null,
          degree: { value: "not_required", basis, confidence },
        },
      });
    expect(needsNoDegree(decision("classified", 0.95))).toBe(true);
    expect(needsNoDegree(decision("classified", 0.8))).toBe(false);
    expect(needsNoDegree(decision("posting", 0.5))).toBe(true);
    expect(needsNoDegree(job({ attributes: undefined }))).toBe(false);
  });

  it("counts internships from the record, never from a title", () => {
    expect(
      isInternship(
        job({
          title: "Internal Medicine Physician",
          employmentType: "full_time",
          openingKind: "job",
          opportunityKind: "job",
          attributes: { workMode: null, degree: null, seniority: null },
        }),
      ),
    ).toBe(false);
    expect(isInternship(job({ employmentType: "internship" }))).toBe(true);
  });

  it("finds tech occupations across industries without including retail front ends", () => {
    const occupation = {
      code: "15-1252.00",
      socCode: "15-1252",
      title: "Software Developers",
    };
    const developer = job({ occupation, title: "Front End Developer" });
    const page = getJobFacetPage(
      "tech",
      withJobs([
        developer,
        job({ occupation, title: "Team Captain (Front End)" }),
        job({ occupation: null, title: "Technology Sales" }),
        job({
          occupation: {
            code: "29-1141.00",
            socCode: "29-1141",
            title: "Registered Nurses",
          },
        }),
      ]),
    );
    expect(page?.projection.data.jobs).toEqual([developer]);
    expect(page?.projection.data.collection.indexable).toBe(false);
  });

  it("keeps the facet paths out of the closed-job redirects", () => {
    const table = retiredJobRedirectTable();
    for (const slug of [
      "part-time",
      "remote",
      "no-degree",
      "internships",
      "tech",
    ]) {
      expect(retiredJobDestination(slug, table)).toBeNull();
    }
  });
});

describe("job facet words", () => {
  it("titles every page within a search result, with its count", () => {
    for (const page of listIndexableJobFacetPages(now)) {
      const title = jobFacetTitle(page);
      expect(title.length).toBeLessThanOrEqual(TITLE_LIMIT);
      expect(title).toContain(
        page.projection.data.jobs.length.toLocaleString("en-US"),
      );
    }
  });

  it("answers each page from its own openings", () => {
    const pages = listIndexableJobFacetPages(now);
    const firstAnswers = new Set<string>();
    for (const page of pages) {
      const answers = jobFacetAnswers(page);
      // Hiring and applying are always answerable; omit pay Q&A below the sample floor.
      expect(answers.length).toBeGreaterThanOrEqual(2);
      for (const entry of answers) {
        expect(`${entry.question} ${entry.answer}`).not.toMatch(
          /undefined|NaN|null/u,
        );
      }
      firstAnswers.add(answers[0]!.answer);
    }
    // No two pages open with the same answer: the words are data, not a template.
    expect(firstAnswers.size).toBe(pages.length);
  });

  it("titles a part-time town page the way searchers type it", () => {
    const town = listFacetTowns("part-time", now).find(
      (entry) => entry.indexable,
    )!;
    const page = getTownFacetPage("part-time", town.slug, now)!;
    expect(jobFacetTitle(page)).toMatch(
      new RegExp(`^Part-Time Jobs in ${town.label}(, NY)?: \\d+ openings`, "u"),
    );
  });

  it("titles town pages with their schedule split, within a search result", () => {
    for (const town of listIndexableTownHubs(now)) {
      const projection = getJobCollectionProjection(
        "location",
        town.slug,
        now,
      )!;
      const title = townJobsTitle(projection);
      expect(title.length).toBeLessThanOrEqual(TITLE_LIMIT);
      expect(title.startsWith(`Jobs in ${town.label}`)).toBe(true);
      const { facts, jobs } = projection.data;
      if (facts.fullTime === jobs.length && title.includes(":")) {
        expect(title).toContain("full-time");
      }
      if (facts.partTime > 0 && facts.partTime < jobs.length) {
        expect(title).toMatch(/part-time$|openings?$|NY$/u);
      }
    }
  });
});

describe("full-time town pages", () => {
  it("indexes a town at five stated full-time openings", () => {
    const jobs = Array.from({ length: 5 }, (_, i) =>
      job({
        id: `pilot-${i}`,
        detailPath: `/jobs/pilot-${i}`,
        city: "Amherst",
        location: "Amherst, NY",
        locationPath: "/jobs/location/amherst",
        employmentType: "full_time",
      }),
    );
    expect(
      getTownFacetPage("full-time", "amherst", withJobs(jobs.slice(0, 4)))
        ?.projection.data.collection.indexable,
    ).toBe(false);
    const projection = withJobs(jobs);
    const page = getTownFacetPage("full-time", "amherst", projection)!;
    expect(page.path).toBe("/jobs/full-time/amherst");
    expect(page.projection.data.collection.indexable).toBe(true);
    expect(jobFacetTitle(page)).toBe(
      "Full-Time Jobs in Amherst, NY: 5 openings",
    );
    expect(getTownFacetPage("full-time", "buffalo", projection)).toBeNull();
    expect(
      getTownFacetPage(
        "full-time",
        "amherst",
        withJobs(
          jobs.map((entry) => ({ ...entry, employmentType: "unknown" })),
        ),
      ),
    ).toBeNull();
    expect(
      listFacetTowns("full-time", projection).map((town) => town.slug),
    ).toEqual(["amherst"]);
    expect(
      listIndexableJobFacetPages(projection).map((entry) => entry.path),
    ).toContain(page.path);
    expect(
      listIndexableJobFacetPages(projection).map((entry) => entry.path),
    ).not.toContain("/jobs/full-time");
  });

  it("lists every town with enough full-time openings, and the hub once it has eight", () => {
    const openings = (city: string, count: number) =>
      Array.from({ length: count }, (_, i) =>
        job({
          id: `ft-${city}-${i}`,
          detailPath: `/jobs/ft-${city}-${i}`,
          city,
          location: `${city}, NY`,
          locationPath: `/jobs/location/${city.toLowerCase()}`,
          employmentType: "full_time",
        }),
      );
    const projection = withJobs([
      ...openings("Kenmore", 5),
      ...openings("Hamburg", 4),
    ]);
    const paths = listIndexableJobFacetPages(projection).map((p) => p.path);
    expect(paths).toContain("/jobs/full-time/kenmore");
    expect(paths).not.toContain("/jobs/full-time/hamburg");
    expect(paths).toContain("/jobs/full-time");
    const hub = getJobFacetPage("full-time", projection)!;
    expect(
      hub.projection.data.relatedGroups
        .find((group) => group.title === "Full-time jobs by town")!
        .links.map((l) => l.href),
    ).toEqual(["/jobs/full-time/kenmore"]);
    expect(
      getJobFacetPage("full-time", withJobs(openings("Kenmore", 7)))?.projection
        .data.collection.indexable,
    ).toBe(false);
  });

  it("keeps every facet description within 160 characters and includes the page scope", () => {
    for (const page of listIndexableJobFacetPages(now)) {
      expect(jobFacetDescription(page).length).toBeLessThanOrEqual(160);
      expect(jobFacetDescription(page)).toContain(page.titlePlace);
    }
  });
});

it("links the two schedules within a pilot town and keeps nearby towns relevant", () => {
  const openings = (town: string, type: string, count: number) =>
    Array.from({ length: count }, (_, i) =>
      job({
        id: `${town}-${type}-${i}`,
        detailPath: `/jobs/${town}-${type}-${i}`,
        city: town,
        location: `${town}, NY`,
        locationPath: `/jobs/location/${town.toLowerCase()}`,
        employmentType: type,
      }),
    );
  const projection = withJobs([
    ...openings("Amherst", "part_time", 5),
    ...openings("Amherst", "full_time", 5),
    ...openings("Getzville", "part_time", 5),
    ...openings("Olean", "part_time", 20),
  ]);
  const partTime = getTownFacetPage("part-time", "amherst", projection)!;
  const fullTime = getTownFacetPage("full-time", "amherst", projection)!;
  const links = (page: typeof partTime) =>
    page.projection.data.relatedGroups
      .flatMap((group) => group.links)
      .map((link) => link.href);
  expect(links(partTime)).toContain(fullTime.path);
  expect(links(fullTime)).toContain(partTime.path);
  const nearby = partTime.projection.data.relatedGroups.find(
    (group) => group.title === "Part-time jobs in nearby towns",
  )!;
  expect(nearby.links.map((link) => link.href)).toEqual([
    "/jobs/part-time/getzville",
  ]);
});
