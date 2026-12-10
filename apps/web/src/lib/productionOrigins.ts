/**
 * Every origin that serves the production site: the apex is canonical and
 * www 308-redirects to it. The repo-root cors.json
 * (applied to the Storage bucket by hand with gsutil) must list exactly
 * these; requestSecurity.test.ts enforces that.
 */
export const PRODUCTION_SITE_ORIGINS = [
  "https://buffaloprojects.com",
  "https://www.buffaloprojects.com",
] as const;
