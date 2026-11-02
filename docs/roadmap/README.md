# Roadmap

Where things stand and what matters next. Reviewed November 2, 2026. Decisions behind this live in the [operating model](../product/operating-model.md). Day-to-day plans, drop calendars and research stay in the untracked `founder/` folder.

## Where things stand

| State | What |
| --- | --- |
| **Live and used** | Map homepage; jobs (2,768 from 47 sources on 11/2, refreshed daily); events; job collection pages (role, pay, town, employer, internships, part-time, remote); monthly jobs reports (Aug–Oct) and the Tech Hiring Pulse; `/data/jobs` open data; public MCP (`/mcp`, 22 read tools); `llms.txt`. |
| **Live, little or no outside use yet** | Profiles (`/b/[handle]`); organization pages with claim and corrections; the Grid (`/app/import`); vouches; `/shipped`; email-only alerts; `/vision`; `/chat`; Spaces; cohorts and the weekly night pages. In late October GA4 showed about 120 sessions per 28 days, and one recent non-admin signed-in account. |
| **Built, not merged** | Five open PRs: #197 ship authorship, #201 shared project status, #210 and #211 student internship matching and campaign, #212 indexing and analytics. The last may be superseded by the 11/2 merge. |
| **Local only** | The profile and organization rebuild sits in `stash@{1}`, uncommitted: pulse, grouped roles, since-you-were-here and the owner panel, with `docs/design/profiles-rethink.md` and `apps/web/src/record/` as untracked files. Related design work is in `stash@{0}`. Every older branch tip is kept under `refs/archive/` after the 11/2 cleanup. |
| **Not built** | Weekly digest and question bot for the WNY Slack; check-in at the door; "opening soon" pages from state liquor-license filings; a paid institutional offer. |

## What matters next

1. **Make the daily refresh reliable.** It's the product's heartbeat. It failed validation for four days in a row (10/30–11/2). Watch the next runs, and decide whether data-dependent tests should block publishing at all.
2. **Restore email from the refresh runner.** Alert digests and failure alerts from the Mac need the real SMTP or Resend values (see [release](../runbooks/release.md)). Without email, nothing brings people back.
3. **Ship the profile and organization rebuild,** then test whether organizations claim their pages. The 10/20 board held back further organization features (talent search, org cohorts, per-org MCP) until there's a paid pilot, or 5 claims and 2 embeds within 30 days.
4. **Grow job coverage toward the long tail.** On 10/22 coverage was estimated at about 5.6% of WNY openings, mostly large employers.
5. **Keep the search-impressions goal honest.** About 4k per 28 days at the end of October, against a stated 100k by 11/30. A 10/30 audit judged that unreachable (about 27k).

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
