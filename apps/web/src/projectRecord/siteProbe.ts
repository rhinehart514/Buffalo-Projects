import type { lookup, LookupAddress } from "node:dns";
import { lookup as lookupAll } from "node:dns/promises";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { isIP } from "node:net";

import type { ProbeTest } from "@buffalo/schema";

import {
  isPrivateAddress,
  readableUrl,
} from "@/projectRecord/check/addressCheck";

/**
 * What the record checks on a project's own linked site by itself: one
 * plain GET, never a form, a login or a write. Only public hostnames (never an
 * IP literal or a port), a few redirects at most, each one checked again, and
 * a hard time limit. The connection goes to the address that was checked, so
 * a name that answers differently a second time can't steer it inside.
 */

export interface ProbeResult {
  readonly result: "pass" | "warn" | "fail";
  readonly detail: string;
}

export interface ProbePorts {
  /** One GET to `url`, connecting only to `address`, the public IP its host was checked against. */
  readonly fetch: (
    url: URL,
    init: {
      readonly headers: Readonly<Record<string, string>>;
      readonly signal: AbortSignal;
    },
    address: string,
  ) => Promise<Response>;
  /** Every address a hostname resolves to. */
  readonly resolve: (hostname: string) => Promise<readonly string[]>;
  readonly clock: () => number;
}

/** Statuses a Response may not carry a body with. */
const NULL_BODY = new Set([101, 103, 204, 205, 304]);

type ProbeInit = Parameters<ProbePorts["fetch"]>[1];

/** A GET pinned to one vetted public address: DNS is never asked again. */
export function pinnedFetch(
  url: URL,
  init: ProbeInit,
  address: string,
): Promise<Response> {
  if (isIP(address) === 0 || isPrivateAddress(address)) {
    return Promise.reject(new Error("refused: not a public address"));
  }
  return pinnedRequest(url, init, address);
}

/** The connection itself, to exactly `address`, whatever the host's name says now. Tests only reach it directly. */
export function pinnedRequest(
  url: URL,
  init: ProbeInit,
  address: string,
): Promise<Response> {
  const family = isIP(address);
  const pinned: typeof lookup = ((
    _hostname: string,
    options: { all?: boolean },
    callback: (
      error: Error | null,
      address: string | LookupAddress[],
      family?: number,
    ) => void,
  ) => {
    if (options.all) {
      callback(null, [{ address, family }]);
    } else {
      callback(null, address, family);
    }
  }) as typeof lookup;
  const send = url.protocol === "https:" ? httpsRequest : httpRequest;
  return new Promise((resolve, reject) => {
    const outgoing = send(
      url,
      {
        method: "GET",
        headers: { ...init.headers, "accept-encoding": "identity" },
        signal: init.signal,
        lookup: pinned,
      },
      (incoming) => {
        try {
          const headers = new Headers();
          for (const [name, value] of Object.entries(incoming.headers)) {
            for (const one of value === undefined ? [] : [value].flat()) {
              headers.append(name, one);
            }
          }
          const status = incoming.statusCode ?? 0;
          const body = NULL_BODY.has(status)
            ? null
            : new ReadableStream<Uint8Array>({
                start(controller) {
                  incoming.on("data", (chunk: Buffer) =>
                    controller.enqueue(new Uint8Array(chunk)),
                  );
                  incoming.on("end", () => controller.close());
                  incoming.on("error", (error) => controller.error(error));
                },
                cancel() {
                  incoming.destroy();
                },
              });
          if (!body) {
            incoming.resume();
          }
          resolve(new Response(body, { status, headers }));
        } catch (error) {
          incoming.destroy();
          reject(error instanceof Error ? error : new Error(String(error)));
        }
      },
    );
    outgoing.on("error", reject);
    outgoing.end();
  });
}

export const defaultProbePorts: ProbePorts = {
  fetch: pinnedFetch,
  resolve: async (hostname) =>
    (await lookupAll(hostname, { all: true, verbatim: true })).map(
      (entry) => entry.address,
    ),
  clock: () => Date.now(),
};

const TIMEOUT_MS = 8_000;
const MAX_REDIRECTS = 3;
const MAX_BODY = 64 * 1024;

/** Addresses a probe must never reach: this machine, private networks, metadata, and any IPv6 spelling of them. */
export function privateAddress(address: string): boolean {
  return isPrivateAddress(address);
}

const NOT_PUBLIC = "that address isn't public";

/** The public address to connect to for this hop, or why there is none. */
async function vetted(
  url: URL,
  ports: ProbePorts,
): Promise<{ address: string } | { refused: string }> {
  const addresses = await ports.resolve(url.hostname).catch(() => null);
  if (addresses === null) {
    return { refused: "it didn't resolve" };
  }
  if (addresses.length === 0 || addresses.some(privateAddress)) {
    return { refused: NOT_PUBLIC };
  }
  return { address: addresses[0]! };
}

/** A start address or a redirect target the probe may read, or why not. */
function probeable(value: string, base?: URL): URL | string {
  let parsed: URL;
  try {
    parsed = new URL(value, base);
  } catch {
    return base
      ? "it redirects to an address that doesn't parse"
      : "not an address";
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return "only http and https are probed";
  }
  if (parsed.username || parsed.password) {
    return "addresses with credentials are never probed";
  }
  return readableUrl(parsed.href) ?? NOT_PUBLIC;
}

async function readCapped(response: Response): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) {
    return "";
  }
  const decoder = new TextDecoder();
  let text = "";
  try {
    while (text.length < MAX_BODY) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      text += decoder.decode(value, { stream: true });
    }
  } catch {
    // A body cut off by the time limit still says what arrived.
  }
  await reader.cancel().catch(() => undefined);
  return text.slice(0, MAX_BODY);
}

export interface SiteReading {
  readonly status: number | null;
  readonly headers: Headers | null;
  readonly body: string;
  readonly ms: number;
  readonly error: string | null;
}

/** One GET of a site's own address, following a few checked redirects. */
export async function readSite(
  address: string,
  ports: ProbePorts = defaultProbePorts,
): Promise<SiteReading> {
  const started = ports.clock();
  const failed = (error: string, ms = 0): SiteReading => ({
    status: null,
    headers: null,
    body: "",
    ms,
    error,
  });
  let url = probeable(address);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    if (!(url instanceof URL)) {
      return failed(url);
    }
    const target = await vetted(url, ports);
    if ("refused" in target) {
      return failed(target.refused);
    }
    let response: Response;
    try {
      response = await ports.fetch(
        url,
        {
          signal: AbortSignal.timeout(TIMEOUT_MS),
          headers: {
            "user-agent":
              "BuffaloProjectsWatch/1.0 (+https://buffaloprojects.com)",
          },
        },
        target.address,
      );
    } catch (error) {
      const timedOut =
        error instanceof Error &&
        (error.name === "TimeoutError" ||
          (error.name === "AbortError" &&
            error.cause instanceof Error &&
            error.cause.name === "TimeoutError"));
      return failed(
        timedOut ? "no answer in 8 seconds" : "it didn't answer",
        ports.clock() - started,
      );
    }
    const next = response.headers.get("location");
    if (response.status >= 300 && response.status < 400 && next) {
      await response.body?.cancel().catch(() => undefined);
      url = probeable(next, url);
      continue;
    }
    const body = await readCapped(response);
    return {
      status: response.status,
      headers: response.headers,
      body,
      ms: ports.clock() - started,
      error: null,
    };
  }
  return {
    status: null,
    headers: null,
    body: "",
    ms: 0,
    error: "too many redirects",
  };
}

/** What one reading says for one test. */
export function judge(test: ProbeTest, reading: SiteReading): ProbeResult {
  if (reading.error || reading.status === null || !reading.headers) {
    return { result: "fail", detail: reading.error ?? "it didn't answer" };
  }
  switch (test) {
    case "answers":
      return reading.status < 400
        ? { result: "pass", detail: `answers ${reading.status}` }
        : { result: "fail", detail: `answers ${reading.status}` };
    case "headers": {
      const headers = reading.headers;
      const missing = [
        ["Strict-Transport-Security", headers.has("strict-transport-security")],
        ["X-Content-Type-Options", headers.has("x-content-type-options")],
        [
          "Content-Security-Policy or X-Frame-Options",
          headers.has("content-security-policy") ||
            headers.has("x-frame-options"),
        ],
      ].flatMap(([name, present]) => (present ? [] : [String(name)]));
      if (missing.length === 0) {
        return { result: "pass", detail: "all present" };
      }
      return {
        result: missing.length === 3 ? "fail" : "warn",
        detail: `missing ${missing.join(", ")}`,
      };
    }
    case "listing":
      return /<title>\s*Index of\s*\//iu.test(reading.body) ||
        /<h1>\s*Index of\s*\//iu.test(reading.body)
        ? { result: "fail", detail: "the server lists its files" }
        : { result: "pass", detail: "no file listing" };
    default: {
      const seconds = (reading.ms / 1000).toFixed(1);
      return reading.ms < 1500
        ? { result: "pass", detail: `${seconds}s` }
        : reading.ms < 4000
          ? { result: "warn", detail: `${seconds}s` }
          : { result: "fail", detail: `${seconds}s` };
    }
  }
}
