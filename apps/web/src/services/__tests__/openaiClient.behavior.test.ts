import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type OpenAI from "openai";
import { z } from "zod";

import {
  MODELS,
  createMessage,
  createStructuredResponse,
  extractJson,
  isOpenAiConfigured,
  type MessageOptions,
  type StructuredResponseOptions,
} from "../openaiClient";

const originalKey = process.env["OPENAI_API_KEY"];
const responses = { parse: vi.fn(), create: vi.fn() };
// SAFETY: The fake implements the only OpenAI client surface this service owns.
const dependencies = { client: { responses } as Pick<OpenAI, "responses"> };
const structuredOptions = {
  model: MODELS.FAST,
  schema: z.object({ answer: z.string() }),
  schemaName: "answer_result",
  instructions: "Return one answer.",
  input: "What is Buffalo?",
};
const messageOptions: MessageOptions = {
  model: MODELS.FAST,
  systemPrompt: "Be concise.",
  userMessage: "Hello",
};
const structured = (
  overrides: Partial<StructuredResponseOptions<{ answer: string }>> = {},
) =>
  createStructuredResponse(
    { ...structuredOptions, ...overrides },
    dependencies,
  );
const message = (overrides: Partial<MessageOptions> = {}) =>
  createMessage({ ...messageOptions, ...overrides }, dependencies);

beforeEach(() => {
  responses.parse.mockReset();
  responses.create.mockReset();
});
afterEach(() => {
  if (originalKey === undefined) {
    delete process.env["OPENAI_API_KEY"];
  } else {
    process.env["OPENAI_API_KEY"] = originalKey;
  }
});

describe("OpenAI client", () => {
  it("checks configuration and requires a server key", async () => {
    delete process.env["OPENAI_API_KEY"];
    expect(isOpenAiConfigured()).toBe(false);
    await expect(createMessage(messageOptions)).rejects.toThrow(
      "OPENAI_API_KEY not set",
    );
    process.env["OPENAI_API_KEY"] = "test-key";
    expect(isOpenAiConfigured()).toBe(true);
  });

  it("returns structured output with default and explicit controls", async () => {
    responses.parse
      .mockResolvedValueOnce({
        output_parsed: { answer: "A place to build." },
        usage: { input_tokens: 12, output_tokens: 8, total_tokens: 20 },
      })
      .mockResolvedValueOnce({
        output_parsed: { answer: "Done" },
        usage: null,
      });
    await expect(structured()).resolves.toMatchObject({
      output: { answer: "A place to build." },
      usage: { inputTokens: 12, outputTokens: 8, totalTokens: 20 },
    });
    await expect(
      structured({ maxOutputTokens: 256, reasoningEffort: "high" }),
    ).resolves.toMatchObject({
      output: { answer: "Done" },
      usage: { inputTokens: 0, outputTokens: 0, totalTokens: 0 },
    });
    expect(responses.parse.mock.calls).toEqual([
      [
        expect.objectContaining({
          max_output_tokens: 1024,
          reasoning: { effort: "low" },
        }),
      ],
      [
        expect.objectContaining({
          max_output_tokens: 256,
          reasoning: { effort: "high" },
        }),
      ],
    ]);
  });

  it("rejects a structured response without parsed output", async () => {
    responses.parse.mockResolvedValue({ output_parsed: null });
    await expect(structured()).rejects.toThrow(
      "OpenAI returned no structured output",
    );
  });

  it("normalizes complete, incomplete, and empty message responses", async () => {
    responses.create
      .mockResolvedValueOnce({
        output_text: '{"answer":"Done"}',
        status: "incomplete",
        incomplete_details: { reason: "max_output_tokens" },
        usage: { input_tokens: 4, output_tokens: 6, total_tokens: 10 },
      })
      .mockResolvedValueOnce({ output_text: "{}", status: "completed" })
      .mockResolvedValueOnce({ output_text: "", status: "completed" });
    await expect(
      message({ cachedContext: "Checked facts.", maxTokens: 128 }),
    ).resolves.toMatchObject({
      stopReason: "max_output_tokens",
      usage: { inputTokens: 4, outputTokens: 6, totalTokens: 10 },
    });
    await expect(message()).resolves.toMatchObject({
      content: "{}",
      stopReason: "completed",
      usage: { inputTokens: 0, outputTokens: 0, totalTokens: 0 },
    });
    await expect(message()).rejects.toThrow("OpenAI returned no JSON output");
    expect(responses.create.mock.calls[0]?.[0]).toMatchObject({
      instructions: "Be concise.\n\nContext:\nChecked facts.",
      max_output_tokens: 128,
    });
  });
});

it.each(['{"ok":true}', '```json\n{"ok":true}\n```', '```\n{"ok":true}\n```'])(
  "extracts JSON from %s",
  (input) => {
    expect(extractJson<{ ok: boolean }>(input)).toEqual({ ok: true });
  },
);

it("rejects malformed JSON", () => {
  expect(() => extractJson("not-json")).toThrow(SyntaxError);
});
