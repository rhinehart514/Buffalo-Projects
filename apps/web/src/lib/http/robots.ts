/**
 * robots.txt for every collector request (RFC 9309).
 *
 * Every job and event read goes through `fetchTextWithStatus`, which asks a
 * `RobotsGuard` before the first byte leaves the process. The guard reads
 * each origin's /robots.txt once (per process, for up to a day), picks the
 * group that names our product token (falling back to `*`), and applies the
 * longest matching Allow/Disallow rule.
 *
 * Unreachable robots.txt, as RFC 9309 section 2.3.1.3 and 2.3.1.4 describe:
 * - 4xx (other than 429): the site has no robots.txt; everything is allowed.
 * - 5xx, a timeout, a network failure, or an oversized file (each tried
 *   twice): the rules are unknown. RFC 9309 says to assume a complete
 *   disallow; the guard does that, and names it (`unavailable`) so the
 *   refresh records the source as failed with a reason a person can act on,
 *   instead of an empty read.
 * - 429: the host asked us to slow down. The guard waits (Retry-After, else
 *   a doubling back-off, holding the caller's throttle group) and asks
 *   again, a bounded number of times. Still 429, it is `unavailable` with
 *   httpStatus 429, a "try again later" that is never read as allowed and is
 *   cached only for a minute, so a later retry of the source asks afresh.
 * - A bot challenge (`cf-mitigated: challenge`, on a 429 or a 403): the host
 *   wants a browser. It is `unavailable` and `challenged`, asked once, with
 *   no back-off, since waiting seconds does not lift a challenge.
 */

import type { CollectorFetcher, CollectorResponse } from "./collectionTypes";
import type {
  RobotsCheckContext,
  RobotsGuard,
  RobotsRule,
  RobotsVerdict,
} from "./robotsTypes";

import {
  isBotChallenge,
  rateLimitWait,
  retryAfterMs,
} from "@/lib/http/hostThrottle";
import { readResponseText } from "@/lib/http/responseBody";

export type {
  RobotsCheckContext,
  RobotsGuard,
  RobotsRule,
  RobotsVerdict,
} from "./robotsTypes";

export interface RobotsGroup {
  /** Lower-cased product tokens from the group's User-agent lines. */
  agents: string[];
  rules: RobotsRule[];
}

/** What one origin's robots.txt says, once read. */
type RobotsFile =
  | { kind: "rules"; groups: RobotsGroup[] }
  | { kind: "allow-all" }
  | { kind: "unavailable"; detail: string }
  | { kind: "rate-limited"; retryAfterMs: number | null }
  | { kind: "challenged"; status: number };

/** RFC 9309 asks parsers to read at least 500 KiB. */
export const MAX_ROBOTS_BYTES = 512 * 1024;
const ROBOTS_TIMEOUT_MS = 10_000;
/** RFC 9309: a cached robots.txt SHOULD NOT be used for more than 24 hours. */
const ROBOTS_CACHE_MS = 24 * 60 * 60 * 1000;
/** An unreadable robots.txt is asked again after this long. */
const UNAVAILABLE_CACHE_MS = 10 * 60 * 1000;
/** A robots.txt still answering 429 after the back-offs is asked again after this long. */
const RATE_LIMITED_CACHE_MS = 60 * 1000;

const UNRESERVED = /[A-Za-z0-9\-._~]/u;
const HEX_PAIR = /^[0-9A-Fa-f]{2}$/u;

/**
 * The product token robots.txt groups are matched against: the first
 * `Name/version` product that is not the browser-compatibility `Mozilla`
 * prefix, e.g. `BuffaloProjectsJobsCollector` from
 * `Mozilla/5.0 (compatible; BuffaloProjectsJobsCollector/1.0; +https://…)`.
 */
export function robotsProductToken(userAgent: string): string {
  for (const match of userAgent.matchAll(/([A-Za-z_-]+)\/[^\s;)]*/gu)) {
    const token = match[1];
    if (token && token.toLowerCase() !== "mozilla") {
      return token;
    }
  }
  return /^[A-Za-z_-]+/u.exec(userAgent.trim())?.[0] ?? userAgent.trim();
}

function utf8Escape(char: string): string {
  return Array.from(new TextEncoder().encode(char))
    .map((byte) => `%${byte.toString(16).toUpperCase().padStart(2, "0")}`)
    .join("");
}

/**
 * Brings a path or pattern to one percent-encoded form (RFC 9309 2.2.2):
 * escapes of unreserved characters are decoded, other escapes upper-cased,
 * and characters outside printable ASCII escaped as UTF-8. In a pattern, `*`
 * and a final `$` stay special; in a path they are literal and escaped, so a
 * pattern's `%2A` or `%24` matches them.
 */
function normalizeOctets(value: string, isPattern: boolean): string {
  const chars = Array.from(value);
  let out = "";
  for (let index = 0; index < chars.length; index += 1) {
    const char = chars[index] ?? "";
    if (char === "%") {
      const pair = `${chars[index + 1] ?? ""}${chars[index + 2] ?? ""}`;
      if (HEX_PAIR.test(pair)) {
        const decoded = String.fromCharCode(Number.parseInt(pair, 16));
        out += UNRESERVED.test(decoded) ? decoded : `%${pair.toUpperCase()}`;
        index += 2;
        continue;
      }
      out += "%25";
      continue;
    }
    if (char === "*") {
      out += isPattern ? "*" : "%2A";
      continue;
    }
    if (char === "$") {
      out += isPattern && index === chars.length - 1 ? "$" : "%24";
      continue;
    }
    const code = char.codePointAt(0) ?? 0;
    out +=
      code <= 0x20 || code >= 0x7f || /["<>\\^`{|}]/u.test(char)
        ? utf8Escape(char)
        : char;
  }
  return out;
}

/**
 * Whether `path` starts with `pattern`, where `*` matches any run of
 * characters and a trailing `$` anchors the end. Greedy with single-star
 * backtracking, so a hostile pattern costs at most O(pattern × path).
 */
function patternMatches(pattern: string, path: string): boolean {
  const anchored = pattern.endsWith("$");
  const body = anchored ? pattern.slice(0, -1) : pattern;
  let p = 0;
  let s = 0;
  let star = -1;
  let starS = 0;
  while (s < path.length) {
    if (p === body.length && !anchored) {
      return true;
    }
    if (p < body.length && body[p] === "*") {
      star = p;
      starS = s;
      p += 1;
    } else if (p < body.length && body[p] === path[s]) {
      p += 1;
      s += 1;
    } else if (star >= 0) {
      p = star + 1;
      starS += 1;
      s = starS;
    } else {
      return false;
    }
  }
  while (p < body.length && body[p] === "*") {
    p += 1;
  }
  return p === body.length;
}

/** The groups of a robots.txt body; unknown lines are ignored. */
export function parseRobotsTxt(text: string): RobotsGroup[] {
  const groups: RobotsGroup[] = [];
  let current: RobotsGroup | null = null;
  for (const rawLine of text.replace(/^\uFEFF/u, "").split(/\r\n|\r|\n/u)) {
    const line = rawLine.replace(/#.*$/u, "").trim();
    const colon = line.indexOf(":");
    if (colon <= 0) {
      continue;
    }
    const key = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    if (key === "user-agent") {
      // Consecutive User-agent lines share one group; one after rules starts
      // the next group.
      if (!current || current.rules.length > 0) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      const agent =
        value === "*" ? "*" : (/^[A-Za-z_-]+/u.exec(value)?.[0] ?? "");
      if (agent) {
        current.agents.push(agent.toLowerCase());
      }
    } else if ((key === "allow" || key === "disallow") && current) {
      // An empty Disallow allows everything, which no rule already does.
      if (value) {
        current.rules.push({ directive: key, pattern: value });
      }
    }
  }
  return groups;
}

/** The rules for `token`: every group naming it, else every `*` group. */
function rulesFor(
  groups: readonly RobotsGroup[],
  token: string,
): {
  agent: string;
  rules: RobotsRule[];
} {
  const wanted = token.toLowerCase();
  const named = groups.filter((group) => group.agents.includes(wanted));
  const chosen =
    named.length > 0
      ? named
      : groups.filter((group) => group.agents.includes("*"));
  return {
    agent: named.length > 0 ? token : "*",
    rules: chosen.flatMap((group) => group.rules),
  };
}

function rulePattern(rule: RobotsRule): string {
  const pattern = normalizeOctets(rule.pattern, true);
  return pattern.startsWith("/") || pattern.startsWith("*")
    ? pattern
    : `/${pattern}`;
}

/**
 * The rule that decides `pathAndQuery` for `userAgent`: the matching rule
 * with the longest pattern, Allow winning a tie. Null when none matches.
 */
export function matchRobotsRule(
  groups: readonly RobotsGroup[],
  userAgent: string,
  pathAndQuery: string,
): { rule: RobotsRule | null; agent: string } {
  const { agent, rules } = rulesFor(groups, robotsProductToken(userAgent));
  const path = normalizeOctets(pathAndQuery || "/", false);
  let best: { rule: RobotsRule; length: number } | null = null;
  for (const rule of rules) {
    const pattern = rulePattern(rule);
    if (!patternMatches(pattern, path)) {
      continue;
    }
    if (
      !best ||
      pattern.length > best.length ||
      (pattern.length === best.length && rule.directive === "allow")
    ) {
      best = { rule, length: pattern.length };
    }
  }
  return { rule: best?.rule ?? null, agent };
}

function robotsUrlFor(url: URL): string {
  return `${url.origin}/robots.txt`;
}

export interface RobotsGuardOptions {
  /** How robots.txt is fetched; defaults to the global fetch. */
  fetcher?: CollectorFetcher;
  /** Clock for the cache; defaults to Date.now. */
  now?: () => number;
  /** How a 429 back-off is waited out when the caller holds no throttle. */
  sleep?: (ms: number) => Promise<void>;
  timeoutMs?: number;
}

function defaultRobotsFetcher(
  input: string,
  init?: RequestInit,
): Promise<CollectorResponse> {
  if (typeof globalThis.fetch !== "function") {
    return Promise.reject(new Error("fetch is not available"));
  }
  return globalThis.fetch(input, init);
}

async function readRobotsFile(
  robotsUrl: string,
  userAgent: string,
  fetcher: CollectorFetcher,
  timeoutMs: number,
): Promise<RobotsFile> {
  // One caller's abort must not decide the file for every other caller
  // sharing this read, so only the guard's own timeout applies.
  const timeout = AbortSignal.timeout(timeoutMs);
  let response: CollectorResponse;
  try {
    // Redirects are followed (RFC 9309 asks for at least five hops).
    response = await fetcher(robotsUrl, {
      method: "GET",
      headers: { Accept: "text/plain, */*;q=0.1", "User-Agent": userAgent },
      redirect: "follow",
      signal: timeout,
    });
  } catch (error) {
    return {
      kind: "unavailable",
      detail: timeout.aborted
        ? `timed out after ${timeoutMs}ms`
        : `request failed: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
  if (!response.ok && isBotChallenge(response.headers)) {
    return { kind: "challenged", status: response.status };
  }
  if (response.status >= 400 && response.status < 500) {
    return response.status === 429
      ? {
          kind: "rate-limited",
          retryAfterMs: retryAfterMs(
            response.headers?.get("retry-after"),
            Date.now(),
          ),
        }
      : { kind: "allow-all" };
  }
  if (!response.ok) {
    return { kind: "unavailable", detail: `HTTP ${response.status}` };
  }
  try {
    const text = await readResponseText(
      response,
      MAX_ROBOTS_BYTES,
      (message) => new Error(message),
    );
    return { kind: "rules", groups: parseRobotsTxt(text) };
  } catch (error) {
    return {
      kind: "unavailable",
      detail: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * A robots.txt guard that caches each origin's file per process: a read file
 * (or a 4xx) for 24 hours, an unreadable one for ten minutes, one still
 * rate limited after its back-offs, or challenged, for a minute.
 */
export function createRobotsGuard(
  options: RobotsGuardOptions = {},
): RobotsGuard {
  const fetcher = options.fetcher ?? defaultRobotsFetcher;
  const now = options.now ?? Date.now;
  const timeoutMs = options.timeoutMs ?? ROBOTS_TIMEOUT_MS;
  const sleep =
    options.sleep ??
    ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const cache = new Map<
    string,
    { expiresAt: number; file: Promise<RobotsFile> }
  >();

  function robotsFile(
    target: URL,
    userAgent: string,
    context: RobotsCheckContext,
  ): Promise<RobotsFile> {
    const robotsUrl = robotsUrlFor(target);
    const cached = cache.get(robotsUrl);
    if (cached && cached.expiresAt > now()) {
      return cached.file;
    }
    const readOnce = () =>
      readRobotsFile(robotsUrl, userAgent, fetcher, timeoutMs);
    const attempt = () =>
      context.schedule
        ? context.schedule(target.hostname, readOnce)
        : readOnce();
    const read = async () => {
      let result = await attempt();
      // One more try before a host is shut out for ten minutes: a single
      // slow or dropped robots.txt read should not fail a whole source.
      if (result.kind === "unavailable") {
        result = await attempt();
      }
      for (let waits = 0; result.kind === "rate-limited"; waits += 1) {
        const wait = rateLimitWait(waits, result.retryAfterMs);
        if (wait === null) {
          break;
        }
        const paused = context.pause?.(target.hostname, wait);
        if (paused === false) {
          break;
        }
        // A held throttle group makes the next scheduled read wait.
        if (paused === undefined || !context.schedule) {
          await sleep(wait);
        }
        result = await attempt();
      }
      return result;
    };
    const file = read();
    const entry = { expiresAt: Number.POSITIVE_INFINITY, file };
    cache.set(robotsUrl, entry);
    void file.then((result) => {
      entry.expiresAt =
        now() +
        (result.kind === "unavailable"
          ? UNAVAILABLE_CACHE_MS
          : result.kind === "rate-limited" || result.kind === "challenged"
            ? RATE_LIMITED_CACHE_MS
            : ROBOTS_CACHE_MS);
    });
    return file;
  }

  return {
    async check(url, userAgent, context = {}) {
      const target = new URL(url);
      if (target.pathname === "/robots.txt") {
        return { allowed: true, rule: null };
      }
      const robotsUrl = robotsUrlFor(target);
      const file = await robotsFile(target, userAgent, context);
      if (file.kind === "allow-all") {
        return { allowed: true, rule: null };
      }
      if (file.kind === "unavailable") {
        return {
          allowed: false,
          reason: "unavailable",
          robotsUrl,
          detail: file.detail,
        };
      }
      if (file.kind === "rate-limited") {
        return {
          allowed: false,
          reason: "unavailable",
          robotsUrl,
          detail: "HTTP 429",
          httpStatus: 429,
          retryAfterMs: file.retryAfterMs,
        };
      }
      if (file.kind === "challenged") {
        return {
          allowed: false,
          reason: "unavailable",
          robotsUrl,
          detail: `HTTP ${file.status}, a Cloudflare bot challenge`,
          httpStatus: file.status,
          challenged: true,
        };
      }
      const { rule, agent } = matchRobotsRule(
        file.groups,
        userAgent,
        `${target.pathname}${target.search}`,
      );
      return rule?.directive === "disallow"
        ? { allowed: false, reason: "disallowed", robotsUrl, rule, agent }
        : { allowed: true, rule };
    },
  };
}

/** Allows every request; for unit tests that inject their own fetcher. */
export const allowAllRobots: RobotsGuard = {
  check: () => Promise.resolve({ allowed: true, rule: null }),
};

const globalGuard = createRobotsGuard();
const guardsByFetcher = new WeakMap<CollectorFetcher, RobotsGuard>();
let override: RobotsGuard | null = null;

/**
 * The guard a request uses unless it names its own. robots.txt is read
 * through the same fetcher as the request, so a route that reads
 * user-supplied URLs through a public-address-only fetcher reads their
 * robots.txt through it too; each fetcher keeps its own cache.
 */
export function defaultRobotsGuard(fetcher?: CollectorFetcher): RobotsGuard {
  if (override) {
    return override;
  }
  if (!fetcher) {
    return globalGuard;
  }
  let guard = guardsByFetcher.get(fetcher);
  if (!guard) {
    guard = createRobotsGuard({ fetcher });
    guardsByFetcher.set(fetcher, guard);
  }
  return guard;
}

/** Replace the process-wide guard (null restores it); return the previous override. */
export function setDefaultRobotsGuard(
  guard: RobotsGuard | null,
): RobotsGuard | null {
  const previous = override;
  override = guard;
  return previous;
}

/** The sentence a blocked request fails with, naming the host and rule. */
export function robotsRefusalMessage(
  url: string,
  userAgent: string,
  verdict: Exclude<RobotsVerdict, { allowed: true }>,
): string {
  const target = new URL(url);
  if (verdict.reason === "unavailable") {
    return `robots.txt on ${target.host} could not be read (${verdict.detail}); not fetching ${target.pathname} until it answers`;
  }
  return `robots.txt on ${target.host} disallows ${target.pathname}${target.search} for ${robotsProductToken(userAgent)} (User-agent: ${verdict.agent}, Disallow: ${verdict.rule.pattern})`;
}
