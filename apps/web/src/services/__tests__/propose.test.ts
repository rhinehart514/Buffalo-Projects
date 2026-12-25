import type { Question, Questions } from "@typesafe-ai/sdk";
import { describe, expect, it } from "vitest";

import type { CachedJsonValue, ExtractionCache } from "../groundedExtraction";
import { emptyJevStats, type JevRunner } from "../jev";
import {
  contextOf,
  dateCandidates,
  moneyCandidates,
  numberCandidates,
  pick,
  proposalRequest,
  scoreCandidates,
  sectionOf,
  selectEach,
  selectOne,
  termCandidates,
  yearsCandidates,
  type Candidate,
  type ScoredCandidate,
} from "../propose";

function memoryCache(): ExtractionCache & { size: () => number } {
  const store = new Map<string, CachedJsonValue>();
  return {
    read: (key) => Promise.resolve(store.get(key)),
    write: (key, value) => {
      store.set(key, value);
      return Promise.resolve();
    },
    size: () => store.size,
  };
}

/**
 * A Jev stand-in. `yes` maps a candidate's text to its yes probability;
 * choices always answer `label` at 0.9.
 */
function fakeJev(
  yes: Record<string, number>,
  options: { prefer?: Record<string, number>; label?: string } = {},
) {
  const requests: { state: unknown; questions: Questions }[] = [];
  // SAFETY: This fixture constructs one typed answer per requested question;
  // production answer validators still check the selected labels.
  const run = ((request: { state: unknown; questions: Questions }) => {
    requests.push(request);
    const answers = Object.fromEntries(
      Object.entries(request.questions).map(
        ([name, question]: [string, Question]) => {
          const text = String(question.instructions);
          const quoted = /\("([^"]*)"\)/.exec(text)?.[1] ?? "";
          if (question.type === "choice") {
            const labels = Object.keys(question.criteria);
            const label = options.label ?? labels[0]!;
            return [
              name,
              {
                type: "choice",
                choice: label,
                confidence: 0.9,
                probabilities: Object.fromEntries(
                  labels.map((each) => [
                    each,
                    each === label ? 0.9 : 0.1 / (labels.length - 1),
                  ]),
                ),
              },
            ];
          }
          const table = name.endsWith("_prefer") ? (options.prefer ?? {}) : yes;
          return [name, { type: "noul", noul: table[quoted] ?? 0.01 }];
        },
      ),
    );
    return Promise.resolve({
      model: "jev-test",
      answers,
      usage: { input_tokens: 100, output_tokens: 10 },
    });
  }) as JevRunner;
  return { run, requests };
}

describe("candidate generators", () => {
  it("finds money amounts and ranges in Markdown", () => {
    const text =
      "Annual sales of $5.9 billion.\n\nPay: $136,000-170,000 a year.\n\n**Salary:** $55/hour - $65/hour\n\n$16.00 - $16.00\n\nUp to $85K";
    expect(
      moneyCandidates(text).map(({ text: span, low, high }) => [
        span,
        low,
        high,
      ]),
    ).toEqual([
      ["$5.9 billion", 5_900_000_000, null],
      ["$136,000-170,000", 136_000, 170_000],
      ["$55/hour - $65", 55, 65],
      ["$16.00 - $16.00", 16, 16],
      ["$85K", 85_000, null],
    ]);
  });

  it("shares a K written once after a range, and only when it fits", () => {
    expect(
      moneyCandidates("GRADE: 3 ($39-48K annually). A $500 - 1K bonus.").map(
        ({ low, high }) => [low, high],
      ),
    ).toEqual([
      [39_000, 48_000],
      [500, 1_000],
    ]);
    expect(
      moneyCandidates("$45 and 401K match, $18 - 401K").map(({ low }) => low),
    ).toEqual([45, 18]);
  });

  it("finds years of experience in digits and words, and skips N-year degrees", () => {
    const text =
      "Four (4) years of experience. 2 to 3 years in logistics. 5+ years leading teams. A 4-year degree. Must be 18 years of age.";
    expect(
      yearsCandidates(text).map(({ text: span, low, high }) => [
        span,
        low,
        high,
      ]),
    ).toEqual([
      ["Four (4) years", 4, null],
      ["2 to 3 years", 2, 3],
      ["5+ years", 5, null],
      ["18 years", 18, null],
    ]);
  });

  it("proposes every mention of a vocabulary term, longest term first", () => {
    const vocabulary = [
      { tag: "github", pattern: /github/i },
      { tag: "github actions", pattern: /github actions/i },
      { tag: "excel", pattern: /(?<![\w])Excel(?![\w])/ },
    ];
    const text =
      "Use GitHub Actions and GitHub. Excel at teamwork; know Excel.";
    expect(
      termCandidates(text, vocabulary).map((candidate) => [
        candidate.tag,
        candidate.text,
      ]),
    ).toEqual([
      ["github actions", "GitHub Actions"],
      ["github", "GitHub"],
      ["excel", "Excel"],
      ["excel", "Excel"],
    ]);
  });

  it("proposes calendar dates only", () => {
    const text =
      "Posting Closing Date: October 2, 2026. Expires 09/30/2026. Answer within 10 days, 24/7, starting today.";
    expect(
      dateCandidates(text, new Date("2026-09-25T12:00:00Z")).map(
        (candidate) => [candidate.text, candidate.date],
      ),
    ).toEqual([
      ["October 2, 2026", "2026-10-02"],
      ["09/30/2026", "2026-09-30"],
    ]);
  });

  it("numbers spans in order and drops overlaps", () => {
    const text = "abc def ghi";
    const numbered = numberCandidates(text, [
      { start: 8, end: 11 },
      { start: 0, end: 3 },
      { start: 1, end: 5 },
    ]);
    expect(numbered.map(({ id, text: span }) => [id, span])).toEqual([
      ["c1", "abc"],
      ["c2", "ghi"],
    ]);
  });
});

describe("context and sections", () => {
  it("cuts long lines to a window that is an exact slice of the source", () => {
    const text = `${"word ".repeat(100)}$50,000 per year ${"more ".repeat(100)}`;
    const [candidate] = moneyCandidates(text);
    expect(candidate!.context.length).toBeLessThanOrEqual(240);
    expect(candidate!.context).toContain("$50,000");
    expect(text).toContain(candidate!.context);
    expect(contextOf(text, candidate!)).toBe(candidate!.context);
  });

  it("adds the label lines above a bare value", () => {
    const text =
      "**Posting Closing Date:**\n\nSeptember 29, 2026\n\nMore text.";
    const [candidate] = dateCandidates(text, new Date("2026-09-25"));
    expect(candidate!.context).toBe(
      "**Posting Closing Date:**\n\nSeptember 29, 2026",
    );
  });

  it("finds the nearest heading above a span", () => {
    const text =
      "## Duties\n\n*   Use Excel daily\n\n**Preferred Qualifications:**\n\n*   Excel certification";
    expect(sectionOf(text, text.indexOf("Use Excel"))).toBe("## Duties");
    expect(sectionOf(text, text.lastIndexOf("Excel"))).toBe(
      "**Preferred Qualifications:**",
    );
    expect(sectionOf("no headings here", 3)).toBeNull();
  });
});

describe("asking Jev", () => {
  const text =
    "## Company\n\nAnnual sales of $5.9 billion.\n\n## Pay\n\nHiring range: $21.50 - $22.50 hourly";
  const candidates = moneyCandidates(text);
  const spec = {
    state: { title: "Patient Care Specialist" },
    candidates,
    is: "is the pay for this job",
    prefer: "applies to this job's location",
    choice: {
      ask: "which period?",
      labels: ["hour", "year"] as const,
      describe: { hour: "Per hour", year: "Per year" },
    },
  };

  it("asks one yes/no, one preference, and one choice per candidate", () => {
    const request = proposalRequest(spec);
    expect(Object.keys(request.questions)).toEqual([
      "c1",
      "c1_prefer",
      "c1_choice",
      "c2",
      "c2_prefer",
      "c2_choice",
    ]);
    expect(request.questions.c2!.instructions).toBe(
      'Candidate c2 ("$21.50 - $22.50") is the pay for this job',
    );
    expect(request.state).toEqual({
      title: "Patient Care Specialist",
      candidates: {
        c1: {
          section: "## Company",
          text: "## Company\n\nAnnual sales of $5.9 billion.",
        },
        c2: {
          section: "## Pay",
          text: "## Pay\n\nHiring range: $21.50 - $22.50 hourly",
        },
      },
    });
  });

  it("parses answers, caches them, and makes no call without candidates", async () => {
    const jev = fakeJev({ "$21.50 - $22.50": 0.9, "$5.9 billion": 0.03 });
    const cache = memoryCache();
    const stats = emptyJevStats();
    const scored = await scoreCandidates(spec, { run: jev.run, cache, stats });
    expect(
      scored!.map((entry) => [entry.probability, entry.choice?.label]),
    ).toEqual([
      [0.03, "hour"],
      [0.9, "hour"],
    ]);
    expect(stats).toMatchObject({ calls: 1, inputTokens: 100 });

    const again = await scoreCandidates(spec, { run: null, cache, stats });
    expect(again).toEqual(scored);
    expect(stats.cacheHits).toBe(1);

    expect(
      await scoreCandidates({ ...spec, candidates: [] }, { run: null }),
    ).toEqual([]);
    expect(await scoreCandidates(spec, { run: null })).toBeNull();
    expect(jev.requests).toHaveLength(1);
  });

  it("picks the span Jev prefers and parses its value in code", async () => {
    const jev = fakeJev({ "$21.50 - $22.50": 0.9, "$5.9 billion": 0.03 });
    const picked = await pick(
      spec,
      { floor: 0.3, margin: 0.1 },
      (scored) => ({ low: scored.candidate.low, high: scored.candidate.high }),
      { run: jev.run },
    );
    expect(picked).toMatchObject({
      value: { low: 21.5, high: 22.5 },
      quote: "$21.50 - $22.50",
      context: "## Pay\n\nHiring range: $21.50 - $22.50 hourly",
      confidence: 0.9,
      alternatives: [{ text: "$5.9 billion", probability: 0.03 }],
    });
  });
});

describe("selection rules", () => {
  function scored(
    text: string,
    probability: number,
    preferred: number | null = null,
  ): ScoredCandidate<Candidate> {
    return {
      candidate: {
        id: text,
        text,
        start: 0,
        end: text.length,
        context: text,
        section: null,
      },
      probability,
      preferred,
      choice: null,
    };
  }
  const value = (entry: ScoredCandidate<Candidate>) =>
    entry.candidate.text.startsWith("bad")
      ? null
      : entry.candidate.text.slice(0, 1);

  it("needs the floor and a margin over every different value", () => {
    const rule = { floor: 0.3, margin: 0.1 };
    expect(
      selectOne([scored("a1", 0.8), scored("b1", 0.1)], rule, value)?.value,
    ).toBe("a");
    expect(
      selectOne([scored("a1", 0.25), scored("b1", 0.01)], rule, value),
    ).toBeNull();
    expect(
      selectOne([scored("a1", 0.45), scored("b1", 0.4)], rule, value),
    ).toBeNull();
    // The same value stated twice does not compete with itself.
    expect(
      selectOne([scored("a1", 0.45), scored("a2", 0.44)], rule, value)?.value,
    ).toBe("a");
    // Spans code cannot parse never win.
    expect(
      selectOne([scored("bad", 0.99), scored("a1", 0.6)], rule, value)?.value,
    ).toBe("a");
  });

  it("lets a preference settle two valid spans", () => {
    const rule = { floor: 0.3, margin: 0.1 };
    const albany = scored("a-albany", 0.42, 0.1);
    const plains = scored("w-plains", 0.4, 0.9);
    expect(selectOne([albany, plains], rule, value)?.value).toBe("w");
    // A preferred span below the floor does not narrow the pool.
    expect(
      selectOne([scored("a1", 0.8, 0.1), scored("w1", 0.1, 0.9)], rule, value)
        ?.value,
    ).toBe("a");
  });

  it("keeps every span at the floor, one per value", () => {
    const kept = selectEach(
      [
        scored("a1", 0.9),
        scored("a2", 0.8),
        scored("b1", 0.5),
        scored("c1", 0.2),
      ],
      { floor: 0.5 },
      value,
    );
    expect(kept.map((entry) => [entry.value, entry.quote])).toEqual([
      ["a", "a1"],
      ["b", "b1"],
    ]);
  });
});
