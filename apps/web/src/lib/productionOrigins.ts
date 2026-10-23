/**
 * Every origin that serves the production site, as attached to the Vercel
 * project: the apex is canonical, www 308-redirects to it, and the
 * vercel.app alias serves the same deployment. The repo-root cors.json
 * (applied to the Storage bucket by hand with gsutil) must list exactly
 * these; requestSecurity.test.ts enforces that.
 */
export const PRODUCTION_SITE_ORIGINS = [
  "https://buffaloprojects.com",
  "https://www.buffaloprojects.com",
  "https://buffaloprojects.vercel.app",
] as const;
