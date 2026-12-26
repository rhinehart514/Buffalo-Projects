import { Resolver } from "node:dns/promises";
import { brotliDecompressSync, gunzipSync, inflateSync } from "node:zlib";

import { DEFAULT_USER_AGENT } from "@/lib/http/collectionTypes";
import {
  hostLimit,
  isBotChallenge,
  throttleGroup,
} from "@/lib/http/hostThrottle";
import { fetchPinnedHttp } from "@/lib/http/pinnedHttpFetch";
import { isPublicAddress } from "@/lib/http/publicAddress";
import { isSafeRemoteUrl } from "@/lib/http/publicFetch";
import {
  createRobotsGuard,
  robotsRefusalMessage,
  type RobotsVerdict,
} from "@/lib/http/robots";

/**
 * The finder's reads: our collector's name, robots.txt checked before every
 * request and every redirect hop, public addresses only, one request at a
 * time per host, and a host that answers with a bot challenge is left alone.
 */
// The User-Agent every collector sends, so what the finder can read, a
// collector can.
export const FINDER_USER_AGENT = DEFAULT_USER_AGENT;

const MAX_BYTES = 3_000_000;
const MAX_REDIRECTS = 5;
const MIN_HOST_GAP_MS = 1_000;

export type FetchFailure = "robots" | "challenge" | "http" | "unreachable";

export type Fetched =
  | { ok: true; url: string; html: string }
  | { ok: false; why: FetchFailure; url: string; detail: string };

export interface FinderWeb {
  get(url: string): Promise<Fetched>;
  /** The robots verdict alone, for a URL a collector would request. */
  allowed(url: string): Promise<RobotsVerdict>;
  /** True when the name has a public address. */
  resolves(host: string): Promise<boolean>;
}

/** A page served only to a browser: never worked around. */
export function isChallengePage(status: number, body: string): boolean {
  const head = body.slice(0, 20_000);
  if (/sgcaptcha|\/\.well-known\/captcha/iu.test(head) && status === 202) {
    return true;
  }
  if (![403, 429, 503].includes(status)) {
    return /<title>\s*(?:Just a moment|Attention Required)|_Incapsula_Resource/iu.test(
      head,
    );
  }
  return /just a moment|cf-chl|captcha|incapsula|access denied|are you a human|bot detection/iu.test(
    head,
  );
}

function decoded(bytes: Buffer, encoding: string): Buffer {
  if (/gzip/iu.test(encoding)) {
    return gunzipSync(bytes);
  }
  if (/\bbr\b/iu.test(encoding)) {
    return brotliDecompressSync(bytes);
  }
  return /deflate/iu.test(encoding) ? inflateSync(bytes) : bytes;
}

interface RawAnswer {
  url: string;
  response: Response;
}

export function createFinderWeb(): FinderWeb {
  const resolver = new Resolver({ timeout: 3_000, tries: 2 });
  // A home provider's resolver starts answering "no such address" for sites
  // that exist after some thousands of lookups, and then for everyone on it.
  resolver.setServers(["1.1.1.1", "8.8.8.8"]);
  const addresses = new Map<string, Promise<string | null>>();
  const queues = new Map<string, Promise<void>>();
  const challenged = new Set<string>();

  const address = (host: string): Promise<string | null> => {
    let found = addresses.get(host);
    if (!found) {
      found = resolver
        .resolve4(host)
        .then((list) => (list.every(isPublicAddress) ? list[0]! : null))
        .catch(() => null);
      addresses.set(host, found);
    }
    return found;
  };

  /** Runs `task` when the host's earlier requests are done, a gap apart. */
  function queued<T>(host: string, task: () => Promise<T>): Promise<T> {
    const group = throttleGroup(host);
    const result = (queues.get(group) ?? Promise.resolve()).then(task);
    const gap = Math.max(MIN_HOST_GAP_MS, hostLimit(group).minIntervalMs);
    queues.set(
      group,
      result
        .catch(() => undefined)
        .then(() => new Promise((done) => setTimeout(done, gap))),
    );
    return result;
  }

  /** One request, no redirect followed. */
  async function send(url: URL): Promise<Response> {
    if (!isSafeRemoteUrl(url)) {
      throw new Error("not a public web address");
    }
    const ip = await address(url.hostname);
    if (!ip) {
      throw new Error("no public address");
    }
    return queued(url.hostname, async () => {
      const response = await fetchPinnedHttp(url.toString(), {
        resolvedAddress: { address: ip, family: 4 },
        redirect: "manual",
        headers: {
          "User-Agent": FINDER_USER_AGENT,
          Accept: "text/html,application/xhtml+xml,*/*;q=0.8",
          "Accept-Language": "en-US,en;q=0.8",
        },
        signal: AbortSignal.timeout(12_000),
      });
      // The body is read here so the host's queue covers the whole request.
      const length = Number(response.headers.get("content-length") ?? 0);
      const empty = [101, 204, 205, 304].includes(response.status);
      if (empty || length > MAX_BYTES) {
        await response.body?.cancel();
        return new Response(null, {
          status: response.status === 101 ? 502 : response.status,
          headers: response.headers,
        });
      }
      const bytes = decoded(
        Buffer.from(await response.arrayBuffer()),
        response.headers.get("content-encoding") ?? "",
      );
      return new Response(new Uint8Array(bytes.subarray(0, MAX_BYTES)), {
        status: response.status,
        headers: response.headers,
      });
    });
  }

  async function follow(
    start: string,
    beforeHop?: (url: URL) => Promise<void>,
  ): Promise<RawAnswer> {
    let url = new URL(start);
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      await beforeHop?.(url);
      const response = await send(url);
      const location = response.headers.get("location");
      if (response.status < 300 || response.status >= 400 || !location) {
        return { url: url.toString(), response };
      }
      url = new URL(location, url);
    }
    throw new Error(`more than ${MAX_REDIRECTS} redirects`);
  }

  const robots = createRobotsGuard({
    fetcher: async (input) => (await follow(input)).response,
  });
  const allowed = (url: string) => robots.check(url, FINDER_USER_AGENT);

  class Refusal extends Error {
    constructor(
      readonly why: FetchFailure,
      readonly url: string,
      detail: string,
    ) {
      super(detail);
    }
  }

  async function get(start: string): Promise<Fetched> {
    try {
      const { url, response } = await follow(start, async (hop) => {
        if (challenged.has(hop.hostname)) {
          throw new Refusal(
            "challenge",
            hop.toString(),
            "host answered with a bot challenge",
          );
        }
        const verdict = await allowed(hop.toString());
        if (!verdict.allowed) {
          const why =
            verdict.reason === "disallowed"
              ? "robots"
              : verdict.challenged
                ? "challenge"
                : "unreachable";
          throw new Refusal(
            why,
            hop.toString(),
            robotsRefusalMessage(hop.toString(), FINDER_USER_AGENT, verdict),
          );
        }
      });
      const body = await response.text();
      if (
        isBotChallenge(response.headers) ||
        isChallengePage(response.status, body)
      ) {
        challenged.add(new URL(url).hostname);
        return {
          ok: false,
          why: "challenge",
          url,
          detail: `HTTP ${response.status} bot challenge`,
        };
      }
      if (!response.ok) {
        return {
          ok: false,
          why: [401, 403, 429].includes(response.status) ? "challenge" : "http",
          url,
          detail: `HTTP ${response.status}`,
        };
      }
      return { ok: true, url, html: body };
    } catch (error) {
      if (error instanceof Refusal) {
        return {
          ok: false,
          why: error.why,
          url: error.url,
          detail: error.message,
        };
      }
      return {
        ok: false,
        why: "unreachable",
        url: start,
        detail: error instanceof Error ? error.message : String(error),
      };
    }
  }

  return {
    get,
    allowed,
    resolves: async (host) => (await address(host)) !== null,
  };
}
