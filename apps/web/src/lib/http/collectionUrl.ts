/**
 * Synchronous URL policy for job links. This deliberately does not resolve
 * hostnames: DNS is both a network side effect and not a stable safety proof.
 */

import { hostnameOf, isPublicHost } from "./publicAddress";

export type AllowedHostRelation = "exact" | "subdomain";

export interface UrlSafetyOptions {
  /** Resolve relative links against this already-public HTTPS URL. */
  baseUrl?: string | URL;
  /** Restrict the resulting hostname to these exact hosts or their subdomains. */
  allowedHosts?: readonly string[];
  allowedHostRelation?: AllowedHostRelation;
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
    return hostnameOf(candidate);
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

  const hostname = hostnameOf(url);
  if (!isPublicHost(hostname) || !hostAllowed(hostname, options)) {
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

/** `normalizeSafeUrl` with its host rule given in place. */
export function safeUrl(
  value: string | null | undefined,
  baseUrl?: string,
  allowedHosts?: readonly string[],
  allowedHostRelation?: "exact" | "subdomain",
): string | null {
  const options: UrlSafetyOptions = {};
  if (baseUrl !== undefined) {
    options.baseUrl = baseUrl;
  }
  if (allowedHosts !== undefined) {
    options.allowedHosts = allowedHosts;
    options.allowedHostRelation = allowedHostRelation ?? "exact";
  }
  return normalizeSafeUrl(value, options);
}
