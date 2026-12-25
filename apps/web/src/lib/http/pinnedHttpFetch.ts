import * as http from "node:http";
import * as https from "node:https";
import { isIP } from "node:net";
import { Readable } from "node:stream";

export interface ResolvedPublicAddress {
  address: string;
  family: 4 | 6;
}

export interface PinnedHttpRequestInit extends Pick<
  RequestInit,
  "method" | "headers" | "signal"
> {
  resolvedAddress: ResolvedPublicAddress;
  redirect?: "manual";
  /** Only for a POST. */
  body?: string | undefined;
}

const DEFAULT_REQUEST_TIMEOUT_MS = 10_000;

function responseHeaders(headers: http.IncomingHttpHeaders): Headers {
  const projected = new Headers();
  for (const [name, value] of Object.entries(headers)) {
    if (Array.isArray(value)) {
      for (const item of value) {
        projected.append(name, item);
      }
    } else if (value !== undefined) {
      projected.set(name, value);
    }
  }
  return projected;
}

/**
 * Connect to an address already approved by the caller while preserving the
 * URL hostname for HTTP Host routing and TLS certificate/SNI verification.
 * The socket never performs another DNS lookup, closing the rebinding window
 * between validation and connection.
 */
export function fetchPinnedHttp(
  rawUrl: string,
  init: PinnedHttpRequestInit,
): Promise<Response> {
  const url = new URL(rawUrl);
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return Promise.reject(new Error("Unsupported URL protocol"));
  }

  const method = (init.method ?? "GET").toUpperCase();
  if (method !== "GET" && method !== "HEAD" && method !== "POST") {
    return Promise.reject(
      new Error("Pinned public fetch supports GET, HEAD and POST"),
    );
  }

  const headers = new Headers(init.headers);
  headers.set("host", url.host);
  if (init.body !== undefined) {
    headers.set("content-length", String(Buffer.byteLength(init.body)));
  }
  // Native request streams do not transparently decompress like fetch. Ask
  // the remote server for identity encoding so the existing bounded readers
  // receive the same plain bytes they expect.
  if (!headers.has("accept-encoding")) {
    headers.set("accept-encoding", "identity");
  }

  const originalHostname = url.hostname.replace(/^\[/, "").replace(/\]$/, "");
  const timeoutSignal = AbortSignal.timeout(DEFAULT_REQUEST_TIMEOUT_MS);
  const signal = init.signal
    ? AbortSignal.any([init.signal, timeoutSignal])
    : timeoutSignal;
  const options: https.RequestOptions = {
    protocol: url.protocol,
    hostname: init.resolvedAddress.address,
    family: init.resolvedAddress.family,
    port: url.port || undefined,
    method,
    path: `${url.pathname}${url.search}`,
    headers: Object.fromEntries(headers.entries()),
    agent: false,
    signal,
    ...(url.protocol === "https:" && isIP(originalHostname) === 0
      ? { servername: originalHostname }
      : {}),
  };
  const transport = url.protocol === "https:" ? https : http;

  return new Promise<Response>((resolve, reject) => {
    const request = transport.request(options, (incoming) => {
      const status = incoming.statusCode ?? 502;
      // LinkedIn answers 999; a Response cannot carry it, and throwing here
      // would take the process down.
      if (status < 200 || status > 599) {
        incoming.resume();
        reject(new Error(`Unsupported HTTP status ${status}`));
        return;
      }
      const body =
        method === "HEAD" || status === 204 || status === 205 || status === 304
          ? null
          : (Readable.toWeb(incoming) as ReadableStream<Uint8Array>);
      resolve(
        new Response(body, {
          status,
          statusText: incoming.statusMessage,
          headers: responseHeaders(incoming.headers),
        }),
      );
    });
    request.once("error", reject);
    request.end(init.body);
  });
}
