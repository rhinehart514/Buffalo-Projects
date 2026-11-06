/**
 * Synchronous URL policy for job links. This deliberately does not resolve
 * hostnames: DNS is both a network side effect and not a stable safety proof.
 */

import { isBlockedIPv4, parseIPv4, parseIPv6 } from "./ipAddress.mjs";

export type AllowedHostRelation = "exact" | "subdomain";

export interface UrlSafetyOptions {
  /** Resolve relative links against this already-public HTTPS URL. */
  baseUrl?: string | URL;
  /** Restrict the resulting hostname to these exact hosts or their subdomains. */
  allowedHosts?: readonly string[];
  allowedHostRelation?: AllowedHostRelation;
}

function disallowedIPv6(words: readonly number[]): boolean {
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
  const documentation = first === 0x2001 && words[1] === 0x0db8;

  if (
    allZero ||
    loopback ||
    linkLocal ||
    uniqueLocal ||
    multicast ||
    documentation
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
  const hostname = url.hostname.toLowerCase();
  if (hostname.startsWith("[") && hostname.endsWith("]")) {
    return hostname.slice(1, -1);
  }
  return hostname.replace(/\.+$/, "");
}

function disallowedHostname(hostname: string): boolean {
  if (
    !hostname ||
    hostname === "localhost" ||
    hostname.endsWith(".localhost")
  ) {
    return true;
  }

  const ipv4 = parseIPv4(hostname);
  if (ipv4) {
    return isBlockedIPv4(ipv4);
  }

  if (/^(?:\d+\.)+\d+$/.test(hostname)) {
    return true;
  }

  if (hostname.includes(":")) {
    return disallowedIPv6(parseIPv6(hostname) ?? []);
  }

  return false;
}

function normalizeAllowedHost(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed || /[*\s/@?#]/.test(trimmed)) {
    return null;
  }

  try {
    const candidate = trimmed.includes("://")
      ? new URL(trimmed)
      : new URL(`https://${trimmed}`);
    if (
      candidate.username ||
      candidate.password ||
      candidate.pathname !== "/"
    ) {
      return null;
    }
    return normalizedHostname(candidate);
  } catch {
    return null;
  }
}

function hostAllowed(hostname: string, options: UrlSafetyOptions): boolean {
  if (options.allowedHosts === undefined) {
    return true;
  }
  const relation = options.allowedHostRelation ?? "exact";
  if (relation !== "exact" && relation !== "subdomain") {
    return false;
  }

  const allowedHosts = options.allowedHosts
    .map(normalizeAllowedHost)
    .filter((host): host is string => host !== null);
  if (allowedHosts.length !== options.allowedHosts.length) {
    return false;
  }

  return allowedHosts.some((allowedHost) =>
    relation === "exact"
      ? hostname === allowedHost
      : hostname === allowedHost || hostname.endsWith(`.${allowedHost}`),
  );
}

function validParsedUrl(url: URL, options: UrlSafetyOptions): boolean {
  if (url.protocol !== "https:" || url.username || url.password) {
    return false;
  }
  if (url.port === "0") {
    return false;
  }

  const hostname = normalizedHostname(url);
  if (disallowedHostname(hostname) || !hostAllowed(hostname, options)) {
    return false;
  }

  if (!hostname.includes(":")) {
    url.hostname = hostname;
  }
  url.hash = "";
  return true;
}

function parseBaseUrl(value: string | URL): URL | null {
  try {
    const base = new URL(value.toString());
    return validParsedUrl(base, {}) ? base : null;
  } catch {
    return null;
  }
}

/** Return a normalized public HTTPS URL, or null when the link is unsafe. */
export function normalizeSafeUrl(
  value: unknown,
  options: UrlSafetyOptions = {},
): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const raw = value.trim();
  if (!raw || /\s/.test(raw)) {
    return null;
  }

  const base =
    options.baseUrl === undefined ? null : parseBaseUrl(options.baseUrl);
  if (options.baseUrl !== undefined && !base) {
    return null;
  }

  try {
    const parsed = new URL(raw, base ?? undefined);
    return validParsedUrl(parsed, options) ? parsed.toString() : null;
  } catch {
    return null;
  }
}

/** Predicate companion for callers that do not need the normalized string. */
export function isSafeUrl(
  value: unknown,
  options: UrlSafetyOptions = {},
): boolean {
  return normalizeSafeUrl(value, options) !== null;
}
