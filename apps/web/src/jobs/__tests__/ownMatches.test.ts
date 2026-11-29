import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";

import { readOwnMatches, type OwnMatchReads } from "../ownMatches";
import {
  PUBLISHED_JOBS_SNAPSHOT,
  type PublishedJob,
} from "../publishedSnapshot";

const base = PUBLISHED_JOBS_SNAPSHOT.jobs[0]!;
const role = (
  id: string,
  title: string,
  internship: boolean,
): PublishedJob => ({
  ...base,
  id,
  title,
  employmentType: internship ? "internship" : "full_time",
});

const internship = role("intern-1", "Summer Operations Intern", true);
const permanent = role("perm-1", "Staff Accountant", false);

function reads(overrides: Partial<OwnMatchReads> = {}): OwnMatchReads {
  return {
    builder: async () => null,
    projects: async () => [],
    skills: async () => null,
    jobs: () => [internship, permanent],
    ...overrides,
  };
}

describe("the open roles one person fits", () => {
  it("lists internships open now for someone who wants one, even before anything fits", async () => {
    const { matches } = await readOwnMatches(
      "u1",
      { wants: ["internship"] },
      reads(),
    );
    expect(matches.map((match) => match.jobTitle)).toContain(
      "Summer Operations Intern",
    );
    expect(matches.map((match) => match.jobTitle)).not.toContain(
      "Staff Accountant",
    );
    const listed = matches.find(
      (match) => match.jobTitle === "Summer Operations Intern",
    );
    expect(listed).toMatchObject({ projectId: null, because: [] });
    expect(listed).not.toHaveProperty("projectRepo");
  });

  it("lists no internship for someone who did not ask for one", async () => {
    const { matches } = await readOwnMatches("u1", {}, reads());
    expect(matches).toEqual([]);
  });

  it("still answers when their confirmed skills can't be read", async () => {
    const { skillMatches } = await readOwnMatches(
      "u1",
      {},
      reads({
        skills: async () => {
          throw new Error("skills unavailable");
        },
      }),
    );
    expect(skillMatches).toEqual([]);
  });
});
