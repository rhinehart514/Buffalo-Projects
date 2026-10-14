const IPV6_GROUP = /^[0-9a-f]{1,4}$/;

function expandIpv6(address: string): string[] | null {
  const halves = address.split("::");
  if (halves.length > 2) {
    return null;
  }
  const head = halves[0] ? halves[0].split(":") : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const groups = [...head, ...tail];
  if (!groups.every((group) => IPV6_GROUP.test(group))) {
    return null;
  }
  if (halves.length === 1) {
    return groups.length === 8 ? groups : null;
  }
  const missing = 8 - groups.length;
  if (missing < 1) {
    return null;
  }
  return [...head, ...Array<string>(missing).fill("0"), ...tail];
}

/**
 * The rate-limit bucket for a client address. One IPv6 subscriber usually
 * controls a whole /64, so rotating the interface identifier must not mint a
 * fresh budget. IPv4, IPv4-mapped IPv6, and unparseable values are returned
 * unchanged.
 */
export function ipBucket(raw: string): string {
  const trimmed = raw.trim();
  const address = trimmed.replace(/^\[(.*)\]$/, "$1").split("%")[0] ?? "";
  if (!address.includes(":") || address.includes(".")) {
    return trimmed;
  }
  const groups = expandIpv6(address.toLowerCase());
  if (!groups) {
    return trimmed;
  }
  const prefix = groups
    .slice(0, 4)
    .map((group) => Number.parseInt(group, 16).toString(16))
    .join(":");
  return `${prefix}::/64`;
}
