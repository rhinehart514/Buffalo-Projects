import "@/test/pinJobsSnapshotClock";

import { describe, expect, it } from "vitest";

import { collectionAnswers } from "./collectionAnswers";
import { getJobCollection } from "../../app/(utilities)/jobs/_lib/collections";

import { getBuffaloNowProjection } from "@/queries/buffaloNow";
import { listJobCollectionSlugs } from "@/queries/jobCollections";

const [slug] = listJobCollectionSlugs("location", getBuffaloNowProjection());

describe("collection answers", () => {
  it("answers a town's questions from its listings", () => {
    const projection = getJobCollection("location", slug!);
    expect(projection).toBeTruthy();
    const answers = collectionAnswers(projection!, "in Buffalo, NY");
    const { jobs, facts } = projection!.data;

    expect(answers[0]?.question).toBe("Who is hiring in Buffalo, NY?");
    expect(answers[0]?.answer).toContain(
      `${jobs.length.toLocaleString("en-US")} current opening`,
    );
    const partTime = answers.find((entry) =>
      entry.question.startsWith("Are there part-time"),
    );
    if (facts.partTime) {
      expect(partTime?.answer).toMatch(/^Yes\. /u);
    }
    expect(answers.at(-1)?.question).toBe("How do I apply?");
    for (const entry of answers) {
      expect(entry.answer).not.toMatch(/undefined|NaN/u);
    }
  });
});

describe("collection answers with roles", () => {
  it("names the most common roles only when asked", () => {
    const projection = getJobCollection("location", slug!)!;
    const question = (entry: { question: string }) =>
      entry.question.startsWith("What kinds of jobs");
    expect(collectionAnswers(projection, "in Buffalo, NY").some(question)).toBe(
      false,
    );
    const roles = collectionAnswers(projection, "in Buffalo, NY", {
      roles: true,
    }).find(question);
    if (projection.data.jobs.filter((job) => job.occupation).length >= 2) {
      expect(roles?.answer).toMatch(/^The most common roles are .+\(\d+\)/u);
    }
  });
});
