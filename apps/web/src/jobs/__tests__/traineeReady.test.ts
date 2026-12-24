import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";

import { findCredential } from "../credentials";
import { publishedJob } from "../facts";
import { normalizeJobPosting } from "../normalize";
import type { JobClassifications, JobFacts, PublishedJob } from "../schema";
import {
  credentialMatches,
  isItSupportTitle,
  traineeReadyCredentials,
} from "../traineeReady";

function decision<T extends string>(value: T) {
  return { value, confidence: 0.9 };
}

function isTraineeReady(posting: PublishedJob): boolean {
  return traineeReadyCredentials(posting).length > 0;
}

function job(
  title: string,
  {
    seniority = null,
    degree = null,
    skills = [],
    minYears = null,
  }: {
    seniority?: JobClassifications["seniority"];
    degree?: JobClassifications["degree"];
    skills?: string[];
    minYears?: number | null;
  } = {},
): PublishedJob {
  const base = publishedJob(
    normalizeJobPosting({
      sourceId: "test-source",
      externalId: title,
      title,
      employer: "Test Employer",
      applicationUrl: "https://example.com/jobs/1",
      freshness: "current",
    }),
    "2026-09-25T12:00:00.000Z",
    "checked-at-source",
  );
  const facts: JobFacts = {
    ...base.facts,
    skills: skills.map((value) => ({
      value,
      requirement: "required",
      quote: value,
    })),
    experience:
      minYears === null
        ? null
        : {
            value: { minYears, maxYears: null },
            quote: `${minYears} years`,
            origin: "description",
          },
  };
  return {
    ...base,
    facts,
    classified: { ...base.classified, seniority, degree },
  };
}

describe("IT support titles", () => {
  it.each([
    "IT Help Desk Technician I",
    "Desktop Support / User Support Technician",
    "Service Desk Analyst",
    "IT Support Specialist",
    "Technical Support Representative",
    "Systems Administrator I",
    "Technology Support Technician",
  ])("recognizes %s", (title) => {
    expect(isItSupportTitle(title)).toBe(true);
  });

  it.each([
    "Customer Support Rep",
    "Pharmacy Technician",
    "Research Support Specialist",
    "Provider Network Specialist",
    "Split it support shifts",
  ])("rejects %s", (title) => {
    expect(isItSupportTitle(title)).toBe(false);
  });
});

describe("credential matching", () => {
  const aPlus = findCredential("comptia-a-plus")!;
  const networkPlus = findCredential("comptia-network-plus")!;

  it("matches on a shared skill tag", () => {
    const posting = job("Operations Analyst", { skills: ["tcp/ip"] });
    expect(credentialMatches(posting, networkPlus)).toBe(true);
    expect(credentialMatches(posting, aPlus)).toBe(true);
  });

  it("accepts a support title only for broad IT-support credentials", () => {
    const posting = job("Help Desk Technician");
    expect(credentialMatches(posting, aPlus)).toBe(true);
    expect(credentialMatches(posting, networkPlus)).toBe(false);
  });

  it("ignores office skills every clerical job asks for", () => {
    expect(
      isTraineeReady(
        job("Office Assistant", { skills: ["microsoft office", "excel"] }),
      ),
    ).toBe(false);
  });
});

describe("trainee-ready rule", () => {
  it("admits entry, intern, and unstated levels", () => {
    expect(isTraineeReady(job("Help Desk Technician"))).toBe(true);
    expect(
      isTraineeReady(
        job("Help Desk Technician", { seniority: decision("entry") }),
      ),
    ).toBe(true);
    expect(
      isTraineeReady(
        job("IT Support Intern", { seniority: decision("intern") }),
      ),
    ).toBe(true);
    expect(
      isTraineeReady(
        job("Help Desk Technician", { seniority: decision("unstated") }),
      ),
    ).toBe(true);
  });

  it.each(["mid", "senior", "lead", "executive"] as const)(
    "rejects %s seniority",
    (level) => {
      expect(
        isTraineeReady(
          job("Help Desk Technician", { seniority: decision(level) }),
        ),
      ).toBe(false);
    },
  );

  it("rejects a required degree and admits preferred or none", () => {
    expect(
      isTraineeReady(
        job("Help Desk Technician", { degree: decision("required") }),
      ),
    ).toBe(false);
    for (const degree of ["preferred", "not_required", "unstated"] as const) {
      expect(
        isTraineeReady(
          job("Help Desk Technician", { degree: decision(degree) }),
        ),
      ).toBe(true);
    }
  });

  it("rejects more than two years of stated experience", () => {
    expect(isTraineeReady(job("Help Desk Technician", { minYears: 2 }))).toBe(
      true,
    );
    expect(isTraineeReady(job("Help Desk Technician", { minYears: 3 }))).toBe(
      false,
    );
  });

  it("needs a credential skill or a support title", () => {
    expect(isTraineeReady(job("Warehouse Associate"))).toBe(false);
    expect(
      traineeReadyCredentials(
        job("Warehouse Associate", { skills: ["firewalls"] }),
      ).map(({ slug }) => slug),
    ).toEqual(["comptia-network-plus", "comptia-security-plus", "cybersafe"]);
  });
});
