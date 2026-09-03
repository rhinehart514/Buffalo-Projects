/**
 * Origin handling is intentionally separate from URL handling.  A frame
 * ancestor is an origin (scheme/host/port), not an arbitrary URL path.
 */
export function normalizeExactHttpsOrigin(value: string): string | null {
  if (value.trim() !== value || value.length === 0 || value === "null") {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return null;
  }

  if (
    parsed.protocol !== "https:" ||
    parsed.username !== "" ||
    parsed.password !== "" ||
    parsed.hostname === "" ||
    parsed.hostname.includes("*") ||
    parsed.pathname !== "/" ||
    parsed.search !== "" ||
    parsed.hash !== ""
  ) {
    return null;
  }

  // URL.origin canonicalizes scheme/host casing and default ports.  The
  // structural checks above permit only the common trailing slash spelling;
  // no path, query, fragment, wildcard, or credentials can survive them.
  return parsed.origin;
}

export function normalizeExactHttpsOrigins(
  values: readonly string[],
): string[] | null {
  const normalized = values.map(normalizeExactHttpsOrigin);
  if (normalized.some((origin): origin is null => origin === null)) {
    return null;
  }
  return [...new Set(normalized as string[])];
}

export function isAllowedExactHttpsOrigin(
  origin: string,
  allowedOrigins: readonly string[],
): boolean {
  const normalizedOrigin = normalizeExactHttpsOrigin(origin);
  if (!normalizedOrigin) {
    return false;
  }
  const normalizedAllowedOrigins = normalizeExactHttpsOrigins(allowedOrigins);
  return normalizedAllowedOrigins?.includes(normalizedOrigin) ?? false;
}

export function buildFrameAncestorsDirective(
  allowedOrigins: readonly string[],
): string {
  const normalized = normalizeExactHttpsOrigins(allowedOrigins) ?? [];
  return normalized.length > 0 ? normalized.join(" ") : "'none'";
}

export function buildEmbedContentSecurityPolicy(
  allowedOrigins: readonly string[],
): string {
  return [
    "default-src 'none'",
    "base-uri 'none'",
    "object-src 'none'",
    "script-src 'none'",
    "style-src 'unsafe-inline'",
    "img-src 'self' https: data:",
    "font-src 'none'",
    "connect-src 'none'",
    "media-src 'none'",
    "form-action 'self'",
    `frame-ancestors ${buildFrameAncestorsDirective(allowedOrigins)}`,
  ].join("; ");
}

/**
 * Route-local headers.  Deleting X-Frame-Options is important because the
 * normal application policy sets DENY globally; the dedicated route then
 * relies on its exact CSP frame-ancestors directive.
 */
export function buildEmbedResponseHeaders(
  allowedOrigins: readonly string[],
  options: { cacheControl?: string } = {},
): Headers {
  const headers = new Headers({
    "Content-Security-Policy": buildEmbedContentSecurityPolicy(allowedOrigins),
    "Content-Type": "text/html; charset=utf-8",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Cache-Control": options.cacheControl ?? "no-store",
  });
  headers.delete("X-Frame-Options");
  return headers;
}
