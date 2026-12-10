// Server-side fetch for user-supplied URLs. Every hop is checked against
// private, loopback, link-local, and metadata addresses, then connected to
// the exact address that was checked, so DNS cannot rebind in between.

import { lookup } from "node:dns/promises";

import { isBlockedIPv4, parseIPv4, parseIPv6 } from "./ipAddress.mjs";

import {
  fetchPinnedHttp,
  type ResolvedPublicAddress,
} from "@/lib/http/pinnedHttpFetch";

const MAX_REDIRECTS = 5;
const DNS_LOOKUP_TIMEOUT_MS = 1_000;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

function isBlockedIPv6(words: readonly number[]): boolean {
  if (words.length !== 8) {
    return true;
  }

  const first = words[0] ?? 0;
  const allZero = words.every((word) => word === 0);
  const last = words[7] ?? 0;
  const loopback = allZero && last === 1;
  const linkLocal = (first & 0xffc0) === 0xfe80;
  const uniqueLocal = (first & 0xfe00) === 0xfc00;
  const multicast = (first & 0xff00) === 0xff00;
  const second = words[1] ?? 0;
  const documentation = first === 0x2001 && second === 0x0db8;
  // Deprecated site-local (fec0::/10) is still routed internally by some hosts.
  const siteLocal = (first & 0xffc0) === 0xfec0;
  // Discard-only prefix (100::/64).
  const discard =
    first === 0x0100 && words.slice(1, 4).every((word) => word === 0);
  // Translation and tunnel prefixes embed an IPv4 address that a gateway will
  // reach on our behalf, including private and metadata ones: NAT64
  // (64:ff9b::/96 and local-use 64:ff9b:1::/48), 6to4 (2002::/16), and
  // Teredo (2001::/32). Public sites do not need them.
  const nat64 = first === 0x0064 && second === 0xff9b;
  const sixToFour = first === 0x2002;
  const teredo = first === 0x2001 && second === 0x0000;

  if (
    allZero ||
    loopback ||
    linkLocal ||
    uniqueLocal ||
    multicast ||
    documentation ||
    siteLocal ||
    discard ||
    nat64 ||
    sixToFour ||
    teredo
  ) {
    return true;
  }

  const mappedIPv4 =
    words.slice(0, 5).every((word) => word === 0) && words[5] === 0xffff;
  const compatibleIPv4 = words.slice(0, 6).every((word) => word === 0);
  if (mappedIPv4 || compatibleIPv4) {
    const octets = [
      (words[6] ?? 0) >> 8,
      (words[6] ?? 0) & 0xff,
      (words[7] ?? 0) >> 8,
      (words[7] ?? 0) & 0xff,
    ];
    return compatibleIPv4 || isBlockedIPv4(octets);
  }

  return false;
}

function normalizedHostname(url: URL): string {
  const hostname = url.hostname.toLowerCase().replace(/\.+$/, "");
  return hostname.startsWith("[") && hostname.endsWith("]")
    ? hostname.slice(1, -1)
    : hostname;
}

function isBlockedHostname(hostname: string): boolean {
  return (
    !hostname ||
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    hostname === "metadata" ||
    hostname === "metadata.google.com" ||
    hostname === "metadata.google.internal" ||
    hostname === "instance-data.ec2.internal"
  );
}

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

  const hostname = normalizedHostname(url);
  if (isBlockedHostname(hostname)) {
    return false;
  }

  const ipv4 = parseIPv4(hostname);
  if (ipv4) {
    return !isBlockedIPv4(ipv4);
  }
  if (/^(?:\d+\.)+\d+$/.test(hostname)) {
    // A numeric hostname that did not normalize to four valid octets is not
    // a public DNS name; reject alternate integer/short forms defensively.
    return false;
  }
  if (hostname.includes(":")) {
    return !isBlockedIPv6(parseIPv6(hostname) ?? []);
  }
  return true;
}

function isSafeResolvedAddress(address: string): boolean {
  const ipv4 = parseIPv4(address);
  if (ipv4) {
    return !isBlockedIPv4(ipv4);
  }
  if (address.includes(":")) {
    return !isBlockedIPv6(parseIPv6(address) ?? []);
  }
  return false;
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
  const hostname = normalizedHostname(url);
  // Literal IPs have already been fully classified by isSafeRemoteUrl.
  if (parseIPv4(hostname)) {
    return [{ address: hostname, family: 4 }];
  }
  if (hostname.includes(":")) {
    return [{ address: hostname, family: 6 }];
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
    if (!addresses.every(({ address }) => isSafeResolvedAddress(address))) {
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

export async function fetchPublic(
  rawUrl: string,
  init: RequestInit,
): Promise<Response | null> {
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
    const addresses = await resolvePublicAddresses(current);
    const resolvedAddress = addresses?.[0];
    if (!resolvedAddress) {
      return null;
    }

    let response: Response;
    try {
      response = await fetchPinnedHttp(current.toString(), {
        ...requestInit,
        redirect: "manual",
        resolvedAddress,
      });
    } catch {
      return null;
    }

    if (!REDIRECT_STATUSES.has(response.status)) {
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
