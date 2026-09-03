// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// OPENAI CLIENT
// Structured, non-persistent Responses API calls for Buffalo Projects.
// Luna handles fast interpretation and source checking.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import type { ZodType } from "zod";

import { logger } from "@/utils/logger";

export const MODELS = {
  /** Fast, high-volume interpretation and source checks. */
  FAST: "gpt-5.6-luna",
} as const;

export type ModelId = (typeof MODELS)[keyof typeof MODELS];

export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  model: ModelId;
}

export interface StructuredResponseOptions<T> {
  model: ModelId;
  schema: ZodType<T>;
  schemaName: string;
  instructions: string;
  input: string;
  maxOutputTokens?: number;
  reasoningEffort?: "none" | "low" | "medium" | "high";
}

export interface StructuredResponseResult<T> {
  output: T;
  usage: TokenUsage;
}

export interface MessageOptions {
  model: ModelId;
  systemPrompt: string;
  cachedContext?: string;
  userMessage: string;
  maxTokens?: number;
}

export interface MessageResult {
  content: string;
  usage: TokenUsage;
  stopReason: string | null;
}

let client: OpenAI | null = null;

export interface OpenAiClientDependencies {
  readonly client?: Pick<OpenAI, "responses">;
}

function getClient(): OpenAI {
  if (!client) {
    const apiKey = process.env["OPENAI_API_KEY"];
    if (!apiKey) {
      throw new Error("OPENAI_API_KEY not set");
    }
    client = new OpenAI({ apiKey });
  }
  return client;
}

export function isOpenAiConfigured(): boolean {
  return Boolean(process.env["OPENAI_API_KEY"]);
}

function usageFor(
  model: ModelId,
  usage:
    | {
        input_tokens?: number;
        output_tokens?: number;
        total_tokens?: number;
      }
    | null
    | undefined,
): TokenUsage {
  return {
    model,
    inputTokens: usage?.input_tokens ?? 0,
    outputTokens: usage?.output_tokens ?? 0,
    totalTokens: usage?.total_tokens ?? 0,
  };
}

/**
 * Produce schema-constrained JSON through the Responses API. Responses are not
 * stored by OpenAI; callers still own validation against source truth.
 */
export async function createStructuredResponse<T>(
  opts: StructuredResponseOptions<T>,
  dependencies: OpenAiClientDependencies = {},
): Promise<StructuredResponseResult<T>> {
  const startMs = Date.now();
  const response = await (dependencies.client ?? getClient()).responses.parse({
    model: opts.model,
    instructions: opts.instructions,
    input: opts.input,
    store: false,
    max_output_tokens: opts.maxOutputTokens ?? 1_024,
    reasoning: { effort: opts.reasoningEffort ?? "low" },
    text: {
      format: zodTextFormat(opts.schema, opts.schemaName),
    },
  });

  if (!response.output_parsed) {
    throw new Error("OpenAI returned no structured output");
  }

  const usage = usageFor(opts.model, response.usage);
  logger.log("openai.response", {
    model: opts.model,
    inputTokens: usage.inputTokens,
    outputTokens: usage.outputTokens,
    totalTokens: usage.totalTokens,
    latencyMs: Date.now() - startMs,
  });

  return { output: response.output_parsed, usage };
}

/** Compatibility path for inherited flat-JSON prompts that still apply their
 * own source-grounding and normalization after generation. New structured
 * work should use createStructuredResponse instead. */
export async function createMessage(
  opts: MessageOptions,
  dependencies: OpenAiClientDependencies = {},
): Promise<MessageResult> {
  const startMs = Date.now();
  const instructions = opts.cachedContext
    ? `${opts.systemPrompt}\n\nContext:\n${opts.cachedContext}`
    : opts.systemPrompt;
  const response = await (dependencies.client ?? getClient()).responses.create({
    model: opts.model,
    instructions,
    input: opts.userMessage,
    store: false,
    max_output_tokens: opts.maxTokens ?? 2_048,
    reasoning: { effort: "low" },
    text: { format: { type: "json_object" } },
  });
  if (!response.output_text) {
    throw new Error("OpenAI returned no JSON output");
  }
  const usage = usageFor(opts.model, response.usage);
  logger.log("openai.response", {
    model: opts.model,
    inputTokens: usage.inputTokens,
    outputTokens: usage.outputTokens,
    totalTokens: usage.totalTokens,
    latencyMs: Date.now() - startMs,
  });
  return {
    content: response.output_text,
    usage,
    stopReason:
      response.status === "incomplete"
        ? (response.incomplete_details?.reason ?? "incomplete")
        : (response.status ?? null),
  };
}

/** Tolerate code fences on inherited prompts while they migrate to schemas. */
export function extractJson<T>(content: string): T {
  let cleaned = content.trim();
  if (cleaned.startsWith("```json")) {
    cleaned = cleaned.slice(7);
  } else if (cleaned.startsWith("```")) {
    cleaned = cleaned.slice(3);
  }
  if (cleaned.endsWith("```")) {
    cleaned = cleaned.slice(0, -3);
  }
  return JSON.parse(cleaned.trim()) as T;
}
