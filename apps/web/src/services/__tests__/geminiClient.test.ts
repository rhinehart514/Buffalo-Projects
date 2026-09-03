import { afterEach, describe, expect, it, vi } from "vitest";

import { logger } from "@/utils/logger";

import {
  GeminiError,
  geminiGenerateJSON,
  isGeminiConfigured,
} from "../geminiClient";

const originalGeminiKey = process.env["GEMINI_API_KEY"];
const originalGeminiModel = process.env["GEMINI_MODEL"];

afterEach(() => {
  vi.restoreAllMocks();
  if (originalGeminiKey === undefined) {
    delete process.env["GEMINI_API_KEY"];
  } else {
    process.env["GEMINI_API_KEY"] = originalGeminiKey;
  }
  if (originalGeminiModel === undefined) {
    delete process.env["GEMINI_MODEL"];
  } else {
    process.env["GEMINI_MODEL"] = originalGeminiModel;
  }
});

interface GeminiResponseFixture {
  readonly candidates?: readonly {
    readonly content: { readonly parts: readonly { readonly text: string }[] };
  }[];
  readonly promptFeedback?: { readonly blockReason: string };
  readonly error?: string;
}

function response(body: GeminiResponseFixture, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("Gemini client", () => {
  it("reports whether the server key is configured", () => {
    delete process.env["GEMINI_API_KEY"];
    expect(isGeminiConfigured()).toBe(false);

    process.env["GEMINI_API_KEY"] = "test-gemini-key";
    expect(isGeminiConfigured()).toBe(true);
  });

  it("sends multimodal structured generation with explicit controls", async () => {
    process.env["GEMINI_API_KEY"] = "test-gemini-key";
    process.env["GEMINI_MODEL"] = "configured-model";
    const fetchMock = vi.fn().mockResolvedValue(
      response({
        candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }],
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      geminiGenerateJSON<{ ok: boolean }>({
        prompt: "Read this file",
        systemInstruction: "Return only JSON",
        file: { mimeType: "application/pdf", data: "base64-pdf" },
        maxOutputTokens: 300,
        temperature: 0,
        thinkingBudget: 0,
      }),
    ).resolves.toEqual({ ok: true });

    const [url] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("configured-model:generateContent");
  });

  it("uses the default model and always requests JSON for the JSON API", async () => {
    process.env["GEMINI_API_KEY"] = "test-gemini-key";
    delete process.env["GEMINI_MODEL"];
    const fetchMock = vi.fn().mockResolvedValue(
      response({
        candidates: [{ content: { parts: [{ text: '{"value":42}' }] } }],
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      geminiGenerateJSON<{ value: number }>({
        prompt: "Return a number",
      }),
    ).resolves.toEqual({ value: 42 });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual(
      expect.objectContaining({
        generationConfig: {
          responseMimeType: "application/json",
          maxOutputTokens: 1024,
          temperature: 0.2,
        },
      }),
    );
  });

  it.each([
    ["a JSON fence", '```json\n{"value":1}\n```'],
    ["a generic fence", '```\n{"value":2}\n```'],
    ["surrounding prose", 'Here is the result: {"value":3}'],
  ])("extracts JSON from %s", async (_label, text) => {
    process.env["GEMINI_API_KEY"] = "test-gemini-key";
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          response({ candidates: [{ content: { parts: [{ text }] } }] }),
        ),
    );

    await expect(
      geminiGenerateJSON<{ value: number }>({ prompt: "JSON" }),
    ).resolves.toEqual(expect.objectContaining({ value: expect.any(Number) }));
  });

  it("fails at the credential boundary and maps upstream failures", async () => {
    delete process.env["GEMINI_API_KEY"];
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(geminiGenerateJSON({ prompt: "JSON" })).rejects.toThrow(
      "GEMINI_API_KEY not set",
    );
    expect(fetchMock).not.toHaveBeenCalled();

    process.env["GEMINI_API_KEY"] = "test-gemini-key";
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(response({ error: "rate limited" }, 429)),
    );
    await expect(geminiGenerateJSON({ prompt: "JSON" })).rejects.toMatchObject(
      new GeminiError("Gemini request failed (429)", 429),
    );
  });

  it("surfaces blocked prompts and malformed model output", async () => {
    process.env["GEMINI_API_KEY"] = "test-gemini-key";
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        response({ promptFeedback: { blockReason: "SAFETY" } }),
      )
      .mockResolvedValueOnce(
        response({
          candidates: [{ content: { parts: [{ text: "not JSON" }] } }],
        }),
      )
      .mockResolvedValueOnce(response({ candidates: [] }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(geminiGenerateJSON({ prompt: "unsafe" })).rejects.toThrow(
      "Gemini blocked input: SAFETY",
    );
    await expect(geminiGenerateJSON({ prompt: "bad" })).rejects.toThrow(
      "Gemini returned non-JSON output",
    );
    await expect(geminiGenerateJSON({ prompt: "empty" })).rejects.toThrow(
      "Gemini returned non-JSON output",
    );
  });
});
