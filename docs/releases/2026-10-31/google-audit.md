# Google Search Console and GA4 audit

Follow-through: [November 1 measurement fixes](../2026-11-01/analytics-fixes.md) records subsequent implementation, live Google settings and verification. This report preserves the original observations.

Observed October 31, 2026, after renewing the existing Google reporting sign-in. Scope: Buffalo Projects' domain Search Console property and GA4 property `549898046`, web stream `G-9LTTRJB5YD`. This audit changes no product code, Google configuration, permissions or production data.

Search is bringing more people in. Analytics is receiving data, but its page-view and conversion totals need repair before they can judge product outcomes.

## Fix order

| Priority | Finding | Evidence | Next action |
| --- | --- | --- | --- |
| 1 | Pre-consent interactions are replayed later | In an isolated production-browser test, opening a Vision sheet before consent loaded no GA tag, but its queued `bs_sheet_open` event appeared after accepting consent. | Enforce consent inside AnalyticsService, drop events collected before permission, clear pending events on denial, and verify revocation. |
| 1 | Client-side navigation double-counts page views | One guide-to-Events navigation produced two `page_view` collection requests for the same destination. GA4 enhanced measurement has `pageChangesEnabled: true` while PublicAnalytics also emits route page views. | Choose one route-page-view owner. Preserve URL sanitization and verify initial loads, navigation, back/forward, consent changes and dialogs. |
| 1 | Reported conversions are generic exits | All 23 key events in the settled GA4 window are `outbound_click`. The event counts any external link on Jobs/Events, including unrelated external links, not just listing sources. | Keep generic outbound clicks as engagement. Define a narrowly selected job/event **source opened** event, and keep cohort registration and planning separate. Neither a source click nor a planning save proves an application, attendance or a second signup. |
| 2 | Development and owner traffic contaminate reports | Hostname rows include eight localhost sessions and one preview-host session. Vercel referrals account for 30 sessions from one user. An Internal Traffic exclusion filter is Active, so the issue is not simply a missing filter. | Suppress production analytics on nonproduction hosts, ensure developer traffic is correctly identified, and use a production-host comparison when interpreting existing reports. Do not add Vercel to an unwanted-referral list as a substitute for excluding developer activity. |
| 2 | Important pages wait for discovery/indexing | The October 22 bulk report lists 1,291 discovered-but-not-indexed URLs. Examples include useful hubs and short-lived events; `/vision` is independently confirmed as discovered, not indexed. | Prioritize current, useful pages and durable hubs, internal links, accurate sitemap dates and timely permitted notifications. Reinspect after publication. Do not force expired, private or duplicate pages into the index. |
| 2 | Campaign attribution is weakened by URL stripping | Manual page views remove all query parameters. In a controlled UTM visit, the captured page-view location omitted the campaign and the inspected source/medium fields were absent. | Preserve a vetted campaign allowlist or explicitly pass campaign fields while continuing to remove search text, tokens and private parameters. Recheck campaign attribution end to end; absence in these fields alone does not characterize every historical session. |
| 2 | Event dimensions are not registered | The Admin API returns no custom dimensions. `link_kind`, `destination_host` and `source_path` are emitted by the custom outbound tracker. | Register only the dimensions needed for approved reports after fixing event definitions. Registration does not backfill historical parameter reporting. |
| 3 | Event-level retention is short for cohort analysis | Event retention is two months; user retention is fourteen months. A twelve-week cohort outlasts the event window. | Decide whether fourteen-month event retention is justified by the analysis and privacy policy. Standard aggregated reports are unaffected by this setting. |
| 3 | Privacy disclosure and event values need clarification | The privacy page omits Google Analytics from its provider list. Free cohort actions use `value: 1` with `currency: USD` in source. | Describe the actual collection plainly, preserve the intended tracking scope, and treat these event values as counts rather than earned revenue. |

The first two issues are reproduced behavior, not just code-review hypotheses. All Google Analytics collection requests in the probes were intercepted and answered locally; test events were not sent to the property.

## Search performance

Search Console's settled comparison is October 2–29 versus September 4–October 1, each 28 days.

| Metric | Previous | Current |
| --- | ---: | ---: |
| Google web clicks | 19 | 99 |
| Impressions | 1,173 | 4,566 |
| CTR | 1.62% | 2.17% |
| Average position | 15.69 | 8.34 |

This is growth from a small base. Average position changes with the query mix; it does not prove every individual query moved up.

Mobile contributes 56 clicks and 2,484 impressions; desktop contributes 43 clicks and 2,058 impressions. The US contributes 98 of 99 clicks. Mobile performance therefore matters to the people already finding the site.

The strongest visible employment demand includes `tops careers` (57 impressions, three clicks), `tops hiring` (31 impressions, three clicks), and Roswell careers/nursing pages. Other useful tests include `events technology near me` (24 impressions, no clicks). The branded `buffalo projects` query has 33 impressions, no clicks and average position 6.8; review the brand result after the new identity metadata has been recrawled.

Pages to inspect for snippet and intent fit include the Tops employer hub (117 impressions, no clicks), West Herr employer hub (99 impressions, one click), and Tops Thruway Mall job (74 impressions, two clicks). These samples justify focused review, not promised traffic gains or invented copy.

Source: [Search Console performance](https://search.google.com/search-console/performance/search-analytics?resource_id=sc-domain%3Abuffaloprojects.com), supplemented by the read-only Search Analytics API. Query-level data can omit anonymized searches and does not reconcile exactly to property totals.

## Indexing, crawling and security

The bulk [Page indexing report](https://search.google.com/search-console/index?resource_id=sc-domain%3Abuffaloprojects.com) is last updated **October 22**. It reports 1,825 indexed and 1,937 not indexed pages. These are known URLs in an older snapshot, not a current coverage percentage for the 3,825-URL sitemap.

| Exclusion reason | Pages | Interpretation |
| --- | ---: | --- |
| Discovered, currently not indexed | 1,291 | Largest backlog; no crawl recorded for the displayed examples. Some events can expire before discovery completes. |
| Not found, 404 | 387 | Mostly job examples in the sampled rows; distinguish retired URLs from broken current listings. |
| Crawled, currently not indexed | 132 | Requires URL-level review of usefulness, duplication and current status. |
| Page with redirect | 66 | Often expected for retired or renamed routes. |
| Excluded by noindex | 34 | Expected for private/thin/withdrawn routes when intentional. |
| Google selected a different canonical | 18 | Sample rows include repeated Integer Manufacturing Team Member II titles with different IDs. |
| Blocked by robots.txt | 6 | No blanket unblocking; identify the route's intended role. |
| Duplicate without selected canonical | 2 | Review the exact URLs before changing canonical policy. |
| Server error, 5xx | 1 | Historical example now redirects successfully. |

URL-level checks provide fresher, more specific evidence:

- Home, Jobs, Events, About, Tops' employer hub, the jobs report and open data are indexed with matching Google/user canonicals in the inspected records.
- `/vision` is discovered but not indexed. Its missing canonical was fixed locally in `41aa30be8`, not deployed by this audit.
- About's indexed record was last crawled August 15, even though its identity copy changed October 29. Its corrected sitemap date is also prepared locally.
- ECMC's employer hub is still indexed in Google's October 25 record but currently answers 404/noindex. Its source has withdrawn from public discovery. Do not restore unverified jobs to preserve an index count.
- The historical M&T Senior Android Developer 5xx was last observed by Google September 26. It now answers 301 to the employer hub, which answers 200.
- The sampled UB Adjunct Instructor 404 now also answers 301 to a 200 employer hub. This does not establish that all 387 historical 404s are repaired.
- The sampled Integer duplicate has Google choosing another Buffalo Projects job URL with the same readable title. This supports within-site consolidation for that sample, not an external canonical hijack or permission to merge distinct openings blindly.
- The sampled live Tops Mineral Springs detail answers 200/index and serves JobPosting JSON-LD. URL Inspection detects a valid Job Posting with optional warnings for `validThrough`, `streetAddress` and `maxValue`. Do not invent a deadline, address or salary ceiling.

The Job Postings enhancement summary shows zero valid/zero invalid items as of October 29, while URL Inspection recognizes the Tops job and performance includes Job Listing/Job Details appearances. Treat this as a reporting discrepancy requiring follow-up, not proof that no JobPosting markup works.

Crawl stats, updated October 29: about 36.1K requests over the displayed 90-day period, 96% HTTP 200, 3% 404, under 1% 5xx, average response time 226 ms. The host-status screen says no recent crawl difficulty, with historical robots/server-connectivity issues and acceptable DNS. This does not establish good user-facing render performance.

Ownership is verified, Google Analytics is associated, robots files are reported valid, and Search generative AI is set to Include. No manual actions or security issues are reported. The overview reports 21 valid Breadcrumb items, three Datasets and two Events, all with zero invalid items. HTTPS shows 32 HTTPS and zero non-HTTPS URLs in that report. Core Web Vitals has insufficient field data for both device classes; the preceding mobile lab failures remain separate evidence.

## GA4 configuration and traffic

The settled GA4 comparison is October 3–30 versus September 5–October 2. Its dates differ by one day from Search Console's settled windows. Consent, attribution and platform definitions also differ; do not interpret their click/session difference as a precise tracking-loss rate.

| Metric | Previous | Current |
| --- | ---: | ---: |
| All channel sessions | 151 | 151 |
| Organic Search sessions | 8 | 41 |

Current channel rows: Direct 56, Organic Search 41, Referral 37, Organic Social 15, Unassigned two. Search is becoming a larger share of observed visits, while total measured sessions are flat. This remains consent-selected data, with developer activity and duplicate views affecting interpretation.

Production-host rows show 142 sessions and 659 page views. Localhost contributes eight sessions/eight views and the preview hostname one session/one view. Hostname rows should not be blindly summed as unique sessions or users across domains.

The event report shows 49 `outbound_click` events, of which 23 are key events. It records one cohort registration on October 9, before that event was designated a key event on October 16, explaining its zero key-event count. No later cohort registrations or planning saves appear in the inspected window. That is not proof nobody submitted a form: consent and instrumentation limit the observation.

Configured key events are `purchase`, `outbound_click`, `conversion_cohort_interest_registered` and `conversion_cohort_planning_saved`. The default purchase entry has no observed purchase events. No revenue is established by this audit.

Configuration inspected:

- One web stream, correct production URI and measurement ID; property timezone America/New_York, currency USD, Jobs and Education category.
- Enhanced measurement is enabled for history page changes, scrolls, outbound clicks, search, video, downloads and form interactions. The automatic search parameter list includes `q,s,search,query,keyword`; review this alongside the site's deliberate search-text redaction before relying on automatic search capture. No `view_search_results` appears in the inspected event list, so raw search transmission is a risk to test, not an observed disclosure.
- Internal Traffic exclusion is Active. No separate developer filter was displayed.
- No custom dimensions are registered.
- Google signals and user-provided data collection are off. Granular location/device collection is on. No collection settings were changed.
- Data-driven paid-and-organic attribution is selected, with 30-day acquisition and 90-day other-event lookback windows. This is not the cause of the reproduced duplicate navigation views.
- Event retention is two months; user retention fourteen months; reset on activity is on.
- Current GA instrumentation primarily describes public discovery and cohort interest. No complete account-signup/project-work funnel was found in the source call sites. Expanding workspace tracking is a product/privacy decision, not a silent setup fix.

Sources: [GA4 property administration](https://analytics.google.com/analytics/web/#/a331816285p549898046/admin), Admin API and Data API. [Google documents the duplicate-page-view interaction](https://developers.google.com/analytics/devguides/collection/ga4/views?technology=websites) and [retention's limits](https://support.google.com/analytics/answer/7667196).

## Reproduction and handoff

Controlled browser probes reproduce the consent replay and duplicate route page views against production without sending collection requests. Source review locates the corresponding behavior in `src/services/analyticsService.ts`, `src/components/common/PublicAnalytics.tsx`, and `app/(public)/vision/Pieces.tsx`.

The earlier first-load analytics check proved that a tag waits for consent. This broader audit reveals that first-load success did not prove that event buffering, revocation, campaign attribution or route measurement were correct.

No tracking settings, validation status, indexing requests, retention, key-event flags, product code or Google permissions were changed. No release gate was rerun for this report-only change. The existing release blockers in [the setup record](seo-setup.md) remain.

Next implementation should combine the consent and page-view fixes with a precise source-action event, production-host suppression, campaign handling and regressions. Review the proposed measurement definitions before changing GA key events or retention. Then revisit the current valuable indexing backlog, verify deployed fixes and request recrawls only within explicit authorization.
