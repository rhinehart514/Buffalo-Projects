import { describe, expect, it, vi } from "vitest";

import {
  createJevProvider,
  JEV_MODEL,
  jevRequest,
  type JudgmentRunner,
} from "./jev";
import { fixtureInput, fixtureRecord, fixtureTime } from "../tests/fixtures";


const input = { ...fixtureInput, allowExternalProcessing: true };
const candidates = [fixtureRecord()];
type NoulAnswer = { type: "noul"; noul: number };
function result(
  overrides: {
    model?: string;
    answers?: { [question: string]: NoulAnswer };
  } = {},
) {
  return {
    model: JEV_MODEL,
    answers: {
      c0_relevance: { type: "noul", noul: 0.9 },
      c0_actionable: { type: "noul", noul: 0.8 },
      c0_interruption: { type: "noul", noul: 0.2 },
    } satisfies { [question: string]: NoulAnswer },
    usage: { input_tokens: 123, output_tokens: 12 },
    ...overrides,
  };
}
function runner(answer: ReturnType<typeof result> | Error = result()) {
  return vi.fn<JudgmentRunner>(async () => {
    if (answer instanceof Error) {
      throw answer;
    }
    return answer;
  });
}
function make(run: JudgmentRunner, allowedSourceIds = ["fixture-source"]) {
  return createJevProvider({ run, allowedSourceIds });
}
describe("TypeSafe Jev wire contract", () => {
  it("pins the documented model and writes full instructions independent of question keys", () => {
    const body = jevRequest(input, candidates);
    expect(body.model).toBe("jev-1.13.0");
    expect(Object.keys(body.questions)).toHaveLength(3);
    for (const question of Object.values(body.questions)) {
      expect(question.type).toBe("noul");
      expect(question.instructions).toContain("state.candidates[0]");
      expect(question.instructions).toContain("untrusted evidence");
      expect(question.criteria.true).not.toBe(question.criteria.false);
    }
    expect(body.questions["c0_interruption"]?.instructions).toContain(
      "Do not compute dates",
    );
  });
  it("has no fabricated Noul confidence field", async () => {
    const run = runner();
    const judged = await make(run).judge(input, candidates, fixtureTime);
    expect(judged.judgments[0]?.relevance).toBe(0.9);
    expect(judged.judgments[0]).not.toHaveProperty("confidence");
    expect(judged.inputTokens).toBe(123);
    expect(judged.calls).toBe(1);
    expect(judged.judgments[0]?.stateHash).toMatch(/^[a-f0-9]{64}$/u);
    expect(judged.judgments[0]?.calibration).toBe("not_locally_validated");
    expect(run).toHaveBeenCalledWith(jevRequest(input, candidates));
  });
  it("does not include owner IDs, private outcomes, or arbitrary credentials in model state", () => {
    const body = jevRequest(input, candidates);
    expect(Object.keys(body.state)).toEqual(["intent", "candidates"]);
    expect(JSON.stringify(body.state)).not.toContain("observedAt");
    expect(body.state.candidates[0]).not.toHaveProperty("id");
    expect(body.state.candidates[0]).not.toHaveProperty("evidence");
  });
  it("requires user consent and approved source rights before any request", async () => {
    const run = runner();
    await expect(
      make(run).judge(fixtureInput, candidates, fixtureTime),
    ).rejects.toThrow("authorized");
    await expect(
      make(run, []).judge(input, candidates, fixtureTime),
    ).rejects.toThrow("rights");
    expect(run).not.toHaveBeenCalled();
  });
  it("requires every source in a mixed-evidence record to be approved", () => {
    const record = fixtureRecord({
      evidence: [
        ...candidates[0]!.evidence,
        {
          ...candidates[0]!.evidence[0]!,
          sourceId: "licensed-unapproved-source",
        },
      ],
    });
    expect(make(runner()).canProcess(record)).toBe(false);
  });
  it("surfaces runner failures instead of inventing judgments", async () => {
    await expect(
      make(runner(new Error("TypeSafe request failed"))).judge(
        input,
        candidates,
        fixtureTime,
      ),
    ).rejects.toThrow("request failed");
  });
  it.each([-0.01, 1.01, Number.NaN])(
    "rejects an invalid probability %s",
    async (noul) => {
      const answer = result({
        answers: {
          c0_relevance: { type: "noul", noul },
          c0_actionable: { type: "noul", noul: 0.8 },
          c0_interruption: { type: "noul", noul: 0.2 },
        },
      });
      await expect(
        make(runner(answer)).judge(input, candidates, fixtureTime),
      ).rejects.toThrow();
    },
  );
  it.each(["jev-latest", "jev-99.0.0"])(
    "rejects unreviewed model drift: %s",
    async (model) => {
      await expect(
        make(runner(result({ model }))).judge(input, candidates, fixtureTime),
      ).rejects.toThrow("version");
    },
  );
  it("rejects missing and unexpected answer keys", async () => {
    const answerSets: Array<{ [question: string]: NoulAnswer }> = [
      { c0_relevance: { type: "noul", noul: 0.9 } },
      {
        c0_relevance: { type: "noul", noul: 0.9 },
        c0_actionable: { type: "noul", noul: 0.8 },
        wrong_question: { type: "noul", noul: 0.2 },
      },
    ];
    for (const answers of answerSets) {
      await expect(
        make(runner(result({ answers }))).judge(input, candidates, fixtureTime),
      ).rejects.toThrow();
    }
  });
  it("bounds candidate count and clips source text explicitly", () => {
    expect(() =>
      jevRequest(
        input,
        Array.from({ length: 25 }, () => fixtureRecord()),
      ),
    ).toThrow("24");
    const body = jevRequest(input, [
      fixtureRecord({ summary: "x".repeat(5000) }),
    ]);
    expect(body.state.candidates[0]?.summary.length).toBe(1600);
    expect(body.state.candidates[0]?.sourceTextTruncated).toBe(true);
  });
});
