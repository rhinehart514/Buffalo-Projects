/** @param {string} host @returns {readonly number[] | null} */
export function parseIPv4(host) {
  const parts = host.split(".");
  if (parts.length !== 4 || parts.some((part) => !/^\d{1,3}$/.test(part))) {
    return null;
  }
  const octets = parts.map(Number);
  return octets.some((octet) => octet < 0 || octet > 255) ? null : octets;
}

/** @param {readonly number[]} octets @returns {boolean} */
export function isBlockedIPv4(octets) {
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
    // 6to4 relay anycast: forwards to arbitrary IPv6 destinations.
    (first === 192 && second === 88 && third === 99) ||
    (first === 198 && second >= 18 && second <= 19) ||
    (first === 198 && second === 51 && third === 100) ||
    (first === 203 && second === 0 && third === 113) ||
    first >= 224 ||
    (first === 255 && second === 255 && third === 255 && fourth === 255)
  );
}

/** @param {string} host @returns {readonly number[] | null} */
export function parseIPv6(host) {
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

  /** @param {string} text @returns {number[] | null} */
  const parseParts = (text) => {
    if (!text) {
      return [];
    }
    const parts = text.split(":");
    const words = [];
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
