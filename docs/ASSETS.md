# Assets — non-derivable holdings

What Buffalo Projects holds that cannot be regenerated from the repo.
Created by observation 2026-06-10 during a feature-ideation run. Update on
events (a builder publishes, a citation appears, a channel converts), not on
a schedule. Anything below marked **unverified** has not been confirmed
against a live source.

## Customers / users
- **Zero real builders.** Live and deployed, but pre-outreach. As of
  2026-06-14 the founder's own page is live (`/b/jacobrhinehart/json` =
  HTTP 200, GitHub linked) but its real projects are private, so no
  non-empty *public* builder page exists yet. Prior "404" readings used the
  wrong handle (`jacob-rhinehart`, hyphen). The dogfood gate in
  The dogfood gate is one visibility toggle from open.
- No revenue. Nothing is priced or charged.

## Accumulated data
- None from users yet. The schemas, actor-attribution model
  (manual / github / cli / mcp / agent per work entry), and evidence-graph
  machinery exist, but the stores are empty of real records. This is the
  asset the product is *designed* to accumulate; today it holds none.

## Listings & citations
- npm package `buffalo-projects-mcp` is published (**unverified** download
  counts — assume negligible).
- AI crawlers (GPTBot, ClaudeBot, Perplexity) have been allowed since
  2026-06-02. No observed citation of buffaloprojects.com in any AI answer
  (**unverified** — never checked systematically).
- Not listed in the MCP registry (**unverified** — worth checking; registry
  held ~9,650 servers as of May 2026).

## Relationships & territory
- Buffalo, NY territory and the founder's presence in it. Named, researched
  channel contacts (UB Hacking faculty advisors, MakeOpenSource officers,
  UB ACM, 416 Devpost teams from UB Hacking Fall 2025) — researched
  2026-06-08, **not yet activated**: no outreach sent, so these are leads,
  not relationships.
- X handle `@buffaloprojects`; founder LinkedIn/X as organic channels.
- Context worth dating: 43North announced its wind-down 2026-05-27 (final
  competition fall 2026, ends 2027); its successor foundation assigns the
  talent pillar to TechBuffalo, with no per-builder artifact layer in the
  announced plan. A regional reorganization window, not a holding.

## Working automation
- GitHub webhook + daily sync cron converting pushes/releases to work
  entries, idempotent. CLI (21 commands) and MCP server (20+ tools, app
  card) shipped. These are derivable (code), listed here only because the
  *publish state* (live deployment, OAuth apps, Vercel config, Firebase
  project) takes real time to recreate.

## Honest summary
Until builder #1 publishes, nearly everything this product holds is
derivable — code anyone with the same tools could rebuild. The non-derivable
ground today is: the Buffalo territory + named channel research, the npm
listing, and the founder's time. Every feature bet should be read against
that: features that start the accumulation loop (records, attestations,
citations) convert derivable ground into non-derivable ground.
