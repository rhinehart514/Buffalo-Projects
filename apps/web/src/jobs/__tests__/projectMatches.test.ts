import type { MatchSource } from "@/projects/matchingEvidence";
import "@/jobs/collectors/testRobots";

import { describe, expect, it } from "vitest";

import { contentWords, matchJobs } from "../projectMatches";
import {
  PUBLISHED_JOBS_SNAPSHOT,
  type PublishedJob,
} from "../publishedSnapshot";

const base = PUBLISHED_JOBS_SNAPSHOT.jobs[0]!;

function job(
  title: string,
  overrides: Partial<PublishedJob> = {},
): PublishedJob {
  return {
    ...base,
    id: title,
    title,
    employer: "Westside Arts",
    sector: "arts_culture",
    opportunityKind: "contract",
    ...overrides,
  };
}

const doorList: MatchSource = {
  projectId: "door-list",
  title: "Door List",
  text: [
    "Door List",
    "Sign-in at the door that becomes the mailing list for community events",
    "Looking for two venues to pilot it",
  ],
};

describe("contentWords", () => {
  it("drops filler and folds plurals", () => {
    expect(
      contentWords("Looking for Events and the venues in Buffalo"),
    ).toEqual(["event", "venue"]);
  });
});

describe("matchJobs", () => {
  it("matches on the job's own title and says why", () => {
    const [match] = matchJobs([doorList], [job("Community Events Contractor")]);
    expect(match).toMatchObject({
      projectId: "door-list",
      projectTitle: "Door List",
      jobTitle: "Community Events Contractor",
      employer: "Westside Arts",
      kind: "Contract",
    });
    expect(match?.because).toEqual(["community", "event"]);
    expect(match?.path).toMatch(/^\/jobs\//u);
  });

  it("never matches on sector or kind alone", () => {
    const arts: MatchSource = {
      projectId: "zine",
      title: "Zine",
      text: ["arts culture contract"],
    };
    expect(matchJobs([arts], [job("Line Cook")])).toEqual([]);
  });

  it("ranks stronger overlaps first and keeps two per project", () => {
    const matches = matchJobs(
      [doorList],
      [
        job("Mailing List Clerk"),
        job("Community Events Sign-in Lead"),
        job("Community Events Host"),
      ],
    );
    expect(matches.map((m) => m.jobTitle)).toEqual([
      "Community Events Sign-in Lead",
      "Community Events Host",
    ]);
  });

  it("drops a match that rests on one word", () => {
    expect(matchJobs([doorList], [job("Events Host")])).toEqual([]);
  });

  it("returns nothing when there is nothing to read", () => {
    expect(
      matchJobs(
        [{ projectId: null, title: "You", text: [null, ""] }],
        [job("Events Host")],
      ),
    ).toEqual([]);
  });
});
