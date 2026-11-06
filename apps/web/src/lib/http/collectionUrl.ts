/**
 * Synchronous URL policy for job links. This deliberately does not resolve
 * hostnames: DNS is both a network side effect and not a stable safety proof.
 */

export type AllowedHostRelation = "exact" | "subdomain";

export interface UrlSafetyOptions {
  /** Resolve relative links against this already-public HTTPS URL. */
  baseUrl?: string | URL;
  /** Restrict the resulting hostname to these exact hosts or their subdomains. */
  allowedHosts?: readonly string[];
  allowedHostRelation?: AllowedHostRelation;
}

function parseIPv4(host: string): readonly number[] | null {
  const parts = host.split(".");
  if (parts.length !== 4 || parts.some((part) => !/^\d{1,3}$/.test(part))) {
    return null;
  }
  const octets = parts.map(Number);
  if (octets.some((octet) => octet < 0 || octet > 255)) {
    return null;
  }
  return octets;
}

function disallowedIPv4(octets: readonly number[]): boolean {
  const [first = -1, second = -1, third = -1, fourth = -1] = octets;

  return (
    first === 0 ||
    first === 10 ||
    first === 127 ||
    (first === 100 && second >= 64 && second <= 127) ||
    (first === 169 && second === 254) ||
    (first === 172 && second >= 16 && second <= 31) ||
    (first === 192 && second === 0 && third === 0) ||
    (first === 192 && second === 0 && third === 2) ||
    (first === 192 && second === 168) ||
    (first === 192 && second === 88 && third === 99) ||
    (first === 198 && second >= 18 && second <= 19) ||
    (first === 198 && second === 51 && third === 100) ||
    (first === 203 && second === 0 && third === 113) ||
    first >= 224 ||
    (first === 255 && second === 255 && third === 255 && fourth === 255)
  );
}

function parseIPv6(host: string): readonly number[] | null {
  const value = host.replace(/^\[/, "").replace(/\]$/, "").toLowerCase();
  if (!value || value.includes("%")) {
    return null;
  }

  const compressionIndex = value.indexOf("::");
  if (
    compressionIndex !== -1 &&
    value.indexOf("::", compressionIndex + 2) !== -1
  ) {
    return null;
  }

  const hasCompression = compressionIndex !== -1;
  const leftText = hasCompression ? value.slice(0, compressionIndex) : value;
  const rightText = hasCompression ? value.slice(compressionIndex + 2) : "";

  const parseParts = (text: string): number[] | null => {
    if (!text) {
      return [];
    }
    const parts = text.split(":");
    const words: number[] = [];
    for (const [index, part] of parts.entries()) {
      if (part.includes(".")) {
        if (index !== parts.length - 1) {
          return null;
        }
        const octets = parseIPv4(part);
        if (!octets) {
          return null;
        }
        words.push(
          ((octets[0] ?? 0) << 8) | (octets[1] ?? 0),
          ((octets[2] ?? 0) << 8) | (octets[3] ?? 0),
        );
        continue;
      }
      if (!/^[0-9a-f]{1,4}$/.test(part)) {
        return null;
      }
      words.push(Number.parseInt(part, 16));
    }
    return words;
  };

  const left = parseParts(leftText);
  const right = parseParts(rightText);
  if (!left || !right) {
    return null;
  }

  if (hasCompression) {
    const zeroCount = 8 - left.length - right.length;
    if (zeroCount < 1) {
      return null;
    }
    return [...left, ...Array.from({ length: zeroCount }, () => 0), ...right];
  }

  return left.length === 8 ? left : null;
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
    return compatibleIPv4 || disallowedIPv4(octets);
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
    return disallowedIPv4(ipv4);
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
