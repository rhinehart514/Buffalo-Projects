import { describe, expect, it, vi } from "vitest";

import { EVENTS_REPORT, JOBS_REPORT } from "./__fixtures__/reports";
import { renderTriageMarkdown } from "./markdown";
import { selectTriageCases } from "./reports";
import {
  triageCase,
  triageCases,
  verifyTriageAnswer,
  type TriageAnswer,
} from "./triage";

import type {
  createStructuredResponse,
  StructuredResponseOptions,
} from "@/services/openaiClient";

const cases = selectTriageCases(JOBS_REPORT, EVENTS_REPORT);
const byId = (sourceId: string) => {
  const found = cases.find((entry) => entry.sourceId === sourceId);
  if (!found) {
    throw new Error(`missing case ${sourceId}`);
  }
  return found;
};

function fakeModel(answer: TriageAnswer) {
  return vi.fn(async <T>(options: StructuredResponseOptions<T>) => ({
    output: options.schema.parse(answer),
    usage: {
      inputTokens: 1,
      outputTokens: 1,
      totalTokens: 2,
      model: "gpt-5.6-luna" as const,
    },
  })) satisfies typeof createStructuredResponse;
}

describe("selectTriageCases", () => {
  it("selects unhealthy sources in a fixed order and skips healthy and not-run", () => {
    expect(
      cases.map(
        (entry) => `${entry.pipeline}/${entry.status}/${entry.sourceId}`,
      ),
    ).toEqual([
      "events/skipped/erie-county-business-hub",
      "jobs/failed/wgrz-tegna-boards-greenhouse-io-tegna",
      "jobs/partial/m-and-t-bank-mtb-wd5-myworkdayjobs-com-mtb",
      "jobs/retained/43north-jobs-43north-org-jobs",
    ]);
    expect(selectTriageCases(JOBS_REPORT, EVENTS_REPORT)).toEqual(cases);
  });
});

describe("rule-based triage (no model key)", () => {
  it("names the build-log causes with quotes taken from the report", async () => {
    const entries = await triageCases(cases, { useModel: false });
    const summary = entries.map(({ case: source, analysis }) => ({
      source: source.sourceId,
      basis: analysis.basis,
      quote: analysis.evidenceQuotes[0],
    }));
    expect(summary).toEqual([
      {
        source: "erie-county-business-hub",
        basis: "rules",
        quote: "OPENAI_API_KEY is not set",
      },
      {
        source: "wgrz-tegna-boards-greenhouse-io-tegna",
        basis: "rules",
        quote: "timed out after 45000ms",
      },
      {
        source: "m-and-t-bank-mtb-wd5-myworkdayjobs-com-mtb",
        basis: "rules",
        quote: "stopped at 40 of 810 jobs (page or job bound)",
      },
      {
        source: "43north-jobs-43north-org-jobs",
        basis: "rules",
        quote:
          "outside the approved host policy: https://careers.endeavor.org/jobs/head-of-growth-partnerships",
      },
    ]);
    for (const entry of entries) {
      expect(
        verifyTriageAnswer(entry.analysis, entry.case.failureText),
      ).toBeNull();
    }
  });

  it("says when a report records no failure text", async () => {
    const entry = await triageCase(
      { ...byId("43north-jobs-43north-org-jobs"), failureText: [] },
      {
        useModel: true,
        create: fakeModel({
          likelyCause: "x",
          evidenceQuotes: ["x"],
          suggestedFix: "x",
        }),
      },
    );
    expect(entry.analysis).toMatchObject({
      basis: "none",
      likelyCause: "The report records no failure text for this source.",
      evidenceQuotes: [],
    });
  });
});

describe("model triage", () => {
  const workday = byId("m-and-t-bank-mtb-wd5-myworkdayjobs-com-mtb");

  it("keeps a model answer whose quotes are all in the failure text", async () => {
    const create = fakeModel({
      likelyCause:
        "Pagination stopped long before the reported total, likely because a later page reported a different total.",
      evidenceQuotes: ["Workday listing stopped at 40 of 810 jobs"],
      suggestedFix: "Keep the first page's total and page until exhausted.",
    });
    const entry = await triageCase(workday, { useModel: true, create });
    expect(create).toHaveBeenCalledTimes(1);
    expect(entry.analysis.basis).toBe("model");
    expect(entry.rejectedModelAnswer).toBeNull();
  });

  it("rejects an answer with one invented quote and falls back to rules", async () => {
    const entry = await triageCase(workday, {
      useModel: true,
      create: fakeModel({
        likelyCause: "Page 2 returned total: 0.",
        evidenceQuotes: [
          "Workday listing stopped at 40 of 810 jobs",
          "page 2 returned total: 0",
        ],
        suggestedFix: "Keep the first total.",
      }),
    });
    expect(entry.analysis.basis).toBe("rules");
    expect(entry.rejectedModelAnswer).toBe(
      'model quoted text that is not in the report: "page 2 returned total: 0"',
    );
  });

  it("rejects quotes from the FACTS section, which is not failure text", async () => {
    const entry = await triageCase(workday, {
      useModel: true,
      create: fakeModel({
        likelyCause: "Partial read.",
        evidenceQuotes: ["status: partial"],
        suggestedFix: "Rerun.",
      }),
    });
    expect(entry.analysis.basis).toBe("rules");
    expect(entry.rejectedModelAnswer).toContain('"status: partial"');
  });

  it("rejects an answer that quotes nothing", () => {
    expect(
      verifyTriageAnswer(
        { likelyCause: "x", evidenceQuotes: [], suggestedFix: "y" },
        workday.failureText,
      ),
    ).toBe("model answer quoted no evidence");
  });

  it("accepts quotes that differ only in dashes, quotes, and spacing", () => {
    expect(
      verifyTriageAnswer(
        {
          likelyCause: "x",
          evidenceQuotes: [
            "collected=309, policyRejected=0 - Collector refused URL",
          ],
          suggestedFix: "y",
        },
        byId("43north-jobs-43north-org-jobs").failureText,
      ),
    ).toBeNull();
  });

  it("falls back when the model call fails", async () => {
    const create = vi.fn(async <T>(_options: StructuredResponseOptions<T>) => {
      throw new Error("429 rate limited");
    }) satisfies typeof createStructuredResponse;
    const entry = await triageCase(workday, { useModel: true, create });
    expect(entry.analysis.basis).toBe("rules");
    expect(entry.rejectedModelAnswer).toBe(
      "model call failed: 429 rate limited",
    );
  });
});

describe("renderTriageMarkdown", () => {
  it("writes an issue body with a table and one section per source", async () => {
    const markdown = renderTriageMarkdown({
      generatedAt: JOBS_REPORT.generatedAt,
      entries: await triageCases(cases, { useModel: false }),
      validationErrors: ["aggregate posting count fell by more than 30%"],
      modelConfigured: false,
    });
    expect(markdown).toContain("# Data refresh triage (2026-09-23)");
    expect(markdown).toContain(
      "4 sources need attention. No model key was set",
    );
    expect(markdown).toContain(
      "| jobs | 43North (43north-jobs-43north-org-jobs) | retained | 309 | 297 | 297 | 2026-09-14 |",
    );
    expect(markdown).toContain("## Snapshot validation errors");
    expect(markdown).toContain("## M&T Bank: partial");
    expect(markdown.match(/^## /gm)).toHaveLength(5);
  });

  it("reports a clean run", () => {
    expect(
      renderTriageMarkdown({
        generatedAt: JOBS_REPORT.generatedAt,
        entries: [],
        validationErrors: [],
        modelConfigured: true,
      }),
    ).toContain("Every source published a complete read.");
  });
});
