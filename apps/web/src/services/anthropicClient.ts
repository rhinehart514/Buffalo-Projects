// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// ANTHROPIC CLIENT
// Shared Claude client with model selection and cost tracking.
// Claude Sonnet 4.6 for quality drafting, Haiku 4.5 for cheap checks.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import Anthropic from "@anthropic-ai/sdk";

import { logger } from "@/utils/logger";

// ── Models ──────────────────────────────────────────────────────────

export const MODELS = {
  /** High-quality drafting: milestones, pitches, demo scripts. */
  SONNET: "claude-sonnet-4-6-20250514",
  /** Cheap checks: drift detection, title/tag, hallucination guard. */
  HAIKU: "claude-haiku-4-5-20251001",
} as const;

export type ModelId = (typeof MODELS)[keyof typeof MODELS];

// ── Pricing (per 1M tokens, USD) ────────────────────────────────────
// Source: https://www.anthropic.com/pricing

const PRICING: Record<
  ModelId,
  { input: number; output: number; cachedInput: number }
> = {
  [MODELS.SONNET]: { input: 3.0, output: 15.0, cachedInput: 0.3 },
  [MODELS.HAIKU]: { input: 0.8, output: 4.0, cachedInput: 0.08 },
};

export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
  cachedInputTokens: number;
  model: ModelId;
  usd: number;
}

export function calculateCost(
  model: ModelId,
  inputTokens: number,
  outputTokens: number,
  cachedInputTokens: number = 0,
): number {
  const prices = PRICING[model];
  const freshInput = inputTokens - cachedInputTokens;
  const usd =
    (freshInput * prices.input) / 1_000_000 +
    (cachedInputTokens * prices.cachedInput) / 1_000_000 +
    (outputTokens * prices.output) / 1_000_000;
  return Math.round(usd * 1_000_000) / 1_000_000; // 6 decimal places
}

// ── Client singleton ────────────────────────────────────────────────

let client: Anthropic | null = null;

function getClient(): Anthropic {
  if (!client) {
    const apiKey = process.env["ANTHROPIC_API_KEY"];
    if (!apiKey) {
      throw new Error("ANTHROPIC_API_KEY not set");
    }
    client = new Anthropic({ apiKey });
  }
  return client;
}

// ── Message creation with prompt caching ────────────────────────────

export interface MessageOptions {
  model: ModelId;
  systemPrompt: string;
  /** Context block to cache (5-min TTL). Placed after system prompt. */
  cachedContext?: string;
  userMessage: string;
  maxTokens?: number;
  temperature?: number;
}

export interface MessageResult {
  content: string;
  usage: TokenUsage;
  stopReason: string | null;
}

/**
 * Create a message with optional prompt caching.
 * System prompt and cached context use cache_control for 5-min TTL.
 */
export async function createMessage(
  opts: MessageOptions,
): Promise<MessageResult> {
  const anthropic = getClient();
  const startMs = Date.now();

  // Build system blocks with cache control
  const systemBlocks: Anthropic.TextBlockParam[] = [
    {
      type: "text",
      text: opts.systemPrompt,
      cache_control: { type: "ephemeral" },
    },
  ];

  if (opts.cachedContext) {
    systemBlocks.push({
      type: "text",
      text: opts.cachedContext,
      cache_control: { type: "ephemeral" },
    });
  }

  const response = await anthropic.messages.create({
    model: opts.model,
    max_tokens: opts.maxTokens ?? 2048,
    temperature: opts.temperature ?? 0.7,
    system: systemBlocks,
    messages: [{ role: "user", content: opts.userMessage }],
  });

  const latencyMs = Date.now() - startMs;

  // Extract text content
  const textBlocks = response.content.filter(
    (block): block is Anthropic.TextBlock => block.type === "text",
  );
  const content = textBlocks.map((b) => b.text).join("");

  // Calculate usage and cost
  const inputTokens = response.usage.input_tokens;
  const outputTokens = response.usage.output_tokens;
  const cachedInputTokens =
    (response.usage as { cache_read_input_tokens?: number })
      .cache_read_input_tokens ?? 0;

  const usd = calculateCost(
    opts.model,
    inputTokens,
    outputTokens,
    cachedInputTokens,
  );

  const usage: TokenUsage = {
    inputTokens,
    outputTokens,
    cachedInputTokens,
    model: opts.model,
    usd,
  };

  logger.log("anthropic.message", {
    model: opts.model,
    inputTokens,
    outputTokens,
    cachedInputTokens,
    usd,
    latencyMs,
  });

  return {
    content,
    usage,
    stopReason: response.stop_reason,
  };
}

// ── JSON extraction helper ──────────────────────────────────────────

/**
 * Extract JSON from LLM response. Handles markdown code blocks.
 */
export function extractJson<T>(content: string): T {
  // Strip markdown code fences if present
  let cleaned = content.trim();
  if (cleaned.startsWith("```json")) {
    cleaned = cleaned.slice(7);
  } else if (cleaned.startsWith("```")) {
    cleaned = cleaned.slice(3);
  }
  if (cleaned.endsWith("```")) {
    cleaned = cleaned.slice(0, -3);
  }
  cleaned = cleaned.trim();

  return JSON.parse(cleaned) as T;
}
