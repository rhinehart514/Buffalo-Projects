import "@/jobs/collectors/testRobots";

import { describe, expect, it } from "vitest";

import { opportunitiesResponseSchema } from "../projectMatchContract";
import {
  PUBLISHED_JOBS_SNAPSHOT,
  type PublishedJob,
} from "../publishedSnapshot";
import type { JobSkill } from "../schema";
import { matchShownSkills, reachableSkills } from "../skillMatches";

import type { ShownSkill } from "@/projects/skills";

const base = PUBLISHED_JOBS_SNAPSHOT.jobs[0]!;

function job(id: string, title: string, skills: JobSkill[]): PublishedJob {
  return { ...base, id, title, facts: { ...base.facts, skills } };
}

const need = (
  value: string,
  requirement: JobSkill["requirement"],
  quote = `Experience with ${value}`,
): JobSkill => ({
  value,
  requirement,
  quote,
});

function shown(
  skill: string,
  line: string,
  strength: ShownSkill["strength"] = "shown",
): ShownSkill {
  return {
    skill,
    label: skill,
    strength,
    confirmedAt: "2026-10-07T00:00:00Z",
    audiences: [],
    evidence: [
      {
        skill,
        entryId: `entry-${skill}`,
        projectId: null,
        field: "title",
        line,
        start: 0,
        occurredAt: "2026-10-06T00:00:00Z",
        entryVisibility: "private",
        support: "work-line",
      },
    ],
    vouches: [],
  };
}

const assembler = job("assembler", "Electronics Assembler", [
  need("soldering", "required", "experience soldering through-hole components"),
  need("blueprint reading", "preferred"),
  need("drivers license", "required", "Valid driver's license"),
]);
const analyst = job("analyst", "Data Analyst", [need("sql", "mentioned")]);
const cook = job("cook", "Line Cook", [need("servsafe", "required")]);

describe("matchShownSkills", () => {
  it("returns both quotes and names required credentials plainly", () => {
    const [match, ...rest] = matchShownSkills(
      [shown("soldering", "Soldered the PMS5003 sensor onto an ESP32 board.")],
      [assembler, analyst, cook],
    );
    expect(rest).toEqual([]);
    expect(match).toMatchObject({
      jobId: "assembler",
      skills: [
        {
          skill: "soldering",
          requirement: "required",
          postingQuote: "experience soldering through-hole components",
          work: { line: "Soldered the PMS5003 sensor onto an ESP32 board." },
        },
      ],
      credentials: [{ skill: "drivers license", requirement: "required" }],
      notShownYet: [{ skill: "blueprint reading", requirement: "preferred" }],
    });
  });

  it("matches nothing without a Shown skill, and never on a Credential", () => {
    expect(matchShownSkills([], [assembler])).toEqual([]);
    expect(
      matchShownSkills([shown("servsafe", "Passed ServSafe")], [cook]),
    ).toEqual([]);
  });

  it("ranks required asks and vouched skills above mentions", () => {
    const matches = matchShownSkills(
      [shown("soldering", "Soldered it", "vouched"), shown("sql", "Wrote SQL")],
      [analyst, assembler],
    );
    expect(matches.map((match) => match.jobId)).toEqual([
      "assembler",
      "analyst",
    ]);
  });
});

describe("reachableSkills", () => {
  const jobs = [1, 2, 3, 4].map((n) =>
    job(`j${n}`, "Technician", [
      need("soldering", "required"),
      need("blueprint reading", "preferred"),
      need("cdl", "required"),
    ]),
  );

  it("suggests the adjacent skill with a concrete evidence step, never a credential", () => {
    const [reach, ...rest] = reachableSkills({
      shown: ["soldering"],
      suggested: [],
      projectListed: new Map(),
      jobs,
    });
    expect(rest).toEqual([]);
    expect(reach).toMatchObject({
      skill: "blueprint reading",
      openings: 4,
      alongside: { skill: "soldering", openings: 4 },
      project: null,
    });
    expect(reach?.suggestion).toMatch(/photo of the result/u);
  });

  it("prefers a skill the Builder's own Project lists without a line", () => {
    const [reach] = reachableSkills({
      shown: [],
      suggested: [],
      projectListed: new Map([
        ["blueprint reading", { id: "air", title: "Air sensor" }],
      ]),
      jobs,
    });
    expect(reach?.project).toEqual({ id: "air", title: "Air sensor" });
    expect(reach?.suggestion).toMatch(/^Air sensor lists Blueprint reading/u);
  });

  it("stays quiet with no work to be adjacent to", () => {
    expect(
      reachableSkills({
        shown: [],
        suggested: [],
        projectListed: new Map(),
        jobs,
      }),
    ).toEqual([]);
  });
});

describe("contract", () => {
  it("parses a full response", () => {
    const skillMatches = matchShownSkills(
      [shown("soldering", "Soldered it")],
      [assembler],
    );
    expect(
      opportunitiesResponseSchema.parse({
        matches: [],
        openings: 1,
        skillMatches,
        reachable: [],
        shownSkills: 1,
      }).skillMatches,
    ).toHaveLength(1);
  });
});
