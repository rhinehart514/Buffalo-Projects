// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// GEMINI CLIENT
// Thin REST wrapper over the Gemini generateContent API. No SDK dependency —
// just fetch, so it works in any server runtime. Supports structured JSON
// output and inline file input (PDF / images) for document extraction.
// Server-only: reads GEMINI_API_KEY from the environment.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { z } from "zod";

import { readRemoteJson, readRemoteResponseText } from "@/lib/http/responseBody";
import { logger } from "@/utils/logger";

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";
// GA flash model — multimodal (PDF/image), JSON output, strong quality-for-cost.
const DEFAULT_MODEL = "gemini-2.5-flash";
const TIMEOUT_MS = 30_000;

/** Error carrying the upstream HTTP status so callers can map 429 → retry. */
export class GeminiError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "GeminiError";
    this.status = status;
  }
}

export interface GeminiInlineFile {
  /** e.g. "application/pdf", "image/png". */
  mimeType: string;
  /** base64-encoded bytes, no `data:` prefix. */
  data: string;
}

export interface GeminiGenerateOptions {
  prompt: string;
  systemInstruction?: string;
  /** Optional inline document/image the model should read. */
  file?: GeminiInlineFile;
  maxOutputTokens?: number;
  temperature?: number;
  model?: string;
  /**
   * Thinking budget for 2.5+ "thinking" models. Set 0 to disable — those
   * models otherwise spend the output-token budget on hidden reasoning and
   * can return empty text for deterministic structured tasks. Ignored by
   * non-thinking models.
   */
  thinkingBudget?: number;
}

/** Whether a Gemini key is configured — callers gate features on this. */
export function isGeminiConfigured(): boolean {
  return Boolean(process.env["GEMINI_API_KEY"]);
}

function getApiKey(): string {
  const key = process.env["GEMINI_API_KEY"];
  if (!key) {
    throw new Error("GEMINI_API_KEY not set");
  }
  return key;
}

function resolveModel(model?: string): string {
  return model || process.env["GEMINI_MODEL"] || DEFAULT_MODEL;
}

/** Raw text generation. Returns the model's concatenated text output. */
async function geminiGenerate(opts: GeminiGenerateOptions): Promise<string> {
  const key = getApiKey();
  const model = resolveModel(opts.model);

  const parts: Array<Record<string, unknown>> = [];
  if (opts.file) {
    parts.push({
      inline_data: { mime_type: opts.file.mimeType, data: opts.file.data },
    });
  }
  parts.push({ text: opts.prompt });

  const body: Record<string, unknown> = {
    contents: [{ parts }],
    generationConfig: {
      responseMimeType: "application/json",
      maxOutputTokens: opts.maxOutputTokens ?? 1024,
      temperature: opts.temperature ?? 0.2,
      ...(opts.thinkingBudget !== undefined
        ? { thinkingConfig: { thinkingBudget: opts.thinkingBudget } }
        : {}),
    },
  };
  if (opts.systemInstruction) {
    body["systemInstruction"] = { parts: [{ text: opts.systemInstruction }] };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${ENDPOINT}/${model}:generateContent`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": key,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errText = (await readRemoteResponseText(res, 2_000_000)) ?? "";
      logger.error("Gemini API error", res.status, errText.slice(0, 400));
      throw new GeminiError(
        `Gemini request failed (${res.status})`,
        res.status,
      );
    }

    const result = await readRemoteJson(
      res,
      z.object({
        candidates: z
          .array(
            z.object({
              content: z
                .object({
                  parts: z
                    .array(z.object({ text: z.string().optional() }))
                    .optional(),
                })
                .optional(),
              finishReason: z.string().optional(),
            }),
          )
          .optional(),
        promptFeedback: z
          .object({ blockReason: z.string().optional() })
          .optional(),
      }),
      2_000_000,
    );
    if (!result.ok) {
      throw new Error("Gemini returned an invalid response");
    }
    const data = result.value;

    if (data.promptFeedback?.blockReason) {
      throw new Error(
        `Gemini blocked input: ${data.promptFeedback.blockReason}`,
      );
    }

    const text =
      data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ??
      "";
    return text.trim();
  } finally {
    clearTimeout(timer);
  }
}

/** Generate and parse JSON output. Tolerant of code fences / surrounding prose. */
export async function geminiGenerateJSON<T>(
  opts: GeminiGenerateOptions,
  schema: z.ZodType<T>,
): Promise<T> {
  const raw = await geminiGenerate(opts);
  return schema.parse(parseJsonLoose(raw));
}

type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

function parseJsonLoose(raw: string): JsonValue {
  try {
    return z.json().parse(JSON.parse(raw));
  } catch {
    // fall through
  }
  const fenced = raw
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  try {
    return z.json().parse(JSON.parse(fenced));
  } catch {
    // fall through
  }
  const match = /\{[\s\S]*\}/.exec(raw);
  if (match) {
    return z.json().parse(JSON.parse(match[0]));
  }
  throw new Error("Gemini returned non-JSON output");
}
