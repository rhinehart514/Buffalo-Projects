import type { z } from "zod";

interface BoundedResponse {
  headers?: { get(name: string): string | null };
  body?: unknown;
  text(): Promise<string>;
}

export type ResponseReadError = (
  message: string,
  code: "fetch" | "response_too_large",
) => Error;

interface ReaderLike {
  read(): Promise<ReaderResult>;
  cancel?(): Promise<void>;
}

interface ReaderResult {
  done: boolean;
  value?: unknown;
}

interface ReaderChunk {
  done?: unknown;
  value?: unknown;
}

type ReaderMethod = (
  ...args: never[]
) => object | undefined | void | PromiseLike<object | undefined | void>;

function isCallable(value: unknown): value is ReaderMethod {
  return typeof value === "function";
}

function isObjectValue(value: unknown): value is object {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function hasGetReader(value: unknown): value is { getReader: ReaderMethod } {
  return (
    isObjectValue(value) && "getReader" in value && isCallable(value.getReader)
  );
}

function hasReader(value: unknown): value is {
  read: ReaderMethod;
  cancel?: ReaderMethod;
} {
  return isObjectValue(value) && "read" in value && isCallable(value.read);
}

function parseReaderResult(
  value: ReaderChunk | undefined,
  createError: ResponseReadError,
): ReaderResult {
  if (!isObjectValue(value)) {
    throw createError("Response stream returned an invalid chunk", "fetch");
  }
  return {
    done: "done" in value && value.done === true,
    value: "value" in value ? value.value : undefined,
  };
}

function responseReader(
  body: BoundedResponse["body"],
  createError: ResponseReadError,
): ReaderLike | null {
  if (!hasGetReader(body)) {
    return null;
  }

  const reader = body.getReader();
  if (!hasReader(reader)) {
    return null;
  }
  const cancel = "cancel" in reader ? reader.cancel : undefined;

  return {
    read: async () => {
      const value = await reader.read();
      return parseReaderResult(
        isObjectValue(value) ? value : undefined,
        createError,
      );
    },
    cancel: isCallable(cancel)
      ? async () => {
          await cancel.call(reader);
        }
      : undefined,
  };
}

function chunkBytes(value: ReaderResult["value"]): Uint8Array | null {
  if (value instanceof Uint8Array) {
    return value;
  }
  if (value instanceof ArrayBuffer) {
    return new Uint8Array(value);
  }
  if (ArrayBuffer.isView(value)) {
    return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  }
  return null;
}

function contentLength(response: BoundedResponse): number | null {
  const raw = response.headers?.get("content-length");
  if (!raw) {
    return null;
  }

  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : null;
}

export async function readResponseText(
  response: BoundedResponse,
  maxBytes: number,
  createError: ResponseReadError,
): Promise<string> {
  const advertisedLength = contentLength(response);
  if (advertisedLength !== null && advertisedLength > maxBytes) {
    throw createError(
      `Response advertises ${advertisedLength} bytes; limit is ${maxBytes}`,
      "response_too_large",
    );
  }

  const reader = responseReader(response.body, createError);
  if (!reader) {
    if (advertisedLength === null) {
      throw createError(
        "Response has no stream and no trustworthy content-length",
        "response_too_large",
      );
    }
    const text = await response.text();
    if (!isString(text)) {
      throw createError("Response text() did not return a string", "fetch");
    }
    const bytes = new TextEncoder().encode(text).byteLength;
    if (bytes > maxBytes) {
      throw createError(
        `Response is ${bytes} bytes; limit is ${maxBytes}`,
        "response_too_large",
      );
    }
    return text;
  }

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  while (true) {
    const result = await reader.read();
    if (result.done) {
      break;
    }

    const chunk = chunkBytes(result.value);
    if (!chunk) {
      throw createError("Response stream returned an invalid chunk", "fetch");
    }

    totalBytes += chunk.byteLength;
    if (totalBytes > maxBytes) {
      await reader.cancel?.();
      throw createError(
        `Response exceeds ${maxBytes} bytes`,
        "response_too_large",
      );
    }
    chunks.push(chunk);
  }

  return decodeChunks(chunks, totalBytes);
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function decodeChunks(
  chunks: readonly Uint8Array[],
  totalBytes: number,
): string {
  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

export async function readRemoteResponseText(
  response: Response,
  maxBytes: number,
): Promise<string | null> {
  const advertised = Number(response.headers?.get("content-length"));
  if (Number.isFinite(advertised) && advertised > maxBytes) {
    return null;
  }

  const body = response.body;
  if (body && typeof body.getReader === "function") {
    const reader = body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    try {
      while (true) {
        const result = await reader.read();
        if (result.done) {
          break;
        }
        const chunk = chunkBytes(result.value);
        if (!chunk) {
          return null;
        }
        total += chunk.byteLength;
        if (total > maxBytes) {
          await reader.cancel?.();
          return null;
        }
        chunks.push(chunk);
      }
    } catch {
      return null;
    }

    return decodeChunks(chunks, total);
  }

  try {
    const text = await response.text();
    return new TextEncoder().encode(text).byteLength <= maxBytes ? text : null;
  } catch {
    return null;
  }
}

export type RemoteJsonResult<T> =
  | { ok: true; value: T }
  | { ok: false; reason: "body" | "json" | "schema" };

export async function readRemoteJson<T>(
  response: Response,
  schema: z.ZodType<T>,
  maxBytes: number,
): Promise<RemoteJsonResult<T>> {
  const text = await readRemoteResponseText(response, maxBytes);
  if (text === null) {
    return { ok: false, reason: "body" };
  }
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return { ok: false, reason: "json" };
  }
  const parsed = schema.safeParse(value);
  return parsed.success
    ? { ok: true, value: parsed.data }
    : { ok: false, reason: "schema" };
}
