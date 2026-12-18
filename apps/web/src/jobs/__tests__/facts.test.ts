import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";

import {
  factsMarkdown,
  scoreJobFacts,
  selectJobFacts,
  type JobFactsInput,
} from "../descriptionFacts";
import { descriptionMarkdown } from "../description";
import {
  jobDeadline,
  jobSeniority,
  jobWorkMode,
  publishedJob,
  sourceFieldFacts,
  withPublishedDecisions,
} from "../facts";
import { refreshJobFacts } from "../factsRefresh";
import { normalizeJobPosting } from "../normalize";
import type { PublishedJob } from "../schema";
import type { RawJobPosting } from "../types";

import type { ExtractionCache } from "@/services/groundedExtraction";
import { fakeJev as makeFakeJev } from "@/test/fakeJev";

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
const YES = new Map<string, number>(
  Object.entries({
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
  }),
);

const REQUIREMENT = new Map<string, string>(
  Object.entries({
    Excel: "required",
    "Blueprint reading": "preferred",
    blueprints: "mentioned",
    CNC: "mentioned",
  }),
);

/** A Jev stand-in that answers from the tables above and counts calls. */
function fakeJev() {
  const jev = makeFakeJev((request) => {
    const answers = Object.fromEntries(
      Object.entries(request.questions).map(([name, question]) => {
        const span =
          /\("([^"]*)"\)/.exec(String(question.instructions))?.[1] ?? "";
        if (question.type !== "choice") {
          const yes = name.endsWith("_prefer") ? 0.5 : (YES.get(span) ?? 0.01);
          return [name, { type: "noul", noul: yes }];
        }
        const labels = Object.keys(question.criteria);
        const label = labels.includes("hour")
          ? "hour"
          : (REQUIREMENT.get(span) ?? "mentioned");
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
      }),
    );
    return answers;
  });
  return { run: jev.run, calls: () => jev.calls.mock.calls.length };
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
    normalizeJobPosting(
      {
        sourceId: "test-source",
        externalId: "cnc-1",
        title: "CNC Machinist II",
        employer: "Test Employer",
        applicationUrl: "https://example.com/jobs/cnc-1",
        description: DESCRIPTION,
        freshness: "current",
        ...overrides,
      },
      "disclosed",
    ),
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
        run: makeFakeJev((request) =>
          Object.fromEntries(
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
        ).run,
      },
    );
    expect(selectJobFacts(scores!).pay?.value.period).toBe("year");
  });

  it("returns null when Jev is unavailable and nothing is cached", async () => {
    expect(await scoreJobFacts(INPUT, { run: null })).toBeNull();
  });

  /** A Jev that finds every amount equally plausible as hourly pay. */
  const undecidedJev = () =>
    makeFakeJev((request) =>
      Object.fromEntries(
        Object.entries(request.questions).map(([name, question]) =>
          question.type === "choice"
            ? [
                name,
                {
                  type: "choice",
                  choice: "hour",
                  confidence: 0.9,
                  probabilities: {
                    hour: 0.9,
                    day: 0.02,
                    week: 0.02,
                    month: 0.02,
                    year: 0.04,
                  },
                },
              ]
            : [name, { type: "noul", noul: 0.6 }],
        ),
      ),
    ).run;

  it("reads a labeled minimum and maximum as one range", async () => {
    // Highmark's Workday layout: each label and amount in its own paragraph.
    for (const description of [
      "<p><b>Pay Range Minimum:</b></p><p>$25.00</p><p><b>Pay Range Maximum:</b></p><p>$37.50</p>",
      "<p>Pay Range Minimum: $25.00 Pay Range Maximum: $37.50</p>",
    ]) {
      const scores = await scoreJobFacts(
        { ...INPUT, title: "Client Service Manager / NY", description },
        { run: undecidedJev() },
      );
      expect(scores?.pay).toHaveLength(1);
      expect(selectJobFacts(scores!).pay?.value).toEqual({
        min: 25,
        max: 37.5,
        period: "hour",
        currency: "USD",
      });
    }
  });

  it("reads a starting rate under a label on the line above as a minimum", async () => {
    // Tops 1245359300 (Lancaster warehouse selectors), 2026-10-16. Its four
    // rates for two selector roles stay unstated (the eval's hand label);
    // the labeled starting rate is still read as a minimum, not a range.
    const description = `<p><strong>Pay Rate Starting at: </strong></p>
<p>$22.15/ hr training rate of pay for perishable and grocery selectors.  Upon completion of training, rate of pay for perishable and grocery selectors starts at $25.16.</p>
<p> </p>
<p>$22.65/ hr training rate of pay for freezer selectors.  Upon completion of training, rate of pay for freezer selectors starts at $25.45. </p>
<p>Rates of pay are determined by labor contract seniority </p>`;
    const scores = await scoreJobFacts(
      { ...INPUT, title: "Warehouse Associate- Selectors", description },
      { run: undecidedJev() },
    );
    expect(
      scores?.pay.map(({ candidate }) => [
        candidate.text,
        candidate.bound,
        candidate.labeled,
      ]),
    ).toEqual([
      ["$22.15", "min", true],
      ["$25.16", "min", false],
      ["$22.65", null, false],
      ["$25.45", "min", false],
    ]);
    expect(selectJobFacts(scores!).pay).toBeNull();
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

describe("published decisions", () => {
  const decided: PublishedJob = {
    ...job(),
    facts: {
      ...job().facts,
      pay: {
        value: { min: 20, max: 25, period: "hour", currency: "USD" },
        quote: "$20-$25 an hour",
        origin: "description",
      },
    },
    classified: {
      ...job().classified,
      workMode: { value: "hybrid", confidence: 0.97 },
      seniority: { value: "mid", confidence: 0.95 },
    },
  };
  const all = {
    descriptionPay: true,
    degree: true,
    workMode: true,
    seniority: true,
  };

  it("hides a decision that is off, and keeps it when on", () => {
    const off = withPublishedDecisions(decided, {
      ...all,
      descriptionPay: false,
      workMode: false,
      seniority: false,
    });
    expect(off.facts.pay).toBeNull();
    expect(jobWorkMode(off)).toBeNull();
    expect(jobSeniority(off)).toBeNull();
    expect(withPublishedDecisions(decided, all)).toBe(decided);
  });

  it("keeps pay the hiring system states", () => {
    const stated = job({
      compensation: { min: 30, max: 32, period: "hour", currency: "USD" },
    });
    expect(
      withPublishedDecisions(stated, { ...all, descriptionPay: false }).facts
        .pay,
    ).toMatchObject({ origin: "source-field" });
  });
});

describe("stated work mode", () => {
  const now = new Date("2026-09-25T12:00:00Z");
  const STATED = `${DESCRIPTION}<p>Work Arrangement: Onsite</p>`;

  it("publishes a mode the posting states, with its words, under a hiring-system field", () => {
    expect(
      sourceFieldFacts(job({ description: STATED }), descriptionMarkdown)
        .workMode,
    ).toEqual({
      value: "onsite",
      quote: "Work Arrangement: Onsite",
      origin: "description",
    });
    // A hiring-system field still wins.
    expect(
      sourceFieldFacts(
        job({ description: STATED, workMode: "remote" }),
        descriptionMarkdown,
      ).workMode,
    ).toEqual({ value: "remote", quote: null, origin: "source-field" });
    // An address is not a statement.
    expect(
      sourceFieldFacts(job({ location: "250 Delaware Ave, Buffalo, NY 14202" }))
        .workMode,
    ).toBeNull();
  });

  it("keeps the statement for a job kept without its text, and drops it when new text stops stating it", async () => {
    const previous = (
      await refreshJobFacts([job({ description: STATED })], [], {
        run: null,
        now,
      })
    ).jobs;
    expect(previous[0]!.facts.workMode?.value).toBe("onsite");

    const kept = await refreshJobFacts(
      [{ ...previous[0]!, description: null }],
      previous,
      { run: null, now },
    );
    expect(kept.jobs[0]!.facts.workMode).toEqual(previous[0]!.facts.workMode);

    const rewritten = await refreshJobFacts([job()], previous, {
      run: null,
      now,
    });
    expect(rewritten.jobs[0]!.facts.workMode).toBeNull();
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
      inputTokens: 400,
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
      run: async () => {
        throw new Error("503");
      },
      now,
    });
    expect(failing.report.failed).toBe(1);
    expect(failing.report.failureSamples[0]).toContain("503");
    expect(failing.jobs[0]!.facts).toEqual(previous[0]!.facts);
  });
});
