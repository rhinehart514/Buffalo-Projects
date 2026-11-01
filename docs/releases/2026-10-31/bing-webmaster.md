# Bing Webmaster follow-through

Observed October 31, 2026 for `https://buffaloprojects.com/`.

## Recommendations inspected

Bing's complete Recommendations table lists two issues:

| Rule | Finding | Observed state and action |
| --- | --- | --- |
| 107, high | Missing or undiscovered sitemap | The Sitemaps screen already lists `https://buffaloprojects.com/sitemap.xml`, last crawled October 30, with Success, about 3.7K discovered URLs, zero errors and zero warnings. The API reports 3,663 URLs. Resubmitted that same sitemap; the screen confirms Processing and a new submission date displayed as November 1. Recommendation clearance remains unproven. |
| 110, moderate | Site lacks inbound links from high-quality domains | Bing reports four referring domains and five referring pages: 469franklin.com (2), jacobrhinehart.com (1), lobehub.com (1), cbinsights.com (1). No outreach, external site edits, purchases or link submissions were made. |

Sources: [Recommendations](https://www.bing.com/webmasters/seoreports?siteUrl=https%3A%2F%2Fbuffaloprojects.com%2F), [Sitemaps](https://www.bing.com/webmasters/sitemaps?siteUrl=https%3A%2F%2Fbuffaloprojects.com%2F), [Backlinks](https://www.bing.com/webmasters/backlinks?siteUrl=https%3A%2F%2Fbuffaloprojects.com%2F).

## Crawl checks and code changes

- `GetUserSites` confirms this exact HTTPS property is verified. Added its public authentication code to the existing root metadata as `msvalidate.01`, preserving optional Google verification. This is public ownership proof, not the Bing API credential.
- `GetFeeds` confirms the successful sitemap. The live sitemap contains 3,825 URLs at inspection time; that differs from Bing's earlier discovered count.
- Checked 220 live sitemap URLs, covering collection routes and a deterministic spread of detail pages. All return 200, with matching canonical URLs and no noindex. This is a sample, not a full crawl.
- The live IndexNow key file answers 200. No key or production environment change was needed.
- Fixed public robots rules: named crawlers previously had their own `Allow: /` group and did not inherit `Disallow: /go/` from `*`. All existing named agents now share the same rules, preserving discovery and excluding outbound tracking redirects. [Bing documents this precedence](https://www.bing.com/webmasters/help/how-to-create-a-robots-txt-file-cb7c31ec).
- The latest API crawl snapshot reports 1,901 indexed pages and 134 crawl errors, but `GetCrawlIssues` successfully returns an empty array. The errors therefore have no diagnosed URL-level cause from this API. These are separate from the two Recommendations findings.
- Two URLs in Bing's recent performance data, the ECMC and People Inc employer hubs, return 404 and are absent from the current sitemap. Their absence is not proof of a routing defect. Source collection must continue respecting source robots rules; do not restore unverified openings or redirect every missing employer to an unrelated page just to suppress a crawl error.

## Verification and next action

- Public robots and collector robots suites: 38 tests pass across two files.
- Changed TypeScript files pass ESLint and Prettier checks.
- Web TypeScript check (`pnpm --filter @buffalo/web typecheck`) passes.
- Full `pnpm verify`: dependency audit passes; deep release gate fails on the pre-existing `apps/web/src/record/freshness.ts` conditional empty-object spread. Changed-file coverage, production build, public E2E and analytics E2E are NOT RUN after that failure. No steps report SKIP. The release gate remains required.
- Changes are local on `seo/bing-webmaster-2026-10-31`; no push, merge or deployment.

Next: deploy these code changes only after the release gate passes and deployment is authorized. Recheck the submitted sitemap's processing result and rule 107 on a later Bing scan. For rule 110, seek relevant editorial links to existing useful resources such as `/reports/buffalo-jobs` and `/data/jobs`; partner outreach and external website changes need separate authorization. The warning cannot honestly be marked fixed before new links exist and Bing observes them.
