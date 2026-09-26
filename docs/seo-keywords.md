# Search discovery without a UI redesign

Keep the existing layouts, headings, navigation, and interactions. Search metadata must describe the content a visitor can actually find; never label all jobs as startup or technology roles, or all events as startup events.

## Page ownership

| Page | Search intent |
| --- | --- |
| `/` | Buffalo startup community; project builders; discovery of local jobs, events, and cohorts |
| `/jobs` | Buffalo NY jobs; Western New York jobs |
| `/jobs/location/[location]` | Jobs in the listed place, including Getzville |
| `/jobs/employer/[employer]` | Named employer jobs and careers |
| `/jobs/sector/technology` | Buffalo tech jobs; technology careers in WNY |
| `/events` | Buffalo events; networking; workshops; startup meetups when listed |
| `/open-cohort` | Register interest in Buffalo startup and business cohorts |
| `/cohorts/october-13` | Tuesday cohorts for founders and project builders |
| `/cohorts/[slug]` | The published cohort's name and stated purpose |

These are targeting hypotheses, not search-volume estimates. Existing job/event detail pages target their actual role, employer, location, event, and organizer names. Keep thin collections and expired events out of the index according to existing publication rules. Only intentionally public cohort summaries belong in the sitemap.

## Search Console measurement

Use the existing `sc-domain:buffaloprojects.com` property. Its sitemap is `https://buffaloprojects.com/sitemap.xml`; do not create a second property or replace DNS verification. The optional `GOOGLE_SITE_VERIFICATION` environment variable supports URL-prefix verification only when needed.

Before deployment, capture a baseline from Performance → Search results. After deployment, compare the most recent complete 28 days against the previous 28 days, keeping search type, country, and device filters consistent. Exclude incomplete recent days. Review weekly; allow time for recrawling before attributing changes to this release.

Track clicks, impressions, CTR, and average position by page and query separately. Segment page paths for jobs, events, and cohorts, and separate branded queries from discovery queries. Prioritize pages with impressions and low CTR, then check their intent, title, description, and current inventory. Query rows can omit anonymized searches and do not necessarily add up to report totals.

Suggested custom query regex filters (apply separately):

- Founders/builders: `(?i)(startup|founder|entrepreneur|cohort|project builder)`
- Jobs: `(?i)(job|career|hiring|employment)`
- Events: `(?i)(event|meetup|networking|workshop)`

After deployment, inspect `/`, `/jobs`, `/events`, and `/cohorts/october-13` for the rendered title, selected canonical, and indexing eligibility. Check Sitemaps and the Events/Breadcrumbs enhancement reports. Search Console measures search acquisition, not applications or cohort joins; use the existing consent-based analytics separately for on-site behavior. No new tracking or consent flow is introduced here.

## Implementation references

- [Google title guidance](https://developers.google.com/search/docs/appearance/title-link)
- [Supported metadata](https://developers.google.com/search/docs/crawling-indexing/special-tags): meta keywords do not affect Google rankings.
- [Sitemap guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap): last modification dates must reflect real content changes.
