import { expect, it } from "vitest";

import { getPublicJobs } from "./read";
import { readPublishedJob } from "./publicRead";
import { toPublicJob } from "./searchHelpers";

import { BUNDLED_JOBS } from "@/test/publishedReads";

it("tells a person and an agent the same about every opening", () => {
  const now = BUNDLED_JOBS.generatedAt;
  const jobs = getPublicJobs(now, BUNDLED_JOBS);
  expect(jobs.length).toBeGreaterThan(0);
  for (const job of jobs) {
    const agent = toPublicJob(job, job.checkedAt);
    const { builderFit, ...attributes } = agent.attributes;
    expect(readPublishedJob(agent.id ?? "", now, BUNDLED_JOBS)).toMatchObject({
      detailPath: agent.pagePath,
      deadline: agent.deadline,
      workMode: agent.workMode,
      sourceUrl: agent.sourceUrl,
      postedPay: agent.facts.pay?.value ?? null,
      attributes,
      builderFit,
    });
  }
});
