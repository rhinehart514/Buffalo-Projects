# Google measurement and SEO follow-through

November 1, 2026. Implements the measurement recommendations in the [Google audit](../2026-10-31/google-audit.md). Google settings below are live; repository changes remain undeployed.

## Live Google settings

The owner session changed property `549898046`, stream `15439924722`, measurement ID `G-9LTTRJB5YD`:

- Disabled Enhanced Measurement to prevent competing automatic navigation, outbound, search and form events.
- Removed `outbound_click` from key events. Added `source_opened`, once per event, with no default monetary value. Preserved purchase and both cohort definitions.
- Registered event dimensions `link_kind`, `destination_host` and `source_path`.
- Changed event retention to fourteen months; preserved fourteen-month user retention and reset on activity.
- Saved a “Production traffic” comparison, Hostname exactly `buffaloprojects.com`. It does not erase historical developer visits or automatically change every report.

Independent read-only Admin API calls confirmed the disabled stream, intended key events, three dimensions and retention. The API initially exposed a $1 USD default on the new event despite the earlier UI selection. Explicitly selecting “Don't set a default key event value” and saving again removed `defaultValue`; the API confirmed its absence. OAuth permissions were not expanded.

Search Console accepted an indexing request for `https://buffaloprojects.com/about`, displaying “Indexing requested” and confirming addition to its priority crawl queue. A completed recrawl or changed search result remains unproven. Vision's canonical fix must be deployed before requesting its recrawl.

## Repository behavior

AnalyticsService owns GA. Firebase auth/storage no longer starts a second analytics client. Concurrent initialization shares one consent-scoped operation and one script. Consecutive duplicate page views are suppressed; returning to an earlier route still counts.

Events made before consent are discarded. Withdrawal clears buffered commands, disables GA, clears identity and opts out PostHog. Re-enabling uses the existing script. DNT/GPC and production-host checks apply at collection time. Localhost, previews and other origins cannot start the production tracker. If localStorage is blocked, the current choice still applies in memory to first-party measurement callers.

Only marked, validated listing links through `/go/job/...` or `/go/event/...` emit `source_opened`. Footer/social links remain generic outbound events. Payloads contain destination host, source page path, kind and a bounded public slug when safe. Free cohort actions no longer send USD or value one.

Page URLs retain bounded campaign labels (`utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_id`) and remove other query parameters and fragments. Vercel Analytics shares this policy. This preserves campaign input; eventual GA report attribution remains to be checked after deployment and processing. Historical attribution is not repaired.

The privacy page discloses optional Google measurement, count-based outcomes, URL redaction and retention. Visitors can allow or withdraw analytics there; the global banner follows that choice. The sitemap modification date reflects the change.

## Verification

| Check | Observed result |
| --- | --- |
| Analytics, host/URL policy, Firebase owner, source links, Vercel and privacy controls | PASS: 50 tests, six files |
| Cohort form and sitemap indexability | PASS: 11 tests, two files |
| Chromium `@analytics` regression | PASS: tag absent before consent; acceptance starts it; privacy controls withdraw/re-enable; one script after re-enable |
| Real Google tag; production origin proxied to local app, collection intercepted | PASS: zero pre-consent tags/replayed sheet events; one initial page view and one guide-to-Events navigation page view; no requests after withdrawal; one tag after re-enable |
| Campaign/privacy probe | Guide page-view request retains source/medium labels and omits search/token parameters. Report-level attribution unproven. |
| Privacy UI | Screenshots inspected at 360/768/1280/1600 px; no horizontal overflow |
| Formatting and whitespace | PASS for changed measurement files; `git diff --check` passes |
| Full `pnpm verify` | FAIL at existing UI-drift ratchet; dependency audit, typecheck, ESLint, styles and launch checks pass |
| Full-gate coverage, build, public E2E and analytics E2E stages | NOT RUN after deep-gate failure. Focused Chromium check ran separately. No SKIP reported. |

The drift failure includes import-screen native controls, Vision styles, collector strings interpreted as colors and ProjectGrid CSS. These precede this measurement work; no baseline was relaxed. An earlier full-gate attempt reached its 600-second deadline; the final attempt completes with the failure summary above. No synthetic browser events were sent to GA.

## Release and remaining evidence

No merge, push or deployment occurred. Fix the existing release-gate failures, rerun `pnpm verify`, and obtain deployment authorization before publishing. Then inspect deployed consent/navigation, request Vision's recrawl and check processed production-host reports.

The indexing backlog is not resolved by a setting: retired jobs, redirects and intentional noindex pages must remain distinguishable from current valuable pages. Google has not recrawled the local changes. Mobile performance findings remain open; insufficient field data does not establish a Core Web Vitals pass. The [SEO setup record](../2026-10-31/seo-setup.md) and original audit retain these limitations.
