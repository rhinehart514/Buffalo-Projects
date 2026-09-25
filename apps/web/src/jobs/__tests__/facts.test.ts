import type { Question, Questions } from "@typesafe-ai/sdk";
import { describe, expect, it } from "vitest";

import {
  factsMarkdown,
  scoreJobFacts,
  selectJobFacts,
  type JobFactsInput,
} from "../descriptionFacts";
import { jobDeadline, publishedJob, sourceFieldFacts } from "../facts";
import { refreshJobFacts } from "../factsRefresh";
import { normalizeJobPosting } from "../normalize";
import type { PublishedJob } from "../schema";
import type { RawJobPosting } from "../types";

import type { ExtractionCache } from "@/services/groundedExtraction";
import type { JevRunner } from "@/services/jev";

const DESCRIPTION = `<p>Rich's has annual sales of $5.9 billion and over 75 years of history.</p>
<h2>Requirements</h2>
<ul>
<li>2+ years of experience operating CNC machines, or 4 years in any manufacturing role.</li>
<li>Must be 18 years of age.</li>
<li>Experience with Excel required.</li>
</ul>
<h2>Nice to have</h2>
<ul><li>Blueprint reading a plus.</li></ul>
<h2>Duties</h2>
<ul><li>Program CNC machines and read blueprints daily.</li></ul>
<p><strong>Posting Closing Date:</strong></p>
<p>October 15, 2026</p>
<p>Pay: $24.50 - $29.00 per hour. Sign-on bonus of $1,000.</p>`;

/** What a careful reader would answer, keyed by the span Jev is shown. */
const YES: Record<string, number> = {
  "$24.50 - $29.00": 0.85,
  "$1,000": 0.04,
  "$5.9 billion": 0.02,
  "2+ years": 0.9,
  "4 years": 0.8,
  "18 years": 0.03,
  "75 years": 0.01,
  Excel: 0.95,
  CNC: 0.9,
  "Blueprint reading": 0.9,
  blueprints: 0.7,
  "October 15, 2026": 0.93,
};

const REQUIREMENT: Record<string, string> = {
  Excel: "required",
  "Blueprint reading": "preferred",
  blueprints: "mentioned",
  CNC: "mentioned",
};

/** A Jev stand-in that answers from the tables above and counts calls. */
function fakeJev() {
  let calls = 0;
  const run = ((request: { questions: Questions }) => {
    calls += 1;
    const answers = Object.fromEntries(
      Object.entries(request.questions).map(
        ([name, question]: [string, Question]) => {
          const span =
            /\("([^"]*)"\)/.exec(String(question.instructions))?.[1] ?? "";
          if (question.type !== "choice") {
            const yes = name.endsWith("_prefer") ? 0.5 : (YES[span] ?? 0.01);
            return [name, { type: "noul", noul: yes }];
          }
          const labels = Object.keys(question.criteria);
          const label = labels.includes("hour")
            ? "hour"
            : (REQUIREMENT[span] ?? "mentioned");
          return [
            name,
            {
              type: "choice",
              choice: label,
              confidence: 0.9,
              probabilities: Object.fromEntries(
                labels.map((each) => [each, each === label ? 0.9 : 0.02]),
              ),
            },
          ];
        },
      ),
    );
    return Promise.resolve({
      model: "jev-test",
      answers,
      usage: { input_tokens: 500, output_tokens: 50 },
    });
  }) as unknown as JevRunner;
  return { run, calls: () => calls };
}

function memoryCache(): ExtractionCache {
  const store = new Map<string, unknown>();
  return {
    read: (key) => Promise.resolve(store.get(key)),
    write: (key, value) => {
      store.set(key, value);
      return Promise.resolve();
    },
  };
}

const INPUT: JobFactsInput = {
  title: "CNC Machinist II",
  location: "Buffalo, NY",
  description: DESCRIPTION,
  reference: new Date("2026-09-25T12:00:00Z"),
};

function job(overrides: RawJobPosting = {}): PublishedJob {
  return publishedJob(
    normalizeJobPosting({
      sourceId: "test-source",
      externalId: "cnc-1",
      title: "CNC Machinist II",
      employer: "Test Employer",
      applicationUrl: "https://example.com/jobs/cnc-1",
      description: DESCRIPTION,
      freshness: "current",
      ...overrides,
    }),
    "2026-09-25T12:00:00.000Z",
    "checked-at-source",
  );
}

describe("description facts", () => {
  it("publishes values parsed from the spans Jev picked, quoted exactly", async () => {
    const scores = await scoreJobFacts(INPUT, { run: fakeJev().run });
    const facts = selectJobFacts(scores!);
    const markdown = factsMarkdown(DESCRIPTION);

    expect(facts.pay?.value).toEqual({
      min: 24.5,
      max: 29,
      period: "hour",
      currency: "USD",
    });
    // Alternative paths are all accepted; the fact is the least required.
    expect(facts.experience?.value).toEqual({ minYears: 2, maxYears: null });
    expect(facts.deadline?.value).toBe("2026-10-15");
    expect(facts.deadline?.quote).toContain("Posting Closing Date");
    // One skill per tag, at the strongest requirement any mention states.
    expect(
      facts.skills.map(({ value, requirement }) => [value, requirement]),
    ).toEqual([
      ["cnc", "mentioned"],
      ["excel", "required"],
      ["blueprint reading", "preferred"],
    ]);
    for (const quote of [
      facts.pay?.quote,
      facts.experience?.quote,
      facts.deadline?.quote,
      ...facts.skills.map((skill) => skill.quote),
    ]) {
      expect(markdown).toContain(quote);
    }
  });

  it("asks one request per field with candidates, and none without", async () => {
    const jev = fakeJev();
    await scoreJobFacts(INPUT, { run: jev.run });
    expect(jev.calls()).toBe(4);

    const quiet = fakeJev();
    const scores = await scoreJobFacts(
      { ...INPUT, description: "<p>Friendly team, great benefits.</p>" },
      { run: quiet.run },
    );
    expect(quiet.calls()).toBe(0);
    expect(selectJobFacts(scores!)).toEqual({
      pay: null,
      experience: null,
      deadline: null,
      skills: [],
    });
  });

  it("drops a period that makes the amount implausible", async () => {
    const scores = await scoreJobFacts(
      { ...INPUT, description: "<p>Annual salary: $56,000 - $76,000</p>" },
      {
        run: (async (request: { questions: Questions }) => ({
          model: "jev-test",
          usage: { input_tokens: 1, output_tokens: 1 },
          answers: Object.fromEntries(
            Object.entries(request.questions).map(([name, question]) =>
              question.type === "choice"
                ? [
                    name,
                    {
                      type: "choice",
                      choice: "hour",
                      confidence: 0.6,
                      probabilities: {
                        hour: 0.6,
                        day: 0.02,
                        week: 0.02,
                        month: 0.02,
                        year: 0.34,
                      },
                    },
                  ]
                : [name, { type: "noul", noul: 0.9 }],
            ),
          ),
        })) as unknown as JevRunner,
      },
    );
    expect(selectJobFacts(scores!).pay?.value.period).toBe("year");
  });

  it("returns null when Jev is unavailable and nothing is cached", async () => {
    expect(await scoreJobFacts(INPUT, { run: null })).toBeNull();
  });
});

describe("source-field facts", () => {
  it("prefers hiring-system fields and reads a dated deadline", () => {
    const posting = job({
      compensation: { min: 30, max: 32, period: "hour", currency: "USD" },
      workMode: "hybrid",
      deadline: "2026-10-31T23:59:00Z",
    });
    expect(sourceFieldFacts(posting)).toMatchObject({
      pay: {
        value: { min: 30, max: 32, period: "hour", currency: "USD" },
        origin: "source-field",
      },
      workMode: { value: "hybrid", origin: "source-field" },
      deadline: { value: "2026-10-31", origin: "source-field" },
    });
    expect(jobDeadline(posting)).toBe("2026-10-31");
    expect(
      sourceFieldFacts(job({ deadline: "Open until filled" })).deadline,
    ).toBeNull();
  });
});

describe("refreshing job facts", () => {
  const now = new Date("2026-09-25T12:00:00Z");

  it("reads once, then serves the unchanged description from cache", async () => {
    const cache = memoryCache();
    const jev = fakeJev();
    const first = await refreshJobFacts([job()], [], {
      run: jev.run,
      cache,
      now,
    });
    expect(first.report).toMatchObject({
      withDescription: 1,
      read: 1,
      calls: 4,
      cacheHits: 0,
      inputTokens: 2_000,
      gained: { pay: 1, experience: 1, deadline: 1, skills: 1 },
      coverage: { pay: 1, experience: 1, deadline: 1, skills: 1 },
    });
    expect(first.jobs[0]!.facts.descriptionHash).toMatch(/^[a-f0-9]{64}$/);
    expect(jobDeadline(first.jobs[0]!)).toBe("2026-10-15");

    const second = await refreshJobFacts([job()], first.jobs, {
      run: null,
      cache,
      now,
    });
    expect(second.report).toMatchObject({ calls: 0, cacheHits: 4, kept: 0 });
    expect(second.report.gained.pay).toBe(0);
    expect(second.jobs[0]!.facts).toEqual(first.jobs[0]!.facts);
  });

  it("keeps previous facts when Jev is unavailable or fails", async () => {
    const previous = (
      await refreshJobFacts([job()], [], {
        run: fakeJev().run,
        cache: memoryCache(),
        now,
      })
    ).jobs;
    const changed = job({ description: `${DESCRIPTION}<p>Updated.</p>` });

    const offline = await refreshJobFacts([changed], previous, {
      run: null,
      now,
    });
    expect(offline.report).toMatchObject({ kept: 1, calls: 0 });
    expect(offline.jobs[0]!.facts).toEqual(previous[0]!.facts);

    const failing = await refreshJobFacts([changed], previous, {
      run: (() => Promise.reject(new Error("503"))) as unknown as JevRunner,
      now,
    });
    expect(failing.report.failed).toBe(1);
    expect(failing.report.failureSamples[0]).toContain("503");
    expect(failing.jobs[0]!.facts).toEqual(previous[0]!.facts);
  });
});
