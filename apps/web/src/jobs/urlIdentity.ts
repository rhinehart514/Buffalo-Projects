export function canonicalListingKey(
  value: string | null | undefined,
): string | null {
  if (!value) {
    return null;
  }
  try {
    const url = new URL(value);
    url.hash = "";
    for (const key of [...url.searchParams.keys()]) {
      if (/^(?:utm_|fbclid$|gclid$|msclkid$|ref$|source$)/i.test(key)) {
        url.searchParams.delete(key);
      }
    }
    url.searchParams.sort();
    url.hostname = url.hostname.toLowerCase().replace(/^www\./, "");
    url.pathname = url.pathname.replace(/\/{2,}/g, "/").replace(/\/$/, "");
    return `${url.hostname}${url.pathname}${url.search}`.toLowerCase();
  } catch {
    return null;
  }
}
