import "@/test/pinJobsSnapshotClock";

import { describe, expect, it } from "vitest";

import {
  eventsQuestions,
  homeQuestions,
  jobsQuestions,
  mapFaqPage,
} from "./mapQuestions";

import { getBuffaloNowProjection } from "@/queries/buffaloNow";
import { pinClockToJobsSnapshot } from "@/test/jobsSnapshotClock";

pinClockToJobsSnapshot();

const projection = getBuffaloNowProjection();
const { jobs, counts } = projection.data;

describe("map questions", () => {
  it("answers from the published index, not fixed copy", () => {
    const [what] = homeQuestions(projection);
    expect(what?.answer).toContain(jobs.length.toLocaleString("en-US"));
    // The upcoming count the sidebar reads, labelled with its window.
    expect(what?.answer).toContain(
      `${counts.upcomingEvents.toLocaleString("en-US")} upcoming event`,
    );

    const pay = jobsQuestions(projection).find((entry) =>
      entry.question.includes("pay"),
    );
    const withPay = jobs.filter((job) => job.postedPay).length;
    expect(pay?.answer).toMatch(
      new RegExp(`^${withPay.toLocaleString("en-US")} of `),
    );
  });

  it("names the employers with the most openings", () => {
    const counts = new Map<string, number>();
    for (const job of jobs) {
      counts.set(job.employer, (counts.get(job.employer) ?? 0) + 1);
    }
    const [top] = [...counts.entries()].sort((a, b) => b[1] - a[1]);
    const hiring = jobsQuestions(projection).find((entry) =>
      entry.question.startsWith("Who is hiring"),
    );
    expect(hiring?.answer.startsWith(`${top![0]} (`)).toBe(true);
  });

  it("never answers with 0 of 0, and agrees with a count of one", () => {
    const pay = (list: typeof jobs) =>
      jobsQuestions({
        ...projection,
        data: { ...projection.data, jobs: list },
      }).find((entry) => entry.question.includes("pay"))?.answer;
    expect(pay([])).toBe(
      "Only when the employer posted it. Buffalo Projects never estimates pay.",
    );
    expect(pay(jobs.slice(0, 1))).toMatch(/^[01] of 1 listing shows the pay/);
  });

  it("repeats the shown words in FAQPage structured data", () => {
    const questions = eventsQuestions(projection);
    const faq = mapFaqPage(questions, "https://buffaloprojects.com/events");
    expect(faq["@type"]).toBe("FAQPage");
    expect(faq.mainEntity.map((entry) => entry.name)).toEqual(
      questions.map((entry) => entry.question),
    );
    expect(faq.mainEntity[0]?.acceptedAnswer.text).toBe(questions[0]?.answer);
  });
});
