// Which addresses and hostnames are on the public internet. Every fetch of an
// address someone else supplied asks here before it connects.

function parseIPv4(host: string): readonly number[] | null {
  const parts = host.split(".");
  if (parts.length !== 4 || parts.some((part) => !/^\d{1,3}$/.test(part))) {
    return null;
  }
  const octets = parts.map(Number);
  return octets.some((octet) => octet < 0 || octet > 255) ? null : octets;
}

function isBlockedIPv4(octets: readonly number[]): boolean {
  const [first = -1, second = -1, third = -1] = octets;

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
    // 6to4 relay anycast: forwards to arbitrary IPv6 destinations.
    (first === 192 && second === 88 && third === 99) ||
    (first === 198 && second >= 18 && second <= 19) ||
    (first === 198 && second === 51 && third === 100) ||
    (first === 203 && second === 0 && third === 113) ||
    first >= 224
  );
}

function parseIPv6(host: string): readonly number[] | null {
  const value = host.toLowerCase();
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
    return zeroCount < 1
      ? null
      : [...left, ...Array.from({ length: zeroCount }, () => 0), ...right];
  }

  return left.length === 8 ? left : null;
}

function isBlockedIPv6(words: readonly number[]): boolean {
  const [w0 = 0, w1 = 0, w2 = 0, w3 = 0, w4 = 0, w5 = 0, w6 = 0, w7 = 0] =
    words;
  if (w0 === 0 && w1 === 0 && w2 === 0 && w3 === 0) {
    // IPv4-mapped (::ffff:0:0/96) and IPv4-translated (::ffff:0:0:0/96).
    if ((w4 === 0 && w5 === 0xffff) || (w4 === 0xffff && w5 === 0)) {
      return isBlockedIPv4([w6 >> 8, w6 & 0xff, w7 >> 8, w7 & 0xff]);
    }
    // ::/96: unspecified, loopback and IPv4-compatible.
    if (w4 === 0 && w5 === 0) {
      return true;
    }
  }
  return (
    // Unique local fc00::/7, link-local fe80::/10, multicast ff00::/8.
    (w0 & 0xfe00) === 0xfc00 ||
    (w0 & 0xffc0) === 0xfe80 ||
    (w0 & 0xff00) === 0xff00 ||
    // Deprecated site-local (fec0::/10) is still routed internally by some hosts.
    (w0 & 0xffc0) === 0xfec0 ||
    // Discard-only 100::/64.
    (w0 === 0x0100 && w1 === 0 && w2 === 0 && w3 === 0) ||
    // Translation and tunnel prefixes carry an IPv4 address a gateway will
    // reach on our behalf, private and metadata ones included: NAT64
    // (64:ff9b::/96 and 64:ff9b:1::/48), 6to4 (2002::/16), Teredo (2001::/32).
    (w0 === 0x0064 && w1 === 0xff9b) ||
    w0 === 0x2002 ||
    // Teredo, and documentation 2001:db8::/32.
    (w0 === 0x2001 && (w1 === 0 || w1 === 0x0db8))
  );
}

/** True only for an IP address on the public internet; false for anything unreadable. */
export function isPublicAddress(address: string): boolean {
  const ipv4 = parseIPv4(address);
  if (ipv4) {
    return !isBlockedIPv4(ipv4);
  }
  const ipv6 = address.includes(":") ? parseIPv6(address) : null;
  return ipv6 !== null && !isBlockedIPv6(ipv6);
}

/** The address family of a literal IP host; null for a name. */
export function literalFamily(hostname: string): 4 | 6 | null {
  if (parseIPv4(hostname)) {
    return 4;
  }
  return hostname.includes(":") ? 6 : null;
}

/** A URL's host as it is compared and resolved: lowercase, no brackets, no trailing dots. */
export function hostnameOf(url: URL): string {
  return url.hostname
    .toLowerCase()
    .replace(/\.+$/, "")
    .replace(/^\[(.*)\]$/, "$1");
}

const INTERNAL_NAME =
  /(?:^|\.)(?:localhost|local|internal|home\.arpa)$|^metadata\.google\.com$/;

/**
 * True for a host the public internet could answer for: a public IP, or a
 * dotted name outside the internal suffixes. A name still has to resolve to
 * public addresses only before anything connects to it.
 */
export function isPublicHost(hostname: string): boolean {
  if (hostname.includes(":") || /^[\d.]+$/.test(hostname)) {
    return isPublicAddress(hostname);
  }
  return hostname.includes(".") && !INTERNAL_NAME.test(hostname);
}

const DNS_NAME =
  /^(?=.{1,253}$)(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$/;

/** True for a public hostname a person would paste: never an IP. */
export function isPublicSiteName(hostname: string): boolean {
  return (
    DNS_NAME.test(hostname) &&
    literalFamily(hostname) === null &&
    isPublicHost(hostname)
  );
}
