# Artifact Frontier

**Last updated:** 2026-05-24

## Source

Active branch from `.founder-core/frontier.md`: **Build the proof flywheel** — founder publishes builder #1 today, then reach UB Hacking carrier network with that real page.

Constraint: every artifact must drive proof-page publishing. Generic content is wrong. No artifact survives without an explicit route-back to the publish flow.

## Candidates

| # | Artifact | Category | Audience | Why it could work | Build scope | Route-back | Signal |
|---|---|---|---|---|---|---|---|
| 1 | Founder's `/b/[founder-handle]` proof page | Serious / operator | UB Hacking participants, UB ACM, builders | The product proves itself. One real sendable link replaces 100% of the homepage's current claim. | 30 min (publish via existing flow) | This IS the route-back — the publish flow at /signup | Builder #1 exists. Time-to-publish measured. |
| 2 | After-the-Hackathon Starter Pack | Buyer-specific | UB Hacking 2025 Devpost teams (10 named teams) | Converts a frozen Devpost into a Buffalo Projects page in 3 minutes. Useful even if they don't sign up. | 2 hrs after #1 (one page at `/after-the-hackathon` or PDF) | Direct link to /signup, embedded founder page as example | ≥1 Devpost team publishes within 7 days |
| 3 | Devpost-rot grader | Playful / weird public | Devpost users, Buffalo X/LinkedIn audience | Paste a Devpost URL → get a "rot score" (last commit age, demo link health, view count proxy). Memorable. | 4 hrs (static page + URL parser, no auth) | "Stop the rot → publish a proof page" CTA | Shares, page views, signups attributed to grader |
| 4 | Is-Your-Devpost-Rotting diagnostic | Diagnostic | Same as #3, lighter | 5-question quiz: "Has anyone visited your Devpost in the last 30 days?" etc. End with "Publish a proof page" | 90 min (form + 5 questions + result page) | Direct /signup CTA | Quiz completions, signups |
| 5 | Buffalo Shipping Index | Data | Buffalo founders, press, UB administration | Public count of student projects shipped/week in Buffalo (UB Hacking output, GitHub Buffalo orgs, course projects). Civic-pride artifact. | 6 hrs initial + maintenance (data pull + simple page) | "See builders behind the number → /discover" | Press pickup, link shares |
| 6 | Founder-led build log (X/LinkedIn post) | Founder-led | Buffalo builder/founder/AI Twitter | "I built a proof-page network. Dogfooding it today — here's mine. After the demo day, where does your project live?" | 20 min (the post + the link to #1) | The founder page link, then /signup | Replies, reposts, signups attributed |
| 7 | Buffalo Build Roll | Community | Buffalo college builders | Weekly "what shipped this week in Buffalo" digest pulled from new /b/[handle] pages | 90 min initial + 30 min/week | Each item links to a real builder page | Subscribers, page views per issue |
| 8 | Before/after proof memo | Proof | UB Hacking org, ACM officers | One-page side-by-side: a frozen Devpost vs. the same project as a Buffalo Projects page (using a real published team's permission) | 1 hr (after Devpost team #1 publishes) | Embedded link to both | Reply rate from carrier orgs |
| 9 | Hire-by-shipped-work 1-pager | Sales / proposal | Buffalo-area recruiters at startups (Odoo, ACV, Campus Labs, etc.) | "Search builders by what they shipped, not what they wrote on LinkedIn." Pricing TBD. | 2 hrs (after 5+ real builders to show) | /discover/signup for orgs | Demo requests from named recruiters |
| 10 | Public RatRadar-style "Buffalo Build Pulse" | Public / playful | Buffalo X/LinkedIn, local press | Public live counter: "X student projects shipped this week," with last 5 names | 3 hrs (counter + names from new /b/ pages) | Each name links to their page | Shares, embedded into UB site or local press |

## Best same-day artifact

**#1 — Founder's `/b/[founder-handle]` proof page.** 30 minutes. No new build. Validates the activation flow. Becomes the example for every other artifact. Without this, every other artifact is unsourced.

## Best buyer-facing artifact

**#2 — After-the-Hackathon Starter Pack.** UB Hacking Devpost teams are the named ICP. The pack converts their frozen Devpost into a live proof page in 3 minutes. Useful in their hands even if they never sign up.

## Best weird / public artifact

**#3 — Devpost-rot grader.** Memorable, shareable, ties directly to the proof-page wedge. PARKED until #1 is live and #2 is in distribution. Same-day this would be escapism. Reopen on signal that DM channel is too narrow.

## Recommended active artifacts

1. **Founder's `/b/[handle]` proof page** (ship today, 30 min)
2. **After-the-Hackathon Starter Pack** (ship within 48h of #1, 2 hrs)

Everything else is parked.

## Parked artifacts

| Artifact | Reopen trigger |
|---|---|
| Devpost-rot grader | DM channel stalls (<1 reply by 2026-05-31) OR ≥3 Devpost team publications confirm hackathon ICP is real |
| Is-Your-Devpost-Rotting diagnostic | Same as grader; pick one, not both |
| Buffalo Shipping Index | After 10 real builders exist (data has integrity) |
| Founder-led build log post | Within 48 hrs of #1 going live (not before — empty post is escapism) |
| Buffalo Build Roll | After 5 real builders exist (issue #1 has content) |
| Before/after proof memo | After first Devpost team publishes |
| Hire-by-shipped-work 1-pager | After 5+ real builders, org-side push begins |
| Buffalo Build Pulse counter | After 10 real builders + verified press interest |

## Maintenance cap

Total ongoing artifact maintenance budget: **2 hours per week**. Most parked artifacts above blow this cap if all activated — that is intentional. Reopen one at a time, on signal, not all at once.

Active artifacts maintenance:
- Founder's page: 15 min/week (keep milestones current)
- After-the-Hackathon pack: 0 once shipped (static)

## Transposition patterns applied

- internal intelligence (the publish flow) → public artifact (the founder's own page)
- workflow tool (publish-a-proof-page) → diagnostic (Is Your Devpost Rotting?)
- serious B2B product (org Discover) → playful artifact (Devpost-rot grader)
- data source (new /b/ pages) → public ranking (Build Pulse counter)
- sales pitch (search by shipped work) → 1-pager (Hire-by-shipped-work)

## Route-back contract

Every artifact above terminates in one of two endpoints: `/signup` (for builders) or `/discover/signup` (for orgs). No artifact is a detached stunt. The grader, the diagnostic, the Pulse counter — each is a wedge into one of the two signup flows. Artifacts without a /signup or /discover/signup CTA are rejected.

## Next primitive

`/motion` — read `.founder-core/artifacts.md` for the recommended active artifacts (#1 and #2) and turn them into a shippable build / sell / launch motion.

## History

- 2026-05-24 — Generated 10-category frontier anchored to active branch "proof flywheel." Recommended: founder's own /b/[handle] (same-day) + After-the-Hackathon Starter Pack (48h). 8 artifacts parked with explicit reopen triggers. 2-hour/week maintenance cap set.
