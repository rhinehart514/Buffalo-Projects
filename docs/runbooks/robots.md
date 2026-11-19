# robots.txt

Every job and event read checks the source's robots.txt first, in code. The check lives in `apps/web/src/lib/http/robots.ts` and runs inside `fetchTextWithStatus` (`apps/web/src/lib/http/collectionTransport.ts`), which every collector, the events feed and page readers, the liveness check and the accuracy audit fetch through. A new source cannot skip it.

## What the guard does

- Reads `https://<host>/robots.txt` once per origin per process (kept 24 hours), through the same per-host throttle as the source's own requests.
- Picks the groups whose `User-agent` names the request's product token, case-insensitively: `BuffaloProjectsJobsCollector` for collectors, `BuffaloProjectsEventsCollector` for events, `BuffaloProjectsAccuracyAudit` for the audit. The token is the first `Name/version` in the user agent that is not `Mozilla`, so Infor's `Mozilla/5.0 (compatible; BuffaloProjectsJobsCollector/1.0 …)` matches as the collector. With no named group, the `*` groups apply.
- Applies the longest matching `Allow`/`Disallow` pattern (an `Allow` wins a tie), with `*` and a trailing `$`, after bringing paths and patterns to one percent-encoded form (RFC 9309).
- robots.txt answers 4xx (not 429): no rules, everything is allowed.
- robots.txt answers 5xx, times out, fails, or is over 512 KiB (each tried twice): the rules are unknown, so nothing on that host is fetched (RFC 9309's "complete disallow"). It is asked again after ten minutes.
- robots.txt answers 429: the guard backs off (Retry-After, else 5 s, 10 s, 20 s), holding the host's whole throttle group, and asks again. Still 429 after three back-offs, or past the source's 180 s back-off budget, it is `robots_unavailable` with `httpStatus` 429: "try again later", never "allowed". That verdict is kept for one minute, and the refresh retries each source a 429 stopped once more after its lane rests 90 s.
- A bot challenge (the answer carries `cf-mitigated: challenge`, on a 429 or a 403, for robots.txt or any page): Cloudflare wants a browser, and waiting seconds does not lift it. The request fails with code `challenged`, nothing is retried or backed off, and the host's whole throttle group is closed for an hour (`CHALLENGE_HOLD_MS`), so every later request to it in the run fails at once without being sent. The refresh does not rest and retry those sources; they keep their previous postings for five days like any failure. Data triage files the message (`… answered with a Cloudflare bot challenge …`) as `auth-or-bot-wall`. Do not change the user agent, TLS client or request shape to get past a challenge; ask the employer or the platform for a feed, or read the employer's own careers site if its robots.txt allows it. Fifteen Workday employers are now read from their own career sites this way ([job source acquisition](job-source-acquisition.md#workday-employers-read-from-their-own-career-sites)).

Every `*.myworkdayjobs.com` tenant, on any `wdN` data center, is one throttle group (`apps/web/src/lib/http/hostThrottle.ts`): they sit behind one Cloudflare edge, and on 2026-11-16 and 11-17 all 45 Workday sources failed in the same run on 429s, mostly on robots.txt. On 2026-11-18 those 429s carried `cf-mitigated: challenge` for the collector's Node client from the refresh Mac, while curl from the same machine with the same user agent got 200: a challenge, not a rate limit. That is why the 11-18 refreshes spent most of 90 minutes in back-off and still read 2 of 45 Workday sources.

A refused request throws a `CollectorError` with code `robots_disallowed` or `robots_unavailable` and a message such as `robots.txt on careers.rich.com disallows /services/rss/job/?… for BuffaloProjectsJobsCollector (User-agent: *, Disallow: /services/)`. The source's run fails or reads partially, so the refresh keeps its previous postings for up to five days (`MAX_RETAINED_SOURCE_AGE_DAYS`) and then removes them as `evidence-too-old`. Data triage names the cause `robots-txt` in `artifacts/data-triage.md` and the "Data sources need attention" issue. The accuracy audit reports such a job as unverifiable (`robots-disallowed`).

Redirects a fetch follows on its own are not rechecked; adapters that follow redirects by hand (Infor's session flow) check every hop.

## When a source is blocked

Do not change the collector, its URL or the user agent to get around a rule. Either find an endpoint the same robots.txt allows (iCIMS portals read `/sitemap.xml` because `/jobs/search` is disallowed; SuccessFactors sites read `/search/` and each `/job/` page because the `/services/` RSS feed is disallowed), ask the employer for permission or a feed, or pause the source: set its `paused` entry in `apps/web/src/jobs/sourceDefinitions.json` to `{ "pausedOn": "YYYY-MM-DD", "reason": "the source’s robots rule" }`, then run `node apps/web/scripts/generate-job-collector-configs.mjs` from the repository root and commit the definition and generated config together. `pausedSources.ts` derives its read-only list from this definition, taking those postings out of public reads; the generator omits paused collectors. `gtm/jobs-research/wave4-p0-collector-configs.json` is historical research, not runtime registration.

## Check every active source

```sh
pnpm --filter @buffalo/web jobs:robots          # table; exits 1 if anything is blocked or unknown
pnpm --filter @buffalo/web jobs:robots --json
```

Read-only. It runs each active collector (`AUTOMATED_COLLECTOR_CONFIGS`, the 43North board and `EVENT_FEEDS`) with a guard that records and refuses every request, so nothing is fetched and the URLs are the ones the collector builds first. Then it reads one robots.txt per origin, 0.5 s apart, and decides each URL with the same matcher. Later requests in a run (pagination, detail pages, Infor's list after its session) are not planned; the guard still checks them during a refresh.

Run it after adding a source and before restoring a paused one.
