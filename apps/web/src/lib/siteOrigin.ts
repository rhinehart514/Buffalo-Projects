/** The canonical production origin, for canonical URLs, structured data and links agents hand out. */
export const PUBLIC_SITE_URL = "https://buffaloprojects.com";

/**
 * Every origin that serves the production site: the apex is canonical and
 * www 308-redirects to it. The repo-root cors.json (applied to the Storage
 * bucket by hand with gsutil) must list exactly these;
 * requestSecurity.test.ts enforces that.
 */
export const PRODUCTION_SITE_ORIGINS = [
  PUBLIC_SITE_URL,
  "https://www.buffaloprojects.com",
] as const;

/** The origin this deployment answers on, for links back into it. */
export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL || PUBLIC_SITE_URL;
  return raw.replace(/\/+$/, "") || PUBLIC_SITE_URL;
}

/** OAuth callbacks fall back to the local server: a provider must never send a developer to production. */
export function oauthSiteUrl(): string {
  return process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
}
