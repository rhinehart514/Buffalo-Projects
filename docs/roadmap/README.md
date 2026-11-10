# Roadmap

Where things stand and what matters next. Reviewed November 2, 2026. Decisions behind this live in the [operating model](../product/operating-model.md). Day-to-day plans, drop calendars and research stay in the untracked `founder/` folder.

## Where things stand

| State | What |
| --- | --- |
| **Live and used** | Map homepage; jobs (2,768 from 47 sources on 11/2, refreshed daily); events; job collection pages (role, pay, town, employer, internships, part-time, remote); monthly jobs reports (Aug–Oct) and the Tech Hiring Pulse; `/data/jobs` open data; public MCP (`/mcp`, 22 read tools); `llms.txt`. |
| **Live, little or no outside use yet** | Profiles (`/b/[handle]`); organization pages with claim and corrections; the Grid (`/app/import`); vouches; `/shipped`; email-only alerts; `/vision`; `/chat`; Spaces; cohorts and the weekly night pages. See the indicators below. |
| **Built, not merged** | Five open PRs: #197 ship authorship, #201 shared project status, #210 and #211 student internship matching and campaign, #212 indexing and analytics. The last may be superseded by the 11/2 merge. |
| **Local only** | The profile and organization rebuild sits in `stash@{1}`, uncommitted: pulse, grouped roles, since-you-were-here and the owner panel, with `docs/design/profiles-rethink.md` and `apps/web/src/record/` as untracked files. Related design work is in `stash@{0}`. Every older branch tip is kept under `refs/archive/` after the 11/2 cleanup. |
| **Not built** | Community-wide rollout of the WNY Slack bot and weekly posts; check-in at the door; "opening soon" pages from state liquor-license filings; a paid institutional offer. |

WNY Slack bot (private pilot, branch `slack/buffalo-bot`): `@Buffalo` answers Buffalo events and jobs questions in one private test channel. Claude Haiku 5.5 reads each question since November 10; code validates every filter and the local parsers are the fallback. It runs on the maintainer's Mac, not as a hosted service. The `employer` filter on public `search_jobs` (for “43north jobs”) ships with this branch. Scheduled posts (This Week, events and jobs feeds, a monthly poll) are reviewed drafts only. See [the bot's guide](../../apps/web/src/distribution/slack/README.md).

## Indicators

Measured November 2, 2026, unless a row says otherwise. Each row says how to measure it again. Treat these as a baseline, not targets: they show where things are, and each one reads differently from the others.

| Indicator | Value | Previous period | How to re-measure |
| --- | --- | --- | --- |
| Search impressions, 28 days | 5,253 (10/3–10/30) | 1,246 (9/5–10/2) | `seo gsc --site=buffaloprojects.com` |
| Search clicks, 28 days; avg. position | 118; 8.4 | 22; 15.1 | same. Top queries are employer careers searches (Tops) and nursing/LPN jobs. |
| Site users / sessions, 28 days | 108 / 165 (to 11/1) | 88 / 143 | GA4 property 549898046. GA needs cookie consent, so it undercounts. |
| Organic search sessions, 28 days | 45 | 9 | GA4, by channel |
| Outbound clicks to employers and organizers | 54 by 30 users | — | GA4 `outbound_click` |
| Sign-ups and conversions | 1 cohort-interest registration; no alert-signup or notify key events recorded | — | GA4 key events |
| Public builder profiles | 1 (`/builders`) | — | `/builders` page |
| Accounts (`builders`) | 5 total, 1 of them admin. 2 non-admin accounts were created since 10/1; 2 accounts were active in the last 30 days. | — | Firestore read (below) |
| Projects / WorkEntries | 20 projects, all private; 87 work entries. Since 10/1, 52 of the 53 new entries came from the admin account. | — | Firestore collection groups `projects`, `workEntries` |
| Vouches | 5 requested (June), 0 completed | — | `vouches` |
| Organization claims | 0. There's 1 Firestore organization record (community, pending, no members); org pages are built from job and event sources. | — | `organizationClaimRequests` absent |
| Email-only alert subscribers / saved searches | 0 / 1 | — | `alertEmailSubscriptions` absent; collection group `savedSearches` |
| Cohort interest list | 18 (14 active, 3 pending, 1 unsubscribed); 3 added in October | — | `cohortInterest` |
| `/vision` notify sign-ups | 4 (all October) | — | `buildSeasonInterest` |
| Server-side outbound clicks | 4,444 in October, 222 Nov 1–2. Jobs make up 2,640 of the 2,765 counter records. | — | `outboundClicks`. This is about 80× GA4's count; whether bots are filtered out hasn't been verified, so don't quote it as a people count. |
| Outside public MCP callers, 7 days | 0 (only self-checks) | — | `pnpm --filter @buffalo/web mcp:usage` |
| Live jobs / sources | 2,768 from 47 healthy sources, 0 failing | 2,509 the run before | `/api/jobs?limit=1` → `coverage` |
| Jobs with employer-posted pay | 94% of the first 2,000 returned (the API pages stop at 2,000) | — | page through `/api/jobs` |
| Upcoming events | 1,678 | — | `/api/events/mcp` `search_events` → `totalMatching` |
| Published-job error rate | 4.1% (W44, 51 sampled, automated) | 35.6% (W42 baseline, 45 sampled) | `src/data/reports/jobs-accuracy-history.json`; [runbook](../runbooks/jobs-accuracy-audit.md) |
| Daily refresh reliability | 4 of 11 morning runs published cleanly (10/23–11/2). 6 failed validation; 1 published but failed the live check. | — | `~/Library/Logs/buffalo-projects/refresh-*.log` (look for `== Done:`) |
| Server response, first byte | 0.15–0.2s on `/`, `/jobs`, `/events`, org pages; about 0.9s on `/b/[handle]` | — | `curl -w '%{time_starttransfer}'` |
| Slowest full page load | `/organizations` about 3.6s to finish (first byte 0.2s) | — | `curl -w '%{time_total}'` |
| Production runtime errors, 7 days | 14 groups. The largest are Firestore read-model drops (34) and "Firebase app missing" (49, last seen 10/28). | — | Vercel `get_runtime_errors` |
| Search impressions goal | 100k per 28 days by 11/30. A 10/30 audit judged that unreachable (about 27k). | — | — |

**How to read them:** search reach is growing about 4× per period, and it comes from job pages, especially employer careers and nursing searches. But almost nobody makes a profile, signs up for an alert or uses MCP. Production holds 5 accounts and 0 email alert subscribers, and no organization has claimed its page. The data side works, while the participation side hasn't started. Reliability of the daily refresh is now the main risk to the part that does work.

The Firestore rows come from an authorized read-only count on 11/2: aggregates only, no personal fields read out. To repeat it, use the Admin SDK with `FIREBASE_SERVICE_ACCOUNT_BASE64`, `count()` per collection, and collection groups for builder subcollections. Several collections the code writes to have never received a document: `alertEmailSubscriptions`, `organizationClaimRequests`, `shipLog`, `jobReports`, `projectEngagements`, `earlyAccessRequests`. That matches the indicators above: the features exist, but nobody outside the team has used them yet.

**Not measured yet:** whether organizations themselves visit their pages, and whether the outbound-click counter filters bots.

## What matters next

1. **Make the daily refresh reliable.** It's the product's heartbeat. It failed validation for four days in a row (10/30–11/2). Watch the next runs, and decide whether data-dependent tests should block publishing at all.
2. **Restore email from the refresh runner.** Alert digests and failure alerts from the Mac need the real SMTP or Resend values (see [release](../runbooks/release.md)). Without email, nothing brings people back.
3. **Ship the profile and organization rebuild,** then test whether organizations claim their pages. The 10/20 board held back further organization features (talent search, org cohorts, per-org MCP) until there's a paid pilot, or 5 claims and 2 embeds within 30 days.
4. **Grow job coverage toward the long tail.** On 10/22 coverage was estimated at about 5.6% of WNY openings, mostly large employers.
5. **Turn search reach into participation.** Search impressions grew from 1,246 to 5,253 per 28 days, but the profile, alert and MCP numbers are near zero. The next measure of success is visitors who come back or sign up, not impressions.

## The September epics

[#43](https://github.com/rhinehart514/Buffalo-Projects/issues/43) reset the roadmap into six epics. They're all still open, with no issue activity since 9/21. Their boundaries remain useful. Their dated targets have expired.

| Epic | Owns | Status 11/2 |
| --- | --- | --- |
| [#44 City data](https://github.com/rhinehart514/Buffalo-Projects/issues/44) | Event acquisition, refresh, change history | Running daily. Change history and closed-job pages are live. |
| [#45 Public protocol](https://github.com/rhinehart514/Buffalo-Projects/issues/45) | Public read composition and contracts | `/mcp` serves jobs, events and network reads together. |
| [#46 Weekly production](https://github.com/rhinehart514/Buffalo-Projects/issues/46) | Ship-or-open record | `weeklyProduction/` and its MCP tools exist. Real weekly records haven't been verified. |
| [#47 Rolling participation](https://github.com/rhinehart514/Buffalo-Projects/issues/47) | Individual enrollment around Projects | Weekly nights run. There's no individual start-date model. |
| [#48 Science fair](https://github.com/rhinehart514/Buffalo-Projects/issues/48) | Exhibits and visitor follow-up | `exhibits/` and its MCP tools exist. No public day is scheduled. |
| [#49 Intent and distribution](https://github.com/rhinehart514/Buffalo-Projects/issues/49) | Public asks, partner feeds | `projectAsks/` exists. No partner feed. |

[#50](https://github.com/rhinehart514/Buffalo-Projects/issues/50) is still open, but its premise is resolved: the "Jobs snapshot deploy credential" blocker. Snapshots now publish through Cloud Storage and a deploy hook, and production served a same-day snapshot on 11/2. **Close it once the next unattended refresh is confirmed.** Issues #73–87 (9/25 audit findings) remain open and untriaged against current code.

## Possibilities kept open

These are recorded so they aren't rediscovered or quietly treated as approved:

- **A conversation layer:** object threads, a Slack bridge or digest, or an open-source chat base. Compare against real participation and moderation load first.
- **Jobs before they're listed.** State pending liquor licenses (data.ny.gov `f8i8-k2gm`) update daily and lead restaurant hiring. IDA project data lags 1–2 years but records promised jobs. Notes are in `founder/research/jobs-before-listed/`.
- **Organization-led participation,** such as a season of challenges drafted from an org's own postings. A private draft for one partner exists in `founder/season-43north/`.
- **A personal agent, procurement and manufacturing matching, licensed labor-market enrichment.** Each needs its own scope, source access, economics and evidence.
- **The Project model and agent delegation** ([spec](../design/project-model-and-agent-tasks.md)) stay internal behind `PROJECT_MODEL_BUILDER_IDS`. Opening them to participants is a separate decision.

## Working rules

- Name one owner for each change to a shared contract.
- Merge in this order: contracts with compatibility tests, then domain behavior, then adapters and projections, then UI.
- A passing change isn't a weekly shipment. A weekly output must be independently useful to someone.
