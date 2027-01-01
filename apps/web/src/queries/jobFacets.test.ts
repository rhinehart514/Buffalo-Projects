import { describe, expect, it } from "vitest";

import { type BuffaloNowJob } from "./buffaloNow";
import { getJobCollectionProjection } from "./jobCollections";
import {
  getJobFacetPage,
  jobFacetDescription,
  isInternship,
  jobFacetAnswers,
  jobFacetTitle,
  listIndexableJobFacetPages,
  listIndexableTownHubs,
  MIN_INDEXABLE_FACET_JOBS,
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

  it("lists only indexable pages for the sitemap", () => {
    const pages = listIndexableJobFacetPages(now);
    expect(pages.length).toBeGreaterThan(0);
    for (const page of pages) {
      expect(page.projection.data.collection.indexable).toBe(true);
      expect(page.projection.data.jobs.length).toBeGreaterThanOrEqual(
        MIN_INDEXABLE_FACET_JOBS,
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
    const fewer = withJobs(now.data.jobs.slice(0, 10));
    expect(listIndexableJobFacetPages(fewer)).not.toBe(
      listIndexableJobFacetPages(now),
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

describe("facet pages", () => {
  it("counts each town's matching openings and opens the town on them", () => {
    const openings = (city: string, type: string, count: number) =>
      Array.from({ length: count }, (_, i) =>
        job({
          id: `${city}-${type}-${i}`,
          detailPath: `/jobs/${city}-${type}-${i}`,
          city,
          location: `${city}, NY`,
          locationPath: `/jobs/location/${city.toLowerCase()}`,
          employmentType: type,
        }),
      );
    const projection = withJobs([
      ...openings("Kenmore", "full_time", 8),
      ...openings("Kenmore", "part_time", 3),
      ...openings("Hamburg", "full_time", 1),
    ]);
    const towns = (facet: "full-time" | "part-time") =>
      getJobFacetPage(facet, projection)!.projection.data.relatedGroups.find(
        (group) => group.title.endsWith("by town"),
      )!.links;
    // Hamburg's own page is too small to send anyone to.
    expect(towns("full-time")).toEqual([
      {
        href: "/jobs/location/kenmore?show=full-time",
        label: "Kenmore",
        count: 8,
      },
    ]);
    expect(towns("part-time")[0]).toMatchObject({
      href: "/jobs/location/kenmore?show=part-time",
      count: 3,
    });
  });

  it("keeps every facet description within 160 characters and includes the page scope", () => {
    for (const page of listIndexableJobFacetPages(now)) {
      expect(jobFacetDescription(page).length).toBeLessThanOrEqual(160);
      expect(jobFacetDescription(page)).toContain("Buffalo & WNY");
    }
  });
});
