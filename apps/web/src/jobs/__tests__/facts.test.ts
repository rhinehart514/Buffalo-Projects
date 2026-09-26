import { describe, expect, it } from "vitest";

import {
  jobFactsSource,
  verifyJobFacts,
  type JobFactsExtraction,
} from "../factExtraction";
import { noDegreeRequired, publishedJob, sourceFieldFacts } from "../facts";
import { refreshJobFacts } from "../factsRefresh";
import { normalizeJobPosting } from "../normalize";
import type { PublishedJob } from "../schema";
import type { RawJobPosting } from "../types";

import type { ExtractionCache } from "@/services/groundedExtraction";
import type {
  createStructuredResponse,
  StructuredResponseOptions,
} from "@/services/openaiClient";

const DESCRIPTION = `<p>Join our Buffalo plant team.</p>
<ul>
<li>High school diploma or GED required; no college degree needed.</li>
<li>2+ years of experience operating CNC machines.</li>
<li>Experience with Mastercam and G-code a plus.</li>
</ul>
<p>This is an on-site role. Pay: $24.50 - $29.00 per hour.</p>`;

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

const none = { value: null, quote: null };

function extraction(
  overrides: Partial<JobFactsExtraction> = {},
): JobFactsExtraction {
  return {
    pay: none,
    degree: none,
    experience: none,
    workMode: none,
    seniority: none,
    skills: [],
    ...overrides,
  };
}

const ACCURATE = extraction({
  pay: {
    value: { min: 24.5, max: 29, period: "hour" },
    quote: "Pay: $24.50 - $29.00 per hour.",
  },
  degree: {
    value: { requirement: "not_required", level: "high_school" },
    quote: "High school diploma or GED required; no college degree needed.",
  },
  experience: {
    value: { minYears: 2, maxYears: null },
    quote: "2+ years of experience operating CNC machines.",
  },
  workMode: { value: "onsite", quote: "This is an on-site role." },
  seniority: { value: "mid", quote: "CNC Machinist II" },
  skills: [
    {
      value: "Mastercam",
      quote: "Experience with Mastercam and G-code a plus.",
    },
    { value: "G-code", quote: "Experience with Mastercam and G-code a plus." },
  ],
});

describe("job facts", () => {
  const source = jobFactsSource("CNC Machinist II", DESCRIPTION);

  it("reads HTML descriptions as Markdown with the title first", () => {
    expect(source.startsWith("TITLE: CNC Machinist II\n\n")).toBe(true);
    expect(source).toContain("High school diploma or GED required");
    expect(source).not.toContain("<li>");
  });

  it("keeps every claim whose quote says what it claims", () => {
    const { facts, rejected } = verifyJobFacts(ACCURATE, source);

    expect(rejected).toEqual([]);
    expect(facts.pay?.value).toEqual({
      min: 24.5,
      max: 29,
      period: "hour",
      currency: "USD",
    });
    expect(facts.degree?.value).toEqual({
      requirement: "not_required",
      level: "high_school",
    });
    expect(facts.experience?.value).toEqual({ minYears: 2, maxYears: null });
    expect(facts.workMode?.value).toBe("onsite");
    expect(facts.seniority?.value).toBe("mid");
    expect(facts.skills.map((skill) => skill.value)).toEqual([
      "mastercam",
      "g-code",
    ]);
  });

  it("rejects claims the quote does not support", () => {
    const { facts, rejected } = verifyJobFacts(
      extraction({
        // Right quote, wrong number.
        pay: {
          value: { min: 25.5, max: 29, period: "hour" },
          quote: "Pay: $24.50 - $29.00 per hour.",
        },
        // The quote says the opposite.
        degree: {
          value: { requirement: "required", level: "bachelor" },
          quote:
            "High school diploma or GED required; no college degree needed.",
        },
        // Invented text.
        experience: {
          value: { minYears: 5, maxYears: null },
          quote: "5+ years of machining experience",
        },
        workMode: { value: "remote", quote: "This is an on-site role." },
        seniority: { value: "senior", quote: "CNC Machinist II" },
        skills: [
          { value: "SolidWorks", quote: "Experience with Mastercam" },
          { value: "Mastercam", quote: "Experience with Mastercam" },
        ],
      }),
      source,
    );

    expect(facts).toEqual({
      pay: null,
      degree: null,
      experience: null,
      workMode: null,
      seniority: null,
      skills: [{ value: "mastercam", quote: "Experience with Mastercam" }],
    });
    expect(rejected).toEqual([
      "pay: pay quote does not contain 25.5",
      "degree: degree marked required but its quote softens it",
      "experience: quote is not in the posting",
      "workMode: work mode remote is not named in its quote",
      "seniority: seniority senior is not named in its quote",
      "skill SolidWorks: not named in its quote",
    ]);
  });

  it("refuses a pay period the quote contradicts or leaves ambiguous", () => {
    const text =
      "TITLE: Analyst\n\nSalary range: $70,000 - $85,000. Or $900 each.";
    const { rejected } = verifyJobFacts(
      extraction({
        pay: {
          value: { min: 70_000, max: 85_000, period: "hour" },
          quote: "Salary range: $70,000 - $85,000.",
        },
      }),
      text,
    );
    expect(rejected).toEqual([
      "pay: pay period hour contradicts its quote (year)",
    ]);
    expect(
      verifyJobFacts(
        extraction({
          pay: {
            value: { min: 900, max: null, period: "week" },
            quote: "$900 each",
          },
        }),
        text,
      ).rejected,
    ).toEqual(["pay: pay quote does not state a period and 900 is ambiguous"]);
  });

  it("prefers hiring-system fields over the description", () => {
    const posting = job({
      compensation: { min: 30, max: 32, period: "hour", currency: "USD" },
      workMode: "hybrid",
    });
    expect(sourceFieldFacts(posting)).toMatchObject({
      pay: {
        value: { min: 30, max: 32, period: "hour", currency: "USD" },
        origin: "source-field",
      },
      workMode: { value: "hybrid", origin: "source-field" },
    });
  });
});

describe("refreshing job facts", () => {
  function memoryCache(): ExtractionCache & { size: () => number } {
    const entries = new Map<string, unknown>();
    return {
      read: (key) => Promise.resolve(entries.get(key)),
      write: (key, value) => {
        entries.set(key, value);
        return Promise.resolve();
      },
      size: () => entries.size,
    };
  }

  const fakeModel = (() => {
    let calls = 0;
    const create: typeof createStructuredResponse = <T>(
      options: StructuredResponseOptions<T>,
    ) => {
      calls += 1;
      expect(options.input).toContain("CNC Machinist II");
      return Promise.resolve({
        output: options.schema.parse(ACCURATE),
        usage: {
          inputTokens: 900,
          outputTokens: 200,
          totalTokens: 1_100,
          model: "gpt-5.6-luna" as const,
        },
      });
    };
    return { create, calls: () => calls };
  })();

  it("extracts once, then serves the unchanged description from cache", async () => {
    const cache = memoryCache();
    const first = await refreshJobFacts([job()], [], {
      cache,
      create: fakeModel.create,
    });
    expect(first.report).toMatchObject({
      withDescription: 1,
      modelCalls: 1,
      cacheHits: 0,
      inputTokens: 900,
      rejections: 0,
    });
    expect(noDegreeRequired(first.jobs[0]!)).toBe(true);
    expect(first.jobs[0]!.facts.descriptionHash).toMatch(/^[a-f0-9]{64}$/);

    const second = await refreshJobFacts([job()], first.jobs, {
      cache,
      create: null,
    });
    expect(second.report).toMatchObject({ modelCalls: 0, cacheHits: 1 });
    expect(second.jobs[0]!.facts).toEqual(first.jobs[0]!.facts);
    expect(fakeModel.calls()).toBe(1);
  });

  it("keeps previous facts when no model is configured", async () => {
    const previous = (
      await refreshJobFacts([job()], [], {
        cache: memoryCache(),
        create: fakeModel.create,
      })
    ).jobs;
    const changed = job({ description: `${DESCRIPTION}<p>Updated.</p>` });

    const result = await refreshJobFacts([changed], previous, {
      cache: memoryCache(),
      create: null,
    });

    expect(result.report).toMatchObject({
      skipped: 1,
      skippedReason: "OPENAI_API_KEY is not set",
      modelCalls: 0,
    });
    expect(result.jobs[0]!.facts).toEqual(previous[0]!.facts);
  });

  it("stops calling the model at the per-run budget", async () => {
    const jobs = ["a", "b", "c"].map((id) =>
      job({ externalId: id, description: `${DESCRIPTION}<p>${id}</p>` }),
    );
    const result = await refreshJobFacts(jobs, [], {
      cache: memoryCache(),
      create: fakeModel.create,
      maxCalls: 2,
    });
    expect(result.report).toMatchObject({ modelCalls: 2, skipped: 1 });
    expect(result.report.skippedReason).toContain("budget of 2");
  });
});
