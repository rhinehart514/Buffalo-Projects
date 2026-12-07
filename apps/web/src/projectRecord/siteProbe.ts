import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

import type { ProbeTest } from "@buffalo/schema";

/**
 * What the record checks on a project's own linked site by itself: one
 * plain GET, never a form, a login or a write. Only public addresses, a
 * few redirects at most, each one checked again, and a hard time limit.
 */

export interface ProbeResult {
  readonly result: "pass" | "warn" | "fail";
  readonly detail: string;
}

export interface ProbePorts {
  readonly fetch: typeof fetch;
  /** Every address a hostname resolves to. */
  readonly resolve: (hostname: string) => Promise<readonly string[]>;
  readonly clock: () => number;
}

export const defaultProbePorts: ProbePorts = {
  fetch: (input, init) => fetch(input, init),
  resolve: async (hostname) =>
    (await lookup(hostname, { all: true })).map((entry) => entry.address),
  clock: () => Date.now(),
};

const TIMEOUT_MS = 8_000;
const MAX_REDIRECTS = 3;
const MAX_BODY = 64 * 1024;

/** Addresses a probe must never reach: this machine, private networks, metadata. */
export function privateAddress(address: string): boolean {
  const mapped = address.toLowerCase().replace(/^::ffff:/u, "");
  if (isIP(mapped) === 4) {
    const [a = 0, b = 0] = mapped.split(".").map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224
    );
  }
  return (
    mapped === "::" ||
    mapped === "::1" ||
    /^f[cd]/u.test(mapped) ||
    /^fe[89ab]/u.test(mapped)
  );
}

async function safeTarget(url: URL, ports: ProbePorts): Promise<string | null> {
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return "only http and https are probed";
  }
  if (url.username || url.password) {
    return "addresses with credentials are never probed";
  }
  const host = url.hostname.replace(/^\[|\]$/gu, "");
  if (
    host === "localhost" ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return "that address isn't public";
  }
  const addresses = isIP(host) ? [host] : await ports.resolve(host);
  if (addresses.length === 0 || addresses.some(privateAddress)) {
    return "that address isn't public";
  }
  return null;
}

async function readCapped(response: Response): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) {
    return "";
  }
  const decoder = new TextDecoder();
  let text = "";
  while (text.length < MAX_BODY) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    text += decoder.decode(value, { stream: true });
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
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    return {
      status: null,
      headers: null,
      body: "",
      ms: 0,
      error: "not an address",
    };
  }
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const refused = await safeTarget(url, ports).catch(
      () => "it didn't resolve",
    );
    if (refused) {
      return { status: null, headers: null, body: "", ms: 0, error: refused };
    }
    let response: Response;
    try {
      response = await ports.fetch(url, {
        method: "GET",
        redirect: "manual",
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: {
          "user-agent":
            "BuffaloProjectsWatch/1.0 (+https://buffaloprojects.com)",
        },
      });
    } catch (error) {
      const timedOut = error instanceof Error && error.name === "TimeoutError";
      return {
        status: null,
        headers: null,
        body: "",
        ms: ports.clock() - started,
        error: timedOut ? "no answer in 8 seconds" : "it didn't answer",
      };
    }
    const next = response.headers.get("location");
    if (response.status >= 300 && response.status < 400 && next) {
      await response.body?.cancel().catch(() => undefined);
      url = new URL(next, url);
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
