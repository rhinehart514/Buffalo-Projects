import { describe, expect, it, vi } from "vitest";

import { createJevProvider, JEV_MODEL, jevRequest } from "./jev";
import { fixtureInput, fixtureRecord, fixtureTime } from "../tests/fixtures";

const input = { ...fixtureInput, allowExternalProcessing: true };
const candidates = [fixtureRecord()];
function wire(overrides: Record<string, unknown> = {}) {
  return {
    model: JEV_MODEL,
    answers: {
      c0_relevance: { type: "noul", noul: 0.9 },
      c0_actionable: { type: "noul", noul: 0.8 },
      c0_interruption: { type: "noul", noul: 0.2 },
    },
    usage: { input_tokens: 123, output_tokens: 12 },
    ...overrides,
  };
}
function make(
  fetcher: typeof fetch,
  options: { maxAttempts?: number; timeoutMs?: number } = {},
) {
  return createJevProvider({
    apiKey: "synthetic-test-key-not-a-credential",
    allowedSourceIds: ["fixture-source"],
    fetcher,
    ...options,
  });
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
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(Response.json(wire()));
    const result = await make(fetcher).judge(input, candidates, fixtureTime);
    expect(result.judgments[0]?.relevance).toBe(0.9);
    expect(result.judgments[0]).not.toHaveProperty("confidence");
    expect(result.inputTokens).toBe(123);
    expect(result.judgments[0]?.stateHash).toMatch(/^[a-f0-9]{64}$/u);
    expect(result.judgments[0]?.calibration).toBe("not_locally_validated");
    const [endpoint, options] = fetcher.mock.calls[0]!;
    expect(endpoint).toBe("https://api.typesafe.ai/v1/systemone");
    expect(options?.redirect).toBe("error");
    expect(options?.headers).toEqual(
      expect.objectContaining({
        Authorization: "Bearer synthetic-test-key-not-a-credential",
      }),
    );
  });
  it("does not include owner IDs, private outcomes, or arbitrary credentials in model state", () => {
    const body = jevRequest(input, candidates);
    expect(Object.keys(body.state)).toEqual(["intent", "candidates"]);
    expect(JSON.stringify(body.state)).not.toContain("observedAt");
    expect(body.state.candidates[0]).not.toHaveProperty("id");
    expect(body.state.candidates[0]).not.toHaveProperty("evidence");
  });
  it("requires user consent and approved source rights before any request", async () => {
    const fetcher = vi.fn<typeof fetch>();
    await expect(
      make(fetcher).judge(fixtureInput, candidates, fixtureTime),
    ).rejects.toThrow("authorized");
    await expect(
      createJevProvider({
        apiKey: "test-only",
        allowedSourceIds: [],
        fetcher,
      }).judge(input, candidates, fixtureTime),
    ).rejects.toThrow("rights");
    expect(fetcher).not.toHaveBeenCalled();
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
    expect(make(vi.fn<typeof fetch>()).canProcess(record)).toBe(false);
  });
  it.each([401, 400, 422, 403])(
    "does not retry a nontransient HTTP %s",
    async (status) => {
      const fetcher = vi
        .fn<typeof fetch>()
        .mockImplementation(
          async () => new Response("private error body", { status }),
        );
      await expect(
        make(fetcher).judge(input, candidates, fixtureTime),
      ).rejects.toThrow("request failed");
      expect(fetcher).toHaveBeenCalledTimes(1);
    },
  );
  it.each([429, 529, 500, 503])(
    "backs off and retries HTTP %s within a bounded budget",
    async (status) => {
      const fetcher = vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(
          new Response("retry", { status, headers: { "Retry-After": "0" } }),
        )
        .mockResolvedValueOnce(Response.json(wire()));
      const result = await make(fetcher).judge(input, candidates, fixtureTime);
      expect(result.calls).toBe(2);
      expect(fetcher).toHaveBeenCalledTimes(2);
    },
  );
  it("does not ignore a Retry-After that exceeds its total deadline", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response("retry", {
        status: 429,
        headers: { "Retry-After": "60" },
      }),
    );
    await expect(
      make(fetcher, { timeoutMs: 500 }).judge(input, candidates, fixtureTime),
    ).rejects.toThrow("time budget");
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("aborts a slow network request", async () => {
    const fetcher = vi.fn<typeof fetch>().mockImplementation(
      async (_url, options) =>
        new Promise((_resolve, reject) => {
          options?.signal?.addEventListener(
            "abort",
            () => reject(new Error("aborted")),
            { once: true },
          );
        }),
    );
    await expect(
      make(fetcher, { timeoutMs: 100 }).judge(input, candidates, fixtureTime),
    ).rejects.toThrow("aborted");
  });
  it.each([-0.01, 1.01, "0.9", null])(
    "rejects an invalid probability %s",
    async (noul) => {
      const payload = wire({
        answers: {
          c0_relevance: { type: "noul", noul },
          c0_actionable: { type: "noul", noul: 0.8 },
          c0_interruption: { type: "noul", noul: 0.2 },
        },
      });
      await expect(
        make(
          vi.fn<typeof fetch>().mockResolvedValue(Response.json(payload)),
        ).judge(input, candidates, fixtureTime),
      ).rejects.toThrow();
    },
  );
  it.each(["jev-latest", "jev-99.0.0"])(
    "rejects unreviewed model drift: %s",
    async (model) => {
      await expect(
        make(
          vi
            .fn<typeof fetch>()
            .mockResolvedValue(Response.json(wire({ model }))),
        ).judge(input, candidates, fixtureTime),
      ).rejects.toThrow("version");
    },
  );
  it("rejects missing and unexpected answer keys", async () => {
    for (const answers of [
      { c0_relevance: { type: "noul", noul: 0.9 } },
      {
        c0_relevance: { type: "noul", noul: 0.9 },
        c0_actionable: { type: "noul", noul: 0.8 },
        wrong_question: { type: "noul", noul: 0.2 },
      },
    ]) {
      await expect(
        make(
          vi
            .fn<typeof fetch>()
            .mockResolvedValue(Response.json(wire({ answers }))),
        ).judge(input, candidates, fixtureTime),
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
  it("rejects oversized or invalid response bodies", async () => {
    await expect(
      make(
        vi
          .fn<typeof fetch>()
          .mockResolvedValue(new Response("x".repeat(100001))),
      ).judge(input, candidates, fixtureTime),
    ).rejects.toThrow("budget");
    await expect(
      make(
        vi.fn<typeof fetch>().mockResolvedValue(new Response("not-json")),
      ).judge(input, candidates, fixtureTime),
    ).rejects.toThrow();
  });
});
