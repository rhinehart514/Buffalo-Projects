import { z } from "zod";

import { BuildInvalid } from "@/lib/operationErrors";

export class BodyReadError extends Error {
  constructor(
    readonly kind: "too-large" | "content-type" | "missing" | "invalid",
    message: string,
  ) {
    super(message);
  }
}

interface BodyOptions {
  readonly fatalUtf8?: boolean;
  readonly cancelFailure?: "ignore" | "propagate";
  readonly maxBytes?: number;
  readonly maxCharacters?: number;
  readonly requireJson?: boolean;
  readonly requireBody?: boolean;
}

/** Legacy unbounded callers keep their admission contract until a limit is approved. */
export async function readTextBody(
  request: Request,
  options: BodyOptions = {},
): Promise<string> {
  if (Object.keys(options).length === 0) {
    return request.text();
  }
  if (
    options.requireJson &&
    !request.headers
      .get("Content-Type")
      ?.toLowerCase()
      .startsWith("application/json")
  ) {
    throw new BodyReadError("content-type", "Send application/json");
  }
  const reader = request.body?.getReader();
  if (!reader) {
    if (options.requireBody) {
      throw new BodyReadError("missing", "Request body is required");
    }
    return "";
  }
  const decoder = new TextDecoder("utf-8", { fatal: options.fatalUtf8 });
  let bytes = 0;
  let text = "";
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) {
        break;
      }
      bytes += chunk.value.byteLength;
      const tooManyBytes =
        options.maxBytes !== undefined && bytes > options.maxBytes;
      if (!tooManyBytes) {
        text += decoder.decode(chunk.value, { stream: true });
      }
      if (
        tooManyBytes ||
        (options.maxCharacters !== undefined &&
          text.length > options.maxCharacters)
      ) {
        const cancellation = reader.cancel();
        if (options.cancelFailure === "propagate") {
          await cancellation;
        } else {
          await cancellation.catch(() => undefined);
        }
        throw new BodyReadError("too-large", "Request body is too large");
      }
    }
    text += decoder.decode();
    if (
      options.maxCharacters !== undefined &&
      text.length > options.maxCharacters
    ) {
      throw new BodyReadError("too-large", "Request body is too large");
    }
    return text;
  } finally {
    reader.releaseLock();
  }
}

export async function readJsonBody(
  request: Request,
  options?: BodyOptions,
  // oxlint-disable-next-line anti-slop/no-unknown-returns -- Raw HTTP JSON must remain untrusted until the caller applies its operation schema.
): Promise<unknown> {
  return options
    ? JSON.parse(await readTextBody(request, options))
    : request.json();
}

export async function parseJsonBody<T>(
  request: Request,
  schema: z.ZodType<T>,
  options?: BodyOptions,
): Promise<T> {
  return schema.parse(await readJsonBody(request, options));
}

export async function readBuildBody<T>(
  request: Request,
  schema: z.ZodType<T>,
): Promise<T> {
  try {
    return await parseJsonBody(request, schema, {
      maxBytes: 32_768,
      requireJson: true,
      requireBody: true,
      cancelFailure: "propagate",
    });
  } catch (error) {
    if (error instanceof BodyReadError && error.kind === "too-large") {
      throw new BuildInvalid("Request body exceeds 32 KiB");
    }
    if (error instanceof z.ZodError || error instanceof SyntaxError) {
      throw new BuildInvalid("Request does not match this operation");
    }
    if (error instanceof BodyReadError) {
      throw new BuildInvalid(error.message);
    }
    throw error;
  }
}

export async function readJsonRecord(
  request: Request,
): Promise<Record<string, unknown>> {
  let value: unknown;
  try {
    value = await readJsonBody(request);
  } catch {
    throw new z.ZodError([
      { code: "custom", path: [], message: "Request body must be valid JSON" },
    ]);
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new z.ZodError([
      {
        code: "custom",
        path: [],
        message: "Request body must be a JSON object",
      },
    ]);
  }
  // SAFETY: the object/array/null guard above establishes the JSON object contract without changing its keys.
  return value as Record<string, unknown>;
}

/** Retain existing character-count admission while stopping an overlong stream early. */
export async function readTextWithinLimit(
  request: Request,
  limit: number,
  unit: "characters" | "bytes" = "characters",
): Promise<string | null> {
  try {
    return await readTextBody(
      request,
      unit === "bytes" ? { maxBytes: limit } : { maxCharacters: limit },
    );
  } catch (error) {
    if (error instanceof BodyReadError && error.kind === "too-large") {
      return null;
    }
    throw error;
  }
}

/** A binary body, given up on as soon as it runs past the limit. */
export async function readBytes(
  request: Request,
  maxBytes: number,
): Promise<Uint8Array<ArrayBuffer>> {
  const reader = request.body?.getReader();
  if (!reader) {
    throw new BodyReadError("missing", "Request body is required");
  }
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) {
        break;
      }
      bytes += chunk.value.byteLength;
      if (bytes > maxBytes) {
        await reader.cancel().catch(() => undefined);
        throw new BodyReadError("too-large", "Request body is too large");
      }
      chunks.push(chunk.value);
    }
  } finally {
    reader.releaseLock();
  }
  const whole = new Uint8Array(bytes);
  let at = 0;
  for (const chunk of chunks) {
    whole.set(chunk, at);
    at += chunk.byteLength;
  }
  return whole;
}

export function readFormBody(request: Request): Promise<FormData> {
  return request.formData();
}
