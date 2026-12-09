/**
 * The fetch every source read and robots.txt check uses by default.
 *
 * Node's fetch refuses a response whose headers pass 16 KiB
 * (`UND_ERR_HEADERS_OVERFLOW`). Some career sites send more: www.att.jobs
 * answers every page, robots.txt included, with a Content-Security-Policy
 * and a Feature-Policy of about 10 KiB each, so it could never be read. When
 * fetch overflows on a GET or HEAD, the same request is sent once more over
 * node:http with room for 64 KiB of headers. It is the same request with the
 * same User-Agent; robots.txt is still read and obeyed before it.
 */
import * as http from "node:http";
import * as https from "node:https";
import { Readable } from "node:stream";

/** Response headers a fallback read accepts. */
export const LARGE_HEADER_LIMIT_BYTES = 64 * 1024;
const MAX_REDIRECTS = 5;

/** True when fetch failed because the response headers were too large. */
export function isHeaderOverflow(error: Error): boolean {
  for (
    let current: Error | null = error, depth = 0;
    current !== null && depth < 4;
    current = current.cause instanceof Error ? current.cause : null, depth += 1
  ) {
    if ("code" in current && current.code === "UND_ERR_HEADERS_OVERFLOW") {
      return true;
    }
  }
  return false;
}

function projectHeaders(headers: http.IncomingHttpHeaders): Headers {
  const projected = new Headers();
  for (const [name, value] of Object.entries(headers)) {
    for (const item of Array.isArray(value) ? value : [value]) {
      if (item !== undefined) {
        projected.append(name, item);
      }
    }
  }
  return projected;
}

function requestOnce(
  url: URL,
  method: string,
  headers: Headers,
  signal: AbortSignal | undefined,
): Promise<{
  status: number;
  statusText: string;
  headers: Headers;
  body: Readable | null;
}> {
  const transport = url.protocol === "https:" ? https : http;
  return new Promise((resolve, reject) => {
    const options: http.RequestOptions = {
      method,
      headers: Object.fromEntries(headers.entries()),
      maxHeaderSize: LARGE_HEADER_LIMIT_BYTES,
    };
    if (signal) {
      options.signal = signal;
    }
    const request = transport.request(url, options, (incoming) => {
      const status = incoming.statusCode ?? 502;
      const empty =
        method === "HEAD" || status === 204 || status === 205 || status === 304;
      if (empty) {
        incoming.resume();
      }
      resolve({
        status,
        statusText: incoming.statusMessage ?? "",
        headers: projectHeaders(incoming.headers),
        body: empty ? null : incoming,
      });
    });
    request.once("error", reject);
    request.end();
  });
}

/**
 * A GET or HEAD over node:http that accepts up to 64 KiB of headers and,
 * like fetch, follows redirects unless `redirect: "manual"`. The body is
 * asked for uncompressed. The returned Response carries the final URL.
 */
export async function fetchWithLargeHeaders(
  input: string,
  init: RequestInit = {},
): Promise<Response> {
  const method = (init.method ?? "GET").toUpperCase();
  if ((method !== "GET" && method !== "HEAD") || init.body != null) {
    throw new Error("Large-header reads only support GET and HEAD");
  }
  const headers = new Headers(init.headers);
  headers.set("accept-encoding", "identity");
  const signal = init.signal ?? undefined;
  let url = new URL(input);
  for (let hop = 0; ; hop += 1) {
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new Error(`Unsupported URL protocol ${url.protocol}`);
    }
    const answer = await requestOnce(url, method, headers, signal);
    const location = answer.headers.get("location");
    const redirected =
      answer.status >= 300 && answer.status < 400 && location !== null;
    if (redirected && init.redirect !== "manual") {
      answer.body?.resume();
      if (hop >= MAX_REDIRECTS) {
        throw new Error(`More than ${MAX_REDIRECTS} redirects from ${input}`);
      }
      url = new URL(location, url);
      continue;
    }
    const response = new Response(
      answer.body
        ? // SAFETY: an IncomingMessage streams Buffers, which are Uint8Arrays.
          (Readable.toWeb(answer.body) as ReadableStream<Uint8Array>)
        : null,
      {
        status: answer.status,
        statusText: answer.statusText,
        headers: answer.headers,
      },
    );
    Object.defineProperty(response, "url", { value: url.href });
    return response;
  }
}

/**
 * globalThis.fetch, retried once with room for large headers when the
 * response headers overflowed fetch's limit.
 */
export async function collectionFetch(
  input: string,
  init?: RequestInit,
): Promise<Response> {
  try {
    return await globalThis.fetch(input, init);
  } catch (error) {
    const method = (init?.method ?? "GET").toUpperCase();
    if (
      error instanceof Error &&
      isHeaderOverflow(error) &&
      (method === "GET" || method === "HEAD") &&
      init?.body == null &&
      !init?.signal?.aborted
    ) {
      return fetchWithLargeHeaders(input, init);
    }
    throw error;
  }
}
