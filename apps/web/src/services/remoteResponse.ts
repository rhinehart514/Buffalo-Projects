import type { z } from "zod";

function bytesFor(
  value: Uint8Array | ArrayBuffer | ArrayBufferView | undefined,
): Uint8Array | null {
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
        const chunk = bytesFor(result.value);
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

    const combined = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      combined.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return new TextDecoder().decode(combined);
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
