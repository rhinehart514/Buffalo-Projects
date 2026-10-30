import { describe, expect, it } from "vitest";

import { getBuffaloNowProjection, type BuffaloNowJob } from "./buffaloNow";
import { getJobCollectionProjection } from "./jobCollections";
import {
  getJobFacetPage,
  getPartTimeTownPage,
  isInternship,
  jobFacetAnswers,
  jobFacetTitle,
  listIndexableJobFacetPages,
  listIndexableTownHubs,
  listPartTimeTowns,
  MIN_INDEXABLE_FACET_JOBS,
  MIN_INDEXABLE_PART_TIME_TOWN_JOBS,
  needsNoDegree,
  townJobsTitle,
} from "./jobFacets";

import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { retiredJobDestination } from "@/jobs/retiredJobRedirects";
import { retiredJobRedirectTable } from "@/jobs/retiredJobRedirectTable";
import { TITLE_LIMIT } from "@/lib/searchSnippet";

// Read the committed snapshot an hour after it was made, so the data is current.
const READ_AT = new Date(
  new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt).getTime() + 60 * 60 * 1_000,
);
const now = getBuffaloNowProjection(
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
    for (const town of listPartTimeTowns(now)) {
      expect(town.indexable).toBe(
        town.count >= MIN_INDEXABLE_PART_TIME_TOWN_JOBS,
      );
      const page = getPartTimeTownPage(town.slug, now);
      expect(page?.projection.data.jobs).toHaveLength(town.count);
      expect(
        page?.projection.data.jobs.every(
          (entry) => entry.employmentType === "part_time",
        ),
      ).toBe(true);
    }
    expect(getPartTimeTownPage("no-such-town", now)).toBeNull();
  });

  it("lists only indexable pages for the sitemap", () => {
    const pages = listIndexableJobFacetPages(now);
    expect(pages.length).toBeGreaterThan(0);
    for (const page of pages) {
      expect(page.projection.data.collection.indexable).toBe(true);
      expect(page.projection.data.jobs.length).toBeGreaterThanOrEqual(
        page.town
          ? MIN_INDEXABLE_PART_TIME_TOWN_JOBS
          : MIN_INDEXABLE_FACET_JOBS,
      );
    }
    expect(new Set(pages.map((page) => page.path)).size).toBe(pages.length);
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

  it("keeps the facet paths out of the closed-job redirects", () => {
    const table = retiredJobRedirectTable();
    for (const slug of ["part-time", "remote", "no-degree", "internships"]) {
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
      expect(answers.length).toBeGreaterThanOrEqual(3);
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
    const town = listPartTimeTowns(now).find((entry) => entry.indexable)!;
    const page = getPartTimeTownPage(town.slug, now)!;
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
