import { describe, expect, it } from "vitest";
import type { z } from "zod";

import {
  PUBLISHED_JOBS_SNAPSHOT,
  type PublishedJob,
} from "../publishedSnapshot";
import type { JobSkill } from "../schema";
import {
  defaultTracks,
  matchStudent,
  studentProfileOptions,
  studentProfileSchema,
} from "../studentMatch";
import { studentOpportunity } from "../studentTracks";

const base = PUBLISHED_JOBS_SNAPSHOT.jobs[0]!;
const unclassified: PublishedJob["classified"] = {
  ...base.classified,
  seniority: null,
  workMode: null,
  degree: null,
  occupation: null,
};

function seniority(value: string, confidence = 0.95) {
  return { value, confidence } as PublishedJob["classified"]["seniority"];
}

function skill(
  value: string,
  requirement: JobSkill["requirement"] = "required",
): JobSkill {
  return { value, requirement, quote: `Experience with ${value}` };
}

function job(
  title: string,
  overrides: Partial<PublishedJob> & { skills?: JobSkill[] } = {},
): PublishedJob {
  const { skills = [], ...rest } = overrides;
  return {
    ...base,
    id: title,
    title,
    sector: "technology",
    employmentType: "full_time",
    workMode: "onsite",
    facts: {
      ...base.facts,
      workMode: null,
      experience: null,
      deadline: null,
      skills,
    },
    classified: unclassified,
    ...rest,
  };
}

function profile(input: z.input<typeof studentProfileSchema>) {
  return studentProfileSchema.parse(input);
}

describe("studentOpportunity", () => {
  it("reads an internship from the title, not words that start with intern", () => {
    expect(studentOpportunity(job("Software Engineering Intern"))).toEqual({
      track: "internship",
      basis: "posting",
      evidence: "Intern",
    });
    expect(studentOpportunity(job("Summer Co-op, Mechanical"))?.track).toBe(
      "internship",
    );
    expect(studentOpportunity(job("Internal Auditor"))).toBeNull();
    expect(studentOpportunity(job("International Sales Rep"))).toBeNull();
  });

  it("reads the hiring system's employment type and Jev's seniority", () => {
    expect(
      studentOpportunity(
        job("Analyst Program", { employmentType: "internship" }),
      ),
    ).toMatchObject({ track: "internship", basis: "posting" });
    expect(
      studentOpportunity(
        job("Summer Analyst", {
          classified: { ...unclassified, seniority: seniority("intern") },
        }),
      ),
    ).toMatchObject({ track: "internship", basis: "classified" });
  });

  it("never treats a senior or mid-level opening as a student one", () => {
    expect(
      studentOpportunity(
        job("Intern Program Manager", {
          classified: { ...unclassified, seniority: seniority("senior") },
        }),
      ),
    ).toBeNull();
  });

  it("keeps early career to entry-level signals within two years of experience", () => {
    expect(studentOpportunity(job("Entry-Level Data Analyst"))).toMatchObject({
      track: "early-career",
      basis: "posting",
    });
    expect(
      studentOpportunity(
        job("Data Analyst", {
          classified: { ...unclassified, seniority: seniority("entry") },
        }),
      ),
    ).toMatchObject({ track: "early-career", basis: "classified" });
    expect(
      studentOpportunity(
        job("Entry Level Engineer", {
          facts: {
            ...base.facts,
            skills: [],
            experience: {
              value: { minYears: 3, maxYears: null },
              quote: "3+ years",
              origin: "description",
            },
          },
        }),
      ),
    ).toBeNull();
    expect(studentOpportunity(job("Data Analyst"))).toBeNull();
  });

  it("leaves classified entry-level roles that need no degree on the jobs board", () => {
    expect(
      studentOpportunity(
        job("Machinist I", {
          classified: {
            ...unclassified,
            seniority: seniority("entry"),
            degree: { value: "not_required", confidence: 0.9 },
          },
        }),
      ),
    ).toBeNull();
  });
});

describe("studentProfileSchema", () => {
  it("accepts only fixed options, so identifying details have nowhere to go", () => {
    expect(
      studentProfileSchema.safeParse({ year: "junior", name: "A Student" })
        .success,
    ).toBe(false);
    expect(
      studentProfileSchema.safeParse({
        year: "junior",
        email: "student@example.edu",
      }).success,
    ).toBe(false);
    expect(
      studentProfileSchema.safeParse({
        year: "junior",
        skills: ["my phone is 716 555 0100"],
      }).success,
    ).toBe(false);
    expect(
      studentProfileSchema.safeParse({ year: "junior", fields: ["unknown"] })
        .success,
    ).toBe(false);
  });

  it("normalizes skill tags and fills defaults", () => {
    expect(profile({ year: "senior", skills: [" Python "] })).toEqual({
      year: "senior",
      skills: ["python"],
      fields: [],
      areas: [],
      workModes: [],
      limit: 20,
    });
  });

  it("offers every option a picker needs", () => {
    const options = studentProfileOptions();
    expect(options.years).toContain("recent-grad");
    expect(options.fields).not.toContain("unknown");
    expect(options.skills).toContainEqual({ tag: "python", label: "Python" });
    expect(options.areas).toContainEqual({
      slug: "software-data",
      label: "Software, data and IT",
    });
  });
});

describe("matchStudent", () => {
  const supply = [
    job("Marketing Intern", { sector: "media", skills: [skill("excel")] }),
    job("Software Engineering Intern", {
      skills: [skill("python"), skill("sql", "preferred"), skill("java")],
    }),
    job("Entry-Level Data Analyst", { skills: [skill("python")] }),
    job("Senior Python Engineer", {
      skills: [skill("python")],
      classified: { ...unclassified, seniority: seniority("senior") },
    }),
  ];

  it("ranks openings by the skills and fields a student picked, and says why", () => {
    const result = matchStudent(
      profile({ year: "junior", skills: ["python", "sql"] }),
      supply,
    );
    expect(result.tracks).toEqual(["internship"]);
    expect(result.consideredCount).toBe(2);
    const [first, second] = result.matches;
    expect(first?.job.title).toBe("Software Engineering Intern");
    expect(first?.skills.map((s) => [s.skill, s.requirement])).toEqual([
      ["python", "required"],
      ["sql", "preferred"],
    ]);
    expect(first?.skills[0]?.postingQuote).toBe("Experience with python");
    expect(first?.missing.map((s) => s.skill)).toEqual(["java"]);
    expect(second?.job.title).toBe("Marketing Intern");
  });

  it("still lists every internship when a student picks no skills", () => {
    const result = matchStudent(profile({ year: "freshman" }), supply);
    expect(result.matches.map((m) => m.job.title).sort()).toEqual([
      "Marketing Intern",
      "Software Engineering Intern",
    ]);
  });

  it("keeps only the study areas a student picks, and names each match's area", () => {
    const result = matchStudent(
      profile({ year: "freshman", areas: ["software-data"] }),
      supply,
    );
    expect(result.matches.map((m) => [m.job.title, m.area])).toEqual([
      ["Software Engineering Intern", "software-data"],
    ]);
    expect(
      matchStudent(
        profile({ year: "freshman", areas: ["business"] }),
        supply,
      ).matches.map((m) => m.job.title),
    ).toEqual(["Marketing Intern"]);
  });

  it("adds early career for seniors and up, preferring it after graduation", () => {
    expect(defaultTracks("senior")).toEqual(["internship", "early-career"]);
    const result = matchStudent(
      profile({ year: "recent-grad", skills: ["python"] }),
      supply,
    );
    expect(result.matches[0]?.job.title).toBe("Entry-Level Data Analyst");
    expect(result.matches.map((m) => m.job.title)).not.toContain(
      "Senior Python Engineer",
    );
  });

  it("filters work modes but keeps openings that do not state one", () => {
    const remote = job("Remote Design Intern", { workMode: "remote" });
    const silent = job("Design Intern", { workMode: "unknown" });
    const result = matchStudent(
      profile({ year: "junior", workModes: ["remote"] }),
      [...supply, remote, silent],
    );
    expect(result.matches.map((m) => m.job.title).sort()).toEqual([
      "Design Intern",
      "Remote Design Intern",
    ]);
  });

  it("weights a picked field", () => {
    const result = matchStudent(
      profile({ year: "junior", fields: ["media"] }),
      supply,
    );
    expect(result.matches[0]).toMatchObject({ field: "media" });
    expect(result.matches[0]?.job.title).toBe("Marketing Intern");
  });

  it("respects the limit", () => {
    const result = matchStudent(profile({ year: "senior", limit: 1 }), supply);
    expect(result.consideredCount).toBe(3);
    expect(result.matches).toHaveLength(1);
  });
});
