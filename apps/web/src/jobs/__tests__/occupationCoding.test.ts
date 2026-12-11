import "@/lib/http/testRobots";

import type { Questions, SystemOneRequest } from "@typesafe-ai/sdk";
import { describe, expect, it } from "vitest";

import { JOB_DECISION_GATES } from "../decisionGates";
import {
  isTechJob,
  jobOccupation,
  matchesFactFilters,
  occupationMajorGroup,
  publishedJob,
  type JobFactFilters,
} from "../facts";
import { normalizeJobPosting } from "../normalize";
import { occupationRequest, refreshJobOccupations } from "../occupationCoding";
import type { JobClassifications, PublishedJob } from "../schema";
import { PublishedJobSchema } from "../schema";
import type { RawJobPosting } from "../types";

import type {
  CachedJsonValue,
  ExtractionCache,
} from "@/services/groundedExtraction";
import type { JevRunner } from "@/services/jev";
import { fakeJev } from "@/test/fakeJev";

function job(overrides: RawJobPosting = {}): PublishedJob {
  return publishedJob(
    normalizeJobPosting({
      id: "test-source:1",
      sourceId: "test-source",
      externalId: "1",
      title: "Lead Software Engineer - Tech 360",
      employer: "M&T Bank",
      applicationUrl: "https://example.com/jobs/1",
      description: "<p>Design, build, and test banking software in Java.</p>",
      freshness: "current",
      ...overrides,
    }),
    "2026-09-29T12:00:00.000Z",
    "checked-at-source",
  );
}

function memoryCache(): ExtractionCache {
  const store = new Map<string, CachedJsonValue>();
  return {
    read: async (key) => store.get(key),
    write: async (key, value) => {
      store.set(key, value);
    },
  };
}

/** A Jev that picks `label` (or the first proposed code) at `confidence`. */
function pickingJev(confidence: number, label?: string) {
  return fakeJev((request: SystemOneRequest<Questions>) => {
    const question = request.questions["occupation"];
    if (question?.type !== "choice") {
      throw new Error("expected the occupation choice");
    }
    const labels = Object.keys(question.criteria);
    const choice = label ?? labels[0]!;
    return {
      occupation: {
        type: "choice",
        choice,
        confidence,
        probabilities: Object.fromEntries(
          labels.map((name) => [name, name === choice ? confidence : 0]),
        ),
      },
    };
  });
}

function withOccupation(
  code: string,
  title: string,
  confidence = 0.95,
): PublishedJob {
  const base = job();
  return {
    ...base,
    classified: {
      ...base.classified,
      occupation: { value: { code, title }, confidence },
    },
  };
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

describe("the occupation request", () => {
  it("offers the proposed codes and none, with the title and description", () => {
    const proposal = occupationRequest({
      title: "Lead Software Engineer - Tech 360",
      canonicalTitle: null,
      employer: "M&T Bank",
      description: "<p>Build software.</p>",
    });
    const question = proposal!.request.questions["occupation"];
    if (question?.type !== "choice") {
      throw new Error("expected the occupation choice");
    }
    const labels = Object.keys(question.criteria);
    expect(labels).toEqual([
      ...proposal!.candidates.map((candidate) => candidate.code),
      "none",
    ]);
    expect(labels[0]).toBe("15-1252.00");
    expect(proposal!.request.state).toEqual({
      title: "Lead Software Engineer - Tech 360",
      employer: "M&T Bank",
      description: "Build software.",
    });
  });

  it("asks nothing when no O*NET title matches", () => {
    expect(
      occupationRequest({
        title: "Zzyzx",
        canonicalTitle: null,
        employer: null,
        description: null,
      }),
    ).toBeNull();
  });
});

describe("coding occupations in a refresh", () => {
  it("publishes an accepted pick and reports it", async () => {
    const { jobs, report } = await refreshJobOccupations([job()], [], {
      run: pickingJev(0.93).run,
      cache: memoryCache(),
    });
    expect(jobs[0]!.classified.occupation).toEqual({
      value: { code: "15-1252.00", title: "Software Developers" },
      confidence: 0.93,
    });
    expect(report).toMatchObject({
      proposed: 1,
      coded: 1,
      calls: 1,
      majorGroups: { "15": 1 },
      techJobs: 1,
    });
    expect(report.gates.accept).toBe(1);
  });

  it("publishes no code below the gate or for none of these", async () => {
    const unsure = await refreshJobOccupations([job()], [], {
      run: pickingJev(JOB_DECISION_GATES.occupation.accept - 0.05).run,
    });
    expect(unsure.jobs[0]!.classified.occupation?.value).toBeNull();
    expect(unsure.report.gates.unsure).toBe(1);

    const none = await refreshJobOccupations([job()], [], {
      run: pickingJev(0.99, "none").run,
    });
    expect(none.jobs[0]!.classified.occupation).toEqual({
      value: null,
      confidence: 0.99,
    });
    expect(none.report.none).toBe(1);
  });

  it("rejects a code Jev was not offered", async () => {
    const { jobs, report } = await refreshJobOccupations([job()], [], {
      run: pickingJev(0.99, "29-1141.00").run,
    });
    expect(report.failed).toBe(1);
    expect(jobs[0]!.classified.occupation).toBeNull();
  });

  it("serves unchanged postings from the cache and keeps the other classifications", async () => {
    const cache = memoryCache();
    const run = pickingJev(0.9);
    const seniority: JobClassifications["seniority"] = {
      value: "lead",
      confidence: 0.97,
    };
    const input = { ...job(), classified: { ...job().classified, seniority } };
    const first = await refreshJobOccupations([input], [], {
      run: run.run,
      cache,
    });
    const second = await refreshJobOccupations([input], first.jobs, {
      run: pickingJev(0.99, "none").run,
      cache,
    });
    expect(run.calls).toHaveBeenCalledTimes(1);
    expect(second.report).toMatchObject({ calls: 0, cacheHits: 1 });
    expect(second.jobs[0]!.classified).toEqual(first.jobs[0]!.classified);
    expect(second.jobs[0]!.classified.seniority).toEqual(seniority);
  });

  it("keeps the previous occupation without a key or when a call fails", async () => {
    const previous = withOccupation("15-1252.00", "Software Developers");
    const kept = await refreshJobOccupations([job()], [previous], {
      run: null,
      cache: memoryCache(),
    });
    expect(kept.jobs[0]!.classified.occupation).toEqual(
      previous.classified.occupation,
    );
    expect(kept.report.kept).toBe(1);

    const failing: JevRunner = async () => {
      throw new Error("HTTP 503");
    };
    const failed = await refreshJobOccupations([job()], [previous], {
      run: failing,
    });
    expect(failed.jobs[0]!.classified.occupation).toEqual(
      previous.classified.occupation,
    );
    expect(failed.report.failureSamples[0]).toContain("HTTP 503");
  });
});

describe("reading occupations", () => {
  it("reads a coded occupation with its SOC code and major group", () => {
    const coded = withOccupation(
      "15-1299.08",
      "Computer Systems Engineers/Architects",
      0.88,
    );
    expect(jobOccupation(coded)).toEqual({
      code: "15-1299.08",
      socCode: "15-1299",
      title: "Computer Systems Engineers/Architects",
      confidence: 0.88,
    });
    expect(occupationMajorGroup(coded)).toBe("15");
    expect(isTechJob(coded)).toBe(true);
  });

  it("treats uncoded and gated-out postings as having no occupation", () => {
    const gatedOut: PublishedJob = {
      ...job(),
      classified: {
        ...job().classified,
        occupation: { value: null, confidence: 0.5 },
      },
    };
    for (const posting of [job(), gatedOut]) {
      expect(jobOccupation(posting)).toBeNull();
      expect(occupationMajorGroup(posting)).toBeNull();
      expect(isTechJob(posting)).toBe(false);
    }
  });

  it("counts tech-enabled occupations but not other computer-adjacent ones", () => {
    expect(
      isTechJob(
        withOccupation(
          "11-3021.00",
          "Computer and Information Systems Managers",
        ),
      ),
    ).toBe(true);
    expect(isTechJob(withOccupation("27-1024.00", "Graphic Designers"))).toBe(
      false,
    );
  });

  it("filters by occupation prefix and tech jobs", () => {
    const developer = withOccupation("15-1252.00", "Software Developers");
    const nurse = withOccupation("29-1141.00", "Registered Nurses");
    const matches = (posting: PublishedJob, filters: Partial<JobFactFilters>) =>
      matchesFactFilters(posting, { ...NO_FILTERS, ...filters });

    expect(matches(developer, { occupation: "15-1252" })).toBe(true);
    expect(matches(developer, { occupation: "15-12" })).toBe(true);
    expect(matches(developer, { occupation: "29" })).toBe(false);
    expect(matches(nurse, { occupation: "29" })).toBe(true);
    expect(matches(job(), { occupation: "15" })).toBe(false);
    expect(matches(developer, { techOnly: true })).toBe(true);
    expect(
      matches(
        { ...developer, title: "Team Captain (Front End)" },
        { techOnly: true },
      ),
    ).toBe(false);
    expect(matches(nurse, { techOnly: true })).toBe(false);
    expect(matches(job(), { techOnly: true })).toBe(false);
  });

  it("reads a snapshot written before occupations existed as never asked", () => {
    const { occupation: _omitted, ...older } = job().classified;
    const parsed = PublishedJobSchema.parse({ ...job(), classified: older });
    expect(parsed.classified.occupation).toBeNull();
  });
});
