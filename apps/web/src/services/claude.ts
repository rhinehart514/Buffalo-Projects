// Claude reads a short message into a typed object. The schema is enforced by
// structured outputs and parsed again with zod; callers validate every value
// before acting on it. This module only holds the credential-bearing client.

import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type * as z from "zod/v4";

export interface ClaudeReadRequest<Schema extends z.ZodType> {
  system: string;
  message: string;
  schema: Schema;
}

export type ClaudeReader = <Schema extends z.ZodType>(
  request: ClaudeReadRequest<Schema>,
) => Promise<z.infer<Schema>>;

/** The request the reader sends: one user message, a schema format, low effort. */
export interface ReadRequestBody {
  model: string;
  max_tokens: number;
  system: string;
  messages: { role: "user"; content: string }[];
  output_config: { effort: "low"; format: ReturnType<typeof zodOutputFormat> };
}

/** The one SDK call the reader makes, so tests can pass a stand-in client. */
export interface ParsingClient {
  messages: {
    parse(
      request: ReadRequestBody,
    ): PromiseLike<{ stop_reason: string | null; parsed_output: unknown }>;
  };
}

export interface ClaudeReaderOptions {
  apiKey: string;
  model: string;
  /** Defaults to the Anthropic SDK client built from `apiKey`. */
  client?: ParsingClient;
  /** Per-request timeout; a Slack reply should never wait long on the reader. */
  timeoutMs?: number;
}

export function claudeReader({
  apiKey,
  model,
  timeoutMs = 10_000,
  // One retry for a dropped connection; the caller falls back to local parsing after that.
  client = new Anthropic({ apiKey, maxRetries: 1, timeout: timeoutMs }),
}: ClaudeReaderOptions): ClaudeReader {
  return async ({ system, message, schema }) => {
    const response = await client.messages.parse({
      model,
      max_tokens: 4000,
      system,
      messages: [{ role: "user", content: message }],
      output_config: { effort: "low", format: zodOutputFormat(schema) },
    });
    if (response.stop_reason === "refusal") {
      throw new Error("The model declined to read this message");
    }
    if (response.stop_reason === "max_tokens" || !response.parsed_output) {
      throw new Error("The model's reading was incomplete");
    }
    // Structured outputs already follow the schema; parsing again keeps the type honest.
    return schema.parse(response.parsed_output);
  };
}
