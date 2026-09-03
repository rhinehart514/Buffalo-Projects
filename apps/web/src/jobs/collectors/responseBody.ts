import type { CollectorFailureCode, CollectorResponse } from "./types";

export type ResponseReadError = (
  message: string,
  code: CollectorFailureCode,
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
  body: CollectorResponse["body"],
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

function contentLength(response: CollectorResponse): number | null {
  const raw = response.headers?.get("content-length");
  if (!raw) {
    return null;
  }

  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : null;
}

export async function readResponseText(
  response: CollectorResponse,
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

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}
