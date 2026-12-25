// Server-side fetch for user-supplied URLs. Every hop is checked against
// private, loopback, link-local, and metadata addresses, then connected to
// the exact address that was checked, so DNS cannot rebind in between.

import { lookup } from "node:dns/promises";

import {
  hostnameOf,
  isPublicAddress,
  isPublicHost,
  literalFamily,
} from "./publicAddress";

import {
  fetchPinnedHttp,
  type ResolvedPublicAddress,
} from "@/lib/http/pinnedHttpFetch";

const MAX_REDIRECTS = 5;
const DNS_LOOKUP_TIMEOUT_MS = 1_000;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

/**
 * Only the standard web ports. A user-supplied URL must not turn this server
 * into a port scanner or reach non-HTTP services (SMTP, Redis, admin ports)
 * on otherwise public hosts. URL normalizes a scheme's default port to "".
 */
const ALLOWED_PORTS = new Set(["", "80", "443"]);

/**
 * URL parsing alone is not enough for server-side fetches: URL accepts many
 * alternate spellings of private IPs, and a public page can redirect into an
 * internal address. Keep this policy synchronous and apply it to every hop.
 */
export function isSafeRemoteUrl(url: URL): boolean {
  if (
    (url.protocol !== "http:" && url.protocol !== "https:") ||
    url.username ||
    url.password ||
    !ALLOWED_PORTS.has(url.port)
  ) {
    return false;
  }

  return isPublicHost(hostnameOf(url));
}

/** Every address a hostname resolves to; the system resolver unless a test supplies one. */
export type AddressLookup = (
  hostname: string,
) => Promise<ReadonlyArray<{ address: string; family: number }>>;

const systemLookup: AddressLookup = (hostname) =>
  lookup(hostname, { all: true, verbatim: true });

/** Resolve and validate the exact address that the HTTP connection will use. */
export async function resolvePublicAddresses(
  url: URL,
  lookupAddresses: AddressLookup = systemLookup,
): Promise<ResolvedPublicAddress[] | null> {
  const hostname = hostnameOf(url);
  const family = literalFamily(hostname);
  if (family) {
    return isPublicAddress(hostname) ? [{ address: hostname, family }] : null;
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), DNS_LOOKUP_TIMEOUT_MS);
  });

  try {
    const addresses = await Promise.race([lookupAddresses(hostname), timeout]);
    if (!addresses || addresses.length === 0) {
      return null;
    }
    if (!addresses.every(({ address }) => isPublicAddress(address))) {
      return null;
    }
    return addresses.flatMap(({ address, family }) =>
      family === 4 || family === 6 ? [{ address, family }] : [],
    );
  } catch {
    return null;
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

const CREDENTIAL_HEADERS = [
  "authorization",
  "cookie",
  "proxy-authorization",
] as const;

function headersForRedirect(
  headers: HeadersInit | undefined,
  from: URL,
  to: URL,
): Headers {
  const next = new Headers(headers);
  if (from.origin !== to.origin) {
    for (const name of CREDENTIAL_HEADERS) {
      next.delete(name);
    }
  }
  return next;
}

/** The network a read goes over; the real one unless a test supplies one. */
export interface PublicNetwork {
  readonly lookupAddresses?: AddressLookup;
  readonly connect?: typeof fetchPinnedHttp;
}

/**
 * `allowHop` adds the caller's own rule to every address, the first and each
 * redirect, once it is known to be public; false ends the read. What a POST
 * carries, always text, goes to the address given and nowhere else, so its redirect is the
 * answer and is never followed.
 */
export async function fetchPublic(
  rawUrl: string,
  init: RequestInit,
  options: PublicNetwork & {
    /** What a POST carries; `init.body` is never sent. */
    readonly body?: string;
    readonly allowHop?: (url: URL) => boolean | Promise<boolean>;
  } = {},
): Promise<Response | null> {
  const connect = options.connect ?? fetchPinnedHttp;
  let current: URL;
  try {
    current = new URL(rawUrl);
  } catch {
    return null;
  }

  let requestInit = init;
  for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects += 1) {
    if (!isSafeRemoteUrl(current)) {
      return null;
    }
    const addresses = await resolvePublicAddresses(
      current,
      options.lookupAddresses,
    );
    const resolvedAddress = addresses?.[0];
    if (!resolvedAddress) {
      return null;
    }
    if (options.allowHop && !(await options.allowHop(current))) {
      return null;
    }

    let response: Response;
    try {
      response = await connect(current.toString(), {
        ...requestInit,
        body: options.body,
        redirect: "manual",
        resolvedAddress,
      });
    } catch {
      return null;
    }

    if (!REDIRECT_STATUSES.has(response.status) || init.method === "POST") {
      return response;
    }

    const location = response.headers?.get("location");
    if (!location || redirects >= MAX_REDIRECTS) {
      return location ? null : response;
    }

    try {
      const next = new URL(location, current);
      requestInit = {
        ...requestInit,
        headers: headersForRedirect(requestInit.headers, current, next),
      };
      current = next;
    } catch {
      return null;
    }
  }

  return null;
}
