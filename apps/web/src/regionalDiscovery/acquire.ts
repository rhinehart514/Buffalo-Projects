import { isIP } from "node:net";

import { createRobotsGuard, MAX_ROBOTS_BYTES } from "../jobs/collectors/robots";
import type { RobotsGuard } from "../jobs/collectors/robotsTypes";

import { fetchPinnedHttp } from "@/lib/http/pinnedHttpFetch";
import {
  isSafeRemoteUrl,
  resolvePublicAddresses,
} from "@/lib/http/publicFetch";

export interface AcquisitionResult {
  url: string;
  status: "ok" | "not-modified" | "blocked" | "failed";
  body?: string;
  contentType?: string;
  observedAt: string;
  httpStatus?: number;
  bytes: number;
  durationMs: number;
  reason?: string;
  etag?: string;
  lastModified?: string;
  requests: number;
}

export interface AcquisitionOptions {
  etag?: string;
  lastModified?: string;
  timeoutMs?: number;
  maxBytes?: number;
  /** Trusted test/transport injection. DNS validation still runs before it. */
  fetchImpl?: typeof fetch;
  /** Trusted dependency port; returned addresses still pass the public-IP policy. */
  resolveAddresses?: typeof resolvePublicAddresses;
}

export const DISCOVERY_USER_AGENT =
  "BuffaloProjectsDiscovery/1.0 (+https://buffaloprojects.com/data)";
const REDIRECTS = new Set([301, 302, 303, 307, 308]);

class AccessBlocked extends Error {}

interface CachedRobots {
  guard: RobotsGuard;
  expiresAt: number;
}
const defaultRobotsCache = new Map<string, CachedRobots>();
// Isolate trusted injected transports from both the live cache and each other.
const injectedRobotsCaches = new WeakMap<
  typeof fetch,
  Map<string, CachedRobots>
>();
const ROBOTS_CACHE_LIMIT = 1024;
function robotsCacheFor(fetchImpl?: typeof fetch): Map<string, CachedRobots> {
  if (!fetchImpl) {
    return defaultRobotsCache;
  }
  let cache = injectedRobotsCaches.get(fetchImpl);
  if (!cache) {
    cache = new Map();
    injectedRobotsCaches.set(fetchImpl, cache);
  }
  return cache;
}

/** Read-only acquisition with the existing RFC9309 policy and pinned DNS safety.
 * An error never returns a partial document as an accepted observation.
 * Byte accounting includes robots and redirect bodies that were read. Request
 * accounting includes every HTTP attempt, including failed attempts and robots.
 */
export async function acquireSource(
  rawUrl: string,
  options: AcquisitionOptions = {},
): Promise<AcquisitionResult> {
  const started = Date.now();
  const signal = AbortSignal.timeout(
    Math.min(120_000, Math.max(1, options.timeoutMs ?? 20_000)),
  );
  const maxBytes = Math.min(
    20_000_000,
    Math.max(1, options.maxBytes ?? 2_000_000),
  );
  let requests = 0;
  let bytes = 0;
  let finalUrl = rawUrl;
  let httpStatus: number | undefined;
  const finish = (
    result: Partial<AcquisitionResult> & Pick<AcquisitionResult, "status">,
  ): AcquisitionResult => ({
    url: finalUrl,
    observedAt: new Date().toISOString(),
    requests,
    bytes,
    durationMs: Date.now() - started,
    httpStatus,
    ...result,
  });

  async function boundedResponse(
    response: Response,
    limit: number,
  ): Promise<Response> {
    // Never silently parse compressed bytes as a plain-text source document.
    const encoding = response.headers.get("content-encoding");
    if (!options.fetchImpl && encoding && encoding !== "identity") {
      await response.body?.cancel();
      throw new Error(`Unsupported response encoding: ${encoding}`);
    }
    const reader = response.body?.getReader();
    if (!reader) {
      return response;
    }
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      while (true) {
        const part = await reader.read();
        if (part.done) {
          break;
        }
        size += part.value.byteLength;
        bytes += part.value.byteLength;
        if (size > limit) {
          throw new Error(`Response exceeds ${limit} bytes`);
        }
        chunks.push(part.value);
      }
    } catch (error) {
      await reader.cancel().catch(() => undefined);
      throw error;
    }
    const data = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      data.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return new Response(data, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
    });
  }

  async function oneHop(
    url: URL,
    headers: Headers,
    limit: number,
  ): Promise<Response> {
    if (!isSafeRemoteUrl(url)) {
      throw new AccessBlocked("Non-public or unsupported URL");
    }
    signal.throwIfAborted();
    const addresses = await (
      options.resolveAddresses ?? resolvePublicAddresses
    )(url);
    const allPublic =
      addresses?.length &&
      addresses.every(({ address, family }) => {
        const version = isIP(address);
        return (
          version === family &&
          isSafeRemoteUrl(
            new URL(`https://${version === 6 ? `[${address}]` : address}/`),
          )
        );
      });
    const resolvedAddress = allPublic ? addresses?.[0] : undefined;
    if (!resolvedAddress) {
      throw new AccessBlocked(
        "DNS did not resolve exclusively to public addresses",
      );
    }
    signal.throwIfAborted();
    requests += 1;
    const init = {
      method: "GET",
      headers,
      redirect: "manual" as const,
      signal,
    };
    const response = options.fetchImpl
      ? await options.fetchImpl(url.href, init)
      : await fetchPinnedHttp(url.href, { ...init, resolvedAddress });
    return boundedResponse(response, limit);
  }

  const headers = new Headers({
    "user-agent": DISCOVERY_USER_AGENT,
    accept:
      "application/ld+json, application/json, application/xml, text/xml, text/html, text/plain;q=0.9, */*;q=0.1",
    "accept-encoding": "identity",
  });
  if (options.etag) {
    headers.set("if-none-match", options.etag);
  }
  if (options.lastModified) {
    headers.set("if-modified-since", options.lastModified);
  }

  // Robots itself follows at most five safe redirects; every destination uses
  // publicFetch's shared URL/DNS policy and the exact approved socket address.
  const robots = createRobotsGuard({
    fetcher: async (raw, init) => {
      let current = new URL(raw);
      for (let hop = 0; hop <= 5; hop += 1) {
        const response = await oneHop(
          current,
          new Headers(init?.headers),
          MAX_ROBOTS_BYTES,
        );
        if (!REDIRECTS.has(response.status)) {
          return response;
        }
        const location = response.headers.get("location");
        if (!location || hop === 5) {
          throw new Error("Invalid or excessive robots redirect");
        }
        current = new URL(location, current);
      }
      throw new Error("Excessive robots redirects");
    },
  });

  const robotsCache = robotsCacheFor(options.fetchImpl);
  async function checkRobots(url: URL) {
    // The existing guard exempts robots.txt itself without loading a policy.
    // Do not cache an empty guard whose callback belongs to this acquisition.
    if (url.pathname === "/robots.txt") {
      return robots.check(url.href, DISCOVERY_USER_AGENT);
    }
    const cached = robotsCache.get(url.origin);
    if (cached && cached.expiresAt > Date.now()) {
      // The outer expiry starts before this guard's first network read. It is
      // deliberately earlier than the guard's own expiry, so an old callback
      // can never issue a request using a previous acquisition's abort signal
      // or accounting counters. Pending reads are not shared across callers.
      return cached.guard.check(url.href, DISCOVERY_USER_AGENT);
    }
    robotsCache.delete(url.origin);
    const verdict = await robots.check(url.href, DISCOVERY_USER_AGENT);
    const ttl =
      !verdict.allowed && verdict.reason === "unavailable"
        ? 10 * 60_000
        : 24 * 60 * 60_000;
    if (robotsCache.size >= ROBOTS_CACHE_LIMIT) {
      const oldest = robotsCache.keys().next().value;
      if (oldest) {
        robotsCache.delete(oldest);
      }
    }
    robotsCache.set(url.origin, { guard: robots, expiresAt: started + ttl });
    return verdict;
  }

  const acquire = async () => {
    let current = new URL(rawUrl);
    for (let hop = 0; hop <= 5; hop += 1) {
      finalUrl = current.href;
      if (!isSafeRemoteUrl(current)) {
        throw new AccessBlocked("Non-public or unsupported URL");
      }
      const verdict = await checkRobots(current);
      if (!verdict.allowed) {
        throw new AccessBlocked(`robots_${verdict.reason}`);
      }
      const response = await oneHop(current, headers, maxBytes);
      httpStatus = response.status;
      if (REDIRECTS.has(response.status)) {
        const location = response.headers.get("location");
        if (!location || hop === 5) {
          throw new Error("Invalid or excessive source redirect");
        }
        const next = new URL(location, current);
        if (next.origin !== current.origin) {
          headers.delete("if-none-match");
          headers.delete("if-modified-since");
        }
        current = next;
        continue;
      }
      const metadata = {
        contentType:
          response.headers.get("content-type") ?? "application/octet-stream",
        etag: response.headers.get("etag") ?? undefined,
        lastModified: response.headers.get("last-modified") ?? undefined,
      };
      if (response.status === 304) {
        return finish({ status: "not-modified", ...metadata });
      }
      if (!response.ok) {
        return finish({ status: "failed", reason: `HTTP ${response.status}` });
      }
      return finish({ status: "ok", body: await response.text(), ...metadata });
    }
    throw new Error("Excessive source redirects");
  };

  let abortListener: (() => void) | undefined;
  try {
    // Includes DNS, robot retries and streamed bodies in one source deadline.
    return await Promise.race([
      acquire(),
      new Promise<never>((_, reject) => {
        abortListener = () =>
          reject(new Error("Acquisition deadline exceeded"));
        signal.addEventListener("abort", abortListener, { once: true });
        if (signal.aborted) {
          abortListener();
        }
      }),
    ]);
  } catch (error) {
    return finish({
      status: error instanceof AccessBlocked ? "blocked" : "failed",
      reason: error instanceof Error ? error.message : String(error),
    });
  } finally {
    if (abortListener) {
      signal.removeEventListener("abort", abortListener);
    }
  }
}
