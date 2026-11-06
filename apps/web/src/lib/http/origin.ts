export function originOf(value: string): string | null {
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

/** Browser-only mutations accept the configured site and an explicit local-testing exception. */
export function isTrustedSiteOrigin(
  request: Request,
  siteUrl: string,
  production: boolean,
  normalizeHeader = false,
): boolean {
  const header = request.headers.get("origin");
  if (!header) {
    return false;
  }
  const origin = normalizeHeader ? originOf(header) : header;
  const allowed = new Set<string>();
  const site = originOf(siteUrl);
  if (site) {
    allowed.add(site);
  }
  if (!production) {
    const own = originOf(request.url);
    if (own) {
      allowed.add(own);
    }
  }
  return origin !== null && allowed.has(origin);
}
