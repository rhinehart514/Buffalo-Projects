import type { Questions, SystemOneRequest } from "@typesafe-ai/sdk";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import type { CachedJsonValue } from "@/services/groundedExtraction";

import {
  EVENTS_REPORT,
  JOBS_REPORT,
  WORKDAY_429_REPORT,
} from "./__fixtures__/reports";
import { renderTriageMarkdown } from "./markdown";
import { selectTriageCases, type TriageCase } from "./reports";
import {
  FAILURE_CAUSES,
  RUNBOOK,
  ruleCause,
  type FailureCause,
} from "./runbook";
import { triageCase, triageCases } from "./triage";

import { JobsRefreshReportSchema } from "@/jobs/refreshReport";
import { emptyJevStats, type JevRunner } from "@/services/jev";

const cases = selectTriageCases(JOBS_REPORT, EVENTS_REPORT);
const byId = (sourceId: string): TriageCase => {
  const found = cases.find((entry) => entry.sourceId === sourceId);
  if (!found) {
    throw new Error(`missing case ${sourceId}`);
  }
  return found;
};
const northCase = byId("43north-jobs-43north-org-jobs");
const workdayCase = byId("m-and-t-bank-mtb-wd5-myworkdayjobs-com-mtb");

function fakeJev(choice: string, confidence: number, severity = 2) {
  // SAFETY: This fixture supplies a complete SDK envelope to the triage validator,
  // including deliberately invalid labels in its rejection test.
  return vi.fn(async (_request: SystemOneRequest<Questions>) => ({
    model: "jev-test",
    usage: { input_tokens: 100, output_tokens: 4 },
    answers: {
      cause: {
        type: "choice",
        choice,
        confidence,
        probabilities: Object.fromEntries(
          FAILURE_CAUSES.map((label) => [
            label,
            label === choice
              ? confidence
              : (1 - confidence) / (FAILURE_CAUSES.length - 1),
          ]),
        ),
      },
      severity: {
        type: "score",
        score: severity,
        confidence: 0.7,
        legend: {},
        probabilities: { 0: 0.1, 1: 0.1, 2: 0.7, 3: 0.1 },
      },
    },
  })) as JevRunner & ReturnType<typeof vi.fn>;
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

describe("robots.txt refusals", () => {
  it("are named as robots-txt ahead of generic network causes", () => {
    expect(
      ruleCause([
        "robots.txt on ecmc462.rec.pro.ukg.net disallows /ERI1003ECMC/JobBoard/x/JobBoardView/LoadSearchResults for BuffaloProjectsJobsCollector (User-agent: *, Disallow: */JobBoardView)",
      ]),
    ).toEqual({
      cause: "robots-txt",
      evidence: [
        "robots.txt on ecmc462.rec.pro.ukg.net disallows /ERI1003ECMC/JobBoard/x/JobBoardView/LoadSearchResults for BuffaloProjectsJobsCollector (User-agent: *, Disallow: */JobBoardView)",
      ],
    });
    expect(
      ruleCause([
        "robots.txt on a.example could not be read (HTTP 503); not fetching /jobs until it answers; Collector request failed: HTTP 503",
      ]),
    ).toEqual({
      cause: "robots-txt",
      evidence: ["robots.txt on a.example could not be read (HTTP 503)"],
    });
  });
});

describe("bot challenges", () => {
  it("are named as a bot wall, not a rate limit or robots.txt", () => {
    expect(
      ruleCause([
        "ih.wd1.myworkdayjobs.com answered with a Cloudflare bot challenge (HTTP 429); not fetching /robots.txt or anything else on its throttle group this run",
      ]),
    ).toEqual({
      cause: "auth-or-bot-wall",
      evidence: [
        "ih.wd1.myworkdayjobs.com answered with a Cloudflare bot challenge (HTTP 429)",
      ],
    });
  });
});

describe("typed collector failures", () => {
  const failure = {
    kind: "listing",
    url: null,
    externalId: null,
  } as const;

  it("name the cause by code, whatever the message says", () => {
    expect(
      ruleCause(
        ["The board asked us to come back later"],
        [
          {
            ...failure,
            code: "http",
            httpStatus: 429,
            message: "The board asked us to come back later",
          },
        ],
      ),
    ).toEqual({
      cause: "rate-limited",
      evidence: ["The board asked us to come back later"],
    });
  });

  it("count only when the report gave them as its reason", () => {
    expect(
      ruleCause(
        ["source count increased beyond the publication gate"],
        [
          {
            ...failure,
            code: "timeout",
            httpStatus: null,
            message: "Collector request timed out after 45000ms",
          },
        ],
      )?.cause,
    ).toBe("validation");
  });
});

describe("rule triage (Jev unavailable)", () => {
  it("maps each build-log failure to a runbook cause with report quotes", async () => {
    const entries = await triageCases(
      [...cases, ...selectTriageCases(WORKDAY_429_REPORT, null)],
      { run: null },
    );
    expect(
      entries.map(({ case: source, analysis }) => [
        source.sourceId,
        analysis.basis,
        analysis.cause,
        analysis.evidenceQuotes,
      ]),
    ).toEqual([
      [
        "erie-county-business-hub",
        "rules",
        "missing-credentials",
        ["TYPESAFE_API_KEY is not set"],
      ],
      [
        "wgrz-tegna-boards-greenhouse-io-tegna",
        "rules",
        "timeout-or-network",
        ["timed out after 45000ms"],
      ],
      [
        "m-and-t-bank-mtb-wd5-myworkdayjobs-com-mtb",
        "rules",
        "pagination-mismatch",
        ["stopped at 40 of 810 jobs (page or job bound)"],
      ],
      [
        "43north-jobs-43north-org-jobs",
        "rules",
        "host-policy",
        [
          "outside the approved host policy: https://careers.endeavor.org/jobs/head-of-growth-partnerships",
        ],
      ],
      ...WORKDAY_429_REPORT.sourceRuns.map((run) => [
        run.sourceId,
        "rules",
        "rate-limited",
        ["request failed with HTTP 429"],
      ]),
    ]);
    for (const { case: source, analysis } of entries) {
      expect(analysis.likelyCause).toBe(RUNBOOK[analysis.cause].summary);
      expect(analysis.suggestedFix).toBe(RUNBOOK[analysis.cause].step);
      expect(analysis.severity).toBeNull();
      for (const quote of analysis.evidenceQuotes) {
        expect(source.failureText.join("\n")).toContain(quote);
      }
    }
  });

  it("says when a report records no failure text, without asking Jev", async () => {
    const run = fakeJev("other", 0.9);
    const entry = await triageCase({ ...northCase, failureText: [] }, { run });
    expect(run).not.toHaveBeenCalled();
    expect(entry.analysis).toMatchObject({
      basis: "none",
      likelyCause: "The report records no failure text for this source.",
      evidenceQuotes: [],
    });
  });
});

describe("Jev triage", () => {
  it("uses a confident cause, with severity, and quotes the report", async () => {
    const run = fakeJev("pagination-mismatch", 0.91, 2.3);
    const stats = emptyJevStats();
    const entry = await triageCase(workdayCase, { run, stats });
    expect(entry.jevFallback).toBeNull();
    expect(entry.analysis).toMatchObject({
      basis: "jev",
      cause: "pagination-mismatch",
      confidence: 0.91,
      severity: 2.3,
      evidenceQuotes: ["stopped at 40 of 810 jobs (page or job bound)"],
      suggestedFix: RUNBOOK["pagination-mismatch"].step,
    });
    expect(stats.calls).toBe(1);
    const request = run.mock.calls[0]?.[0] as SystemOneRequest<Questions>;
    expect(Object.keys(request.questions.cause ?? {})).toContain("criteria");
    expect(
      Object.keys(
        z
          .object({ criteria: z.record(z.string(), z.string()) })
          .parse(request.questions.cause).criteria,
      ),
    ).toEqual(FAILURE_CAUSES);
  });

  it("lets Jev pick between two causes the report evidences", async () => {
    // 43North's reason shows both an incomplete scan and a host-policy drop.
    const entry = await triageCase(northCase, {
      run: fakeJev("pagination-mismatch", 0.8),
    });
    expect(entry.analysis.basis).toBe("jev");
    expect(entry.analysis.evidenceQuotes).toEqual([
      "incomplete board scan: source=310, accepting=310, collected=309, policyRejected=0",
    ]);
  });

  it("falls back to the rules when Jev is unsure", async () => {
    const entry = await triageCase(workdayCase, {
      run: fakeJev("site-changed", 0.41),
    });
    expect(entry.analysis.basis).toBe("rules");
    expect(entry.analysis.cause).toBe("pagination-mismatch");
    expect(entry.analysis.severity).toBe(2);
    expect(entry.jevFallback).toBe("Jev unsure (site-changed at 0.41)");
  });

  it("keeps the rules when the report has no evidence for Jev's cause", async () => {
    const entry = await triageCase(northCase, {
      run: fakeJev("rate-limited", 0.95),
    });
    expect(entry.analysis.cause).toBe("host-policy");
    expect(entry.jevFallback).toBe(
      "Jev chose rate-limited at 0.95, but the report has no rate-limited evidence",
    );
  });

  it("classifies text no rule knows, quoting the report line itself", async () => {
    const novel = {
      ...workdayCase,
      failureText: ["Board now renders listings client-side from /api/v2"],
    };
    const entry = await triageCase(novel, {
      run: fakeJev("site-changed", 0.77),
    });
    expect(entry.analysis).toMatchObject({
      basis: "jev",
      cause: "site-changed",
      evidenceQuotes: novel.failureText,
    });
  });

  it("rejects a cause outside the runbook enum", async () => {
    const entry = await triageCase(workdayCase, {
      run: fakeJev("cosmic-rays" as FailureCause, 0.99),
    });
    expect(entry.analysis.basis).toBe("rules");
    expect(entry.jevFallback).toBe("Jev returned a cause outside the runbook");
  });

  it("falls back when the Jev call fails", async () => {
    const run: JevRunner = vi.fn(async () => {
      throw new Error("429 rate limited");
    });
    const entry = await triageCase(workdayCase, { run });
    expect(entry.analysis.basis).toBe("rules");
    expect(entry.jevFallback).toBe("Jev call failed: 429 rate limited");
  });

  it("reuses a cached decision without a key", async () => {
    const store = new Map<string, CachedJsonValue>();
    const cache = {
      read: async (key: string) => store.get(key),
      write: async (key: string, value: CachedJsonValue) => {
        store.set(key, value);
      },
    };
    await triageCase(workdayCase, {
      run: fakeJev("pagination-mismatch", 0.9),
      cache,
    });
    const stats = emptyJevStats();
    const cached = await triageCase(workdayCase, { run: null, cache, stats });
    expect(cached.analysis.basis).toBe("jev");
    expect(stats.cacheHits).toBe(1);
  });
});

describe("renderTriageMarkdown", () => {
  it("lists completeness drops without counting them as failed reads", () => {
    const markdown = renderTriageMarkdown({
      generatedAt: JOBS_REPORT.generatedAt,
      entries: [],
      validationErrors: [],
      completenessDrift: [
        {
          sourceId: "ats",
          organization: "Example Health",
          field: "workMode",
          previousShare: 0.9,
          currentShare: 0.1,
          previousPostings: 40,
          currentPostings: 42,
        },
      ],
      jevConfigured: false,
    });
    expect(markdown).toContain(
      "Every source published a complete read. Some state fields less often than before; see below.",
    );
    expect(markdown).toContain("## Completeness drops");
    expect(markdown).toContain(
      "- Example Health (ats): work mode stated on 10% of 42 postings, down from 90% of 40",
    );
  });

  it("reads refresh reports written before completeness drift existed", () => {
    expect(JobsRefreshReportSchema.parse(JOBS_REPORT).completenessDrift).toBe(
      undefined,
    );
  });

  it("writes an issue body with a table and one section per source", async () => {
    const markdown = renderTriageMarkdown({
      generatedAt: JOBS_REPORT.generatedAt,
      entries: await triageCases(cases, { run: null }),
      validationErrors: ["aggregate posting count fell by more than 30%"],
      jevConfigured: false,
    });
    expect(markdown).toContain("# Data refresh triage (2026-09-23)");
    expect(markdown).toContain("4 sources need attention. No Jev key was set");
    expect(markdown).toContain(
      "| jobs | 43North (43north-jobs-43north-org-jobs) | retained | 309 | 297 | 297 | 2026-09-14 |",
    );
    expect(markdown).toContain("## Snapshot validation errors");
    expect(markdown).toContain("## M&T Bank: partial");
    expect(markdown).toContain("**Likely cause** (`host-policy`).");
    expect(markdown.match(/^## /gm)).toHaveLength(5);
  });

  it("shows Jev's confidence, severity, and why rules answered", async () => {
    const markdown = renderTriageMarkdown({
      generatedAt: JOBS_REPORT.generatedAt,
      entries: [
        await triageCase(workdayCase, {
          run: fakeJev("pagination-mismatch", 0.9, 2.25),
        }),
        await triageCase(northCase, { run: fakeJev("other", 0.3) }),
      ],
      validationErrors: [],
      jevConfigured: true,
    });
    expect(markdown).toContain(
      "**Likely cause** (`pagination-mismatch`, confidence 0.90).",
    );
    expect(markdown).toContain("**Severity.** 2.3 of 3.");
    expect(markdown).toContain("_Rules answered: Jev unsure (other at 0.30)._");
  });

  it("reports a clean run", () => {
    expect(
      renderTriageMarkdown({
        generatedAt: JOBS_REPORT.generatedAt,
        entries: [],
        validationErrors: [],
        jevConfigured: true,
      }),
    ).toContain("Every source published a complete read.");
  });
});
