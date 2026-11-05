import "@/jobs/collectors/testRobots";

import { describe, expect, it } from "vitest";

import { classificationRequest, refreshJobClassifications } from "../classify";
import { JOB_DECISION_GATES } from "../decisionGates";
import {
  builderFit,
  jobDegree,
  jobSeniority,
  jobWorkMode,
  matchesFactFilters,
  noDegreeRequired,
  publishedJob,
  type JobFactFilters,
} from "../facts";
import { normalizeJobPosting } from "../normalize";
import {
  DEGREE_CLASSES,
  SENIORITY_CLASSES,
  WORK_MODE_CLASSES,
  type JobClassifications,
  type PublishedJob,
} from "../schema";
import type { RawJobPosting } from "../types";

import type { ExtractionCache } from "@/services/groundedExtraction";
import type { JevRunner } from "@/services/jev";
import { fakeJev as makeFakeJev } from "@/test/fakeJev";

function job(overrides: RawJobPosting = {}): PublishedJob {
  return publishedJob(
    normalizeJobPosting({
      id: "test-source:1",
      sourceId: "test-source",
      externalId: "1",
      title: "Senior Software Engineer",
      employer: "Test Startup",
      applicationUrl: "https://example.com/jobs/1",
      description:
        "<p>Build our platform. Hybrid in Buffalo. No degree required.</p>",
      freshness: "current",
      ...overrides,
    }),
    "2026-09-25T12:00:00.000Z",
    "checked-at-source",
  );
}

function memoryCache(): ExtractionCache & { size: () => number } {
  const store = new Map<string, unknown>();
  return {
    read: async (key) => store.get(key),
    write: async (key, value) => {
      store.set(key, value);
    },
    size: () => store.size,
  };
}

interface FakeAnswers {
  degree?: [string, number];
  workMode?: [string, number];
  seniority?: [string, number];
  builderFit?: [number, number];
}

/** A Jev stand-in that answers only the questions it was asked. */
function fakeJev(answers: FakeAnswers = {}) {
  const {
    degree = ["not_required", 0.97],
    workMode = ["hybrid", 0.99],
    seniority = ["senior", 0.98],
    builderFit = [3, 0.9],
  } = answers;
  // Jev returns a probability for every label.
  const choice = (
    [label, confidence]: [string, number],
    labels: readonly string[],
  ) => ({
    type: "choice",
    choice: label,
    confidence,
    probabilities: Object.fromEntries(
      labels.map((name) => [name, name === label ? confidence : 0]),
    ),
  });
  const all = new Map<string, object>(
    Object.entries({
      degree: choice(degree, DEGREE_CLASSES),
      workMode: choice(workMode, WORK_MODE_CLASSES),
      seniority: choice(seniority, SENIORITY_CLASSES),
      builderFit: {
        type: "score",
        score: builderFit[0],
        confidence: builderFit[1],
        legend: {},
        probabilities: {},
      },
    }),
  );
  return makeFakeJev((request) =>
    Object.fromEntries(
      Object.keys(request.questions).map((name) => {
        const answer = all.get(name);
        if (!answer) {
          throw new Error(`No classification fixture for ${name}`);
        }
        return [name, answer];
      }),
    ),
  );
}

const NO_FILTERS: JobFactFilters = {
  workMode: null,
  minPay: null,
  payPeriod: null,
  payDisclosed: false,
  noDegreeRequired: false,
  seniority: null,
  skill: null,
  occupation: null,
  techOnly: false,
};

describe("Jev job classifications", () => {
  it("asks all four questions of a description and two of a bare title", () => {
    const withDescription = classificationRequest({
      title: "Engineer",
      employer: "Acme",
      listedBy: "Acme",
      description: "<p>Hybrid.</p>",
    });
    const titleOnly = classificationRequest({
      title: "Engineer",
      employer: "Acme",
      listedBy: "43North",
      description: null,
    });
    expect(Object.keys(withDescription.questions)).toEqual([
      "degree",
      "workMode",
      "seniority",
      "builderFit",
    ]);
    expect(Object.keys(titleOnly.questions)).toEqual([
      "seniority",
      "builderFit",
    ]);
    expect(withDescription.questions["degree"]).toMatchObject({
      type: "choice",
      criteria: {
        required: expect.any(String),
        preferred: expect.any(String),
        not_required: expect.any(String),
        unstated: expect.any(String),
      },
    });
  });

  it("publishes accepted decisions and gates the rest to unstated", async () => {
    const run = fakeJev({
      degree: ["not_required", 0.97],
      // Below the work-mode gate: must not publish "onsite".
      workMode: ["onsite", JOB_DECISION_GATES.workMode.accept - 0.1],
      seniority: ["senior", 0.95],
      builderFit: [3, 0.9],
    });
    const { jobs, report } = await refreshJobClassifications([job()], [], {
      run: run.run,
      cache: memoryCache(),
    });
    const classified = jobs[0]!.classified;

    expect(classified.degree).toEqual({
      value: "not_required",
      confidence: 0.97,
    });
    expect(classified.workMode?.value).toBe("unstated");
    expect(classified.seniority?.value).toBe("senior");
    expect(classified.builderFit).toEqual({ value: 1, confidence: 0.9 });
    expect(report).toMatchObject({
      withDescription: 1,
      classified: 1,
      calls: 1,
      inputTokens: 100,
      outputTokens: 5,
    });
    expect(report.gates.workMode.unsure).toBe(1);
    expect(report.gates.degree.accept).toBe(1);
    expect(report.distribution.builderFit).toEqual({ "1.00": 1 });
  });

  it("drops a spread builder-fit answer to unknown", async () => {
    const { jobs } = await refreshJobClassifications([job()], [], {
      run: fakeJev({ builderFit: [2.08, 0.08] }).run,
    });
    expect(jobs[0]!.classified.builderFit).toEqual({
      value: null,
      confidence: 0.08,
    });
    expect(builderFit(jobs[0]!)).toBeNull();
  });

  it("serves unchanged postings from the cache so daily runs never flip", async () => {
    const cache = memoryCache();
    const run = fakeJev();
    const first = await refreshJobClassifications([job()], [], {
      run: run.run,
      cache,
    });
    const second = await refreshJobClassifications([job()], first.jobs, {
      run: fakeJev({ seniority: ["mid", 0.99] }).run,
      cache,
    });

    expect(run.calls).toHaveBeenCalledTimes(1);
    expect(second.report).toMatchObject({ calls: 0, cacheHits: 1 });
    expect(second.jobs[0]!.classified).toEqual(first.jobs[0]!.classified);
  });

  it("keeps the previous decisions without a key or a cached answer", async () => {
    const previous: JobClassifications = {
      degree: { value: "preferred", confidence: 0.91 },
      workMode: { value: "remote", confidence: 0.99 },
      seniority: { value: "mid", confidence: 0.93 },
      builderFit: { value: 0.67, confidence: 0.8 },
      occupation: null,
    };
    const { jobs, report } = await refreshJobClassifications(
      [job()],
      [{ ...job(), classified: previous }],
      { run: null, cache: memoryCache() },
    );
    expect(jobs[0]!.classified).toEqual(previous);
    expect(report).toMatchObject({ kept: 1, classified: 0, calls: 0 });
  });

  it("keeps the previous decisions when a call fails", async () => {
    const previous: JobClassifications = {
      degree: null,
      workMode: null,
      seniority: { value: "lead", confidence: 0.95 },
      builderFit: null,
      occupation: null,
    };
    const run: JevRunner = async () => {
      throw new Error("HTTP 503");
    };
    const { jobs, report } = await refreshJobClassifications(
      [job()],
      [{ ...job(), classified: previous }],
      { run },
    );
    expect(jobs[0]!.classified).toEqual(previous);
    expect(report.failed).toBe(1);
    expect(report.failureSamples[0]).toContain("HTTP 503");
  });

  it("rejects an answer outside the question's enum", async () => {
    const { jobs, report } = await refreshJobClassifications([job()], [], {
      run: fakeJev({ degree: ["phd", 0.99] }).run,
    });
    expect(report.failed).toBe(1);
    expect(jobs[0]!.classified.degree).toBeNull();
  });
});

describe("reading facts and classifications", () => {
  it("prefers the posting's fact and labels each value's basis", () => {
    const stated: PublishedJob = {
      ...job({ workMode: "remote" }),
      classified: {
        degree: { value: "required", confidence: 0.99 },
        workMode: { value: "hybrid", confidence: 0.99 },
        seniority: { value: "unstated", confidence: 0.6 },
        builderFit: { value: 0.33, confidence: 0.7 },
        occupation: null,
      },
    };
    expect(jobWorkMode(stated)).toEqual({
      value: "remote",
      basis: "posting",
      confidence: null,
    });
    expect(jobDegree(stated)).toEqual({
      value: "required",
      basis: "classified",
      confidence: 0.99,
    });
    expect(jobSeniority(stated)).toBeNull();
  });

  it("filters on accepted classifications when the posting is silent", () => {
    const classified: PublishedJob = {
      ...job(),
      classified: {
        degree: { value: "not_required", confidence: 0.95 },
        workMode: { value: "hybrid", confidence: 0.99 },
        seniority: { value: "entry", confidence: 0.93 },
        builderFit: null,
        occupation: null,
      },
    };
    const silent = job();

    expect(noDegreeRequired(classified)).toBe(true);
    expect(noDegreeRequired(silent)).toBe(false);
    expect(
      matchesFactFilters(classified, { ...NO_FILTERS, workMode: "hybrid" }),
    ).toBe(true);
    expect(
      matchesFactFilters(classified, { ...NO_FILTERS, seniority: "entry" }),
    ).toBe(true);
    expect(
      matchesFactFilters(silent, { ...NO_FILTERS, seniority: "entry" }),
    ).toBe(false);
  });

  it("never lets a gated-out decision satisfy a filter", () => {
    const gatedOut: PublishedJob = {
      ...job(),
      classified: {
        degree: { value: "unstated", confidence: 0.7 },
        workMode: { value: "unstated", confidence: 0.9 },
        seniority: { value: "unstated", confidence: 0.5 },
        builderFit: { value: null, confidence: 0.2 },
        occupation: null,
      },
    };
    expect(noDegreeRequired(gatedOut)).toBe(false);
    expect(
      matchesFactFilters(gatedOut, { ...NO_FILTERS, workMode: "hybrid" }),
    ).toBe(false);
  });
});
