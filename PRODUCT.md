# PRODUCT.md

> Living notebook. Strategy (thesis, feature inventory, language) lives in `PRODUCT_DIRECTION.md`.
> This file captures current state, bets, and what's actually being worked on.
> Updated: 2026-04-10

## Frame

> Last updated: 2026-04-18. Reframe: GitHub-forward portfolio → open-source accelerator platform for student entrepreneurs. Path A (multi-year platform build, waved).

**The thesis:** WNY student entrepreneurs — at any stage, including pre-launch with nothing shipped yet — need structured weekly motion, a public record of their arc, a circle that vouches for them as people (not just their output), and a continuous flow of local opportunities, mentors, and customers. Buffalo is the open-source accelerator that provides all of this: always-on (no cohort gates), public by default, contribution-compounding, multi-sided, built so the student's page grows _through_ participation, not as a prerequisite.

**The pivot from prior frame:** Earlier version was a proof-of-work portfolio platform (GitHub-forward). That framing excluded ~90% of the target audience because student entrepreneurs at the pre-launch stage _have no proof of work yet_. An accelerator's job is to take people with nothing and give them the path. Evidence emerges through the weekly motion, not at the door.

**Who specifically:** A student entrepreneur at a WNY university (UB, Canisius, Buff State, D'Youville, ECC, Niagara, Medaille) building _something real_ — a D2C brand, a campus service, a content product, a community, a nonprofit, a software app. They may have a thesis and nothing shipped; a waitlist; a working prototype; or revenue. All stages served. GitHub is one optional evidence source among many.

**The one thing nothing else does:** An open-source accelerator where your weekly motion becomes your public credential. No cohort application. No closed dealflow. Anyone contributes opportunities, mentors, resources. Students show up, check in weekly, get matched to real WNY opportunities, get vouched for by real people, compound a public arc. Distinct from: YC (closed cohort, equity, national), LinkedIn (resume theater, no motion signal), portfolio tools (assume output), job boards (assume finished product).

**What this refuses:** Not cohort-based. Not equity-taking. Not national (WNY density is the moat). Not a resume builder. Not GitHub-only. Not a course. Not a Discord. Not a pitch-comp platform.

**Expansion path (see Wave Plan):** Wave 1 builder core → Wave 2 opportunity marketplace → Wave 3 mentor layer → Wave 4 ecosystem + content → Wave 5 contribution + governance → Wave 6 platform extension. Each wave opens a new side of the platform and is gated by the prior wave's validation.

**Why now:** Application black holes (242 apps per opening, 0.4% callback). AI resume inflation has destroyed polish as signal. WNY tech ecosystem has hit density (43North, TechBuffalo, Code Buffalo, 8+ universities, 50k+ students) but lacks connective tissue. The community exists. The infrastructure doesn't.

**Falsification:** Wave 1 fails if WNY student entrepreneurs won't adopt a weekly check-in rhythm even when the UX is right. Path A fails if validated Wave 1 doesn't attract mentor/org supply by month 6.

## Current Bet (Wedge — Wave 1)

**The weekly check-in is the wedge.** Every week, every builder posts what they shipped, what they learned, what they're stuck on, and what they're asking for. That single behavior creates the content of their public page, the signal for matching, the hook for mentors, and the evidence that compounds over time. Wave 1 ships _only_ the surfaces needed to make that behavior real and rewarding. Everything else is downstream.

## Strategic Path

**Path: A — Multi-year platform build.** Full open-source accelerator platform across ~200 surfaces, 5 user types (builder, mentor, partner org, contributor, admin), sequenced into 6 waves over 18–36 months. Vision committed 2026-04-18.

**Known open constraint:** team + funding. Solo founder can ship Wave 1. Wave 2+ requires a second engineer or 6–9 months. Wave 3+ requires a team of 3–5. To be resolved in parallel with Wave 1 execution. If unresolved by Wave 1 gate, the platform plan stalls at Wave 2.

## Wave Plan

| Wave                              | Months | Surfaces                                                                                                                                                                                         | User types                             | Validation gate                                                                     |
| --------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------- | ----------------------------------------------------------------------------------- |
| **1 — Builder core**              | 1–3    | `/dashboard/week`, `/dashboard/bet`, `/dashboard/projects`, `/dashboard/circle`, `/b/[handle]` motion-first redesign, `/b/[handle]/week/[n]` permalinks, `/api/evidence/url`, onboarding rewrite | builder, admin                         | 20 active builders, 60%+ weekly retention over 4 weeks, 5 builders with 8+ week arc |
| **2 — Opportunity marketplace**   | 4–6    | `/orgs/[slug]/dashboard`, `/orgs/[slug]/opportunities/*`, `/api/builders` search (ceiling Move 2), match engine, `/o/[slug]` shareable pages, `/contribute/opportunity`                          | + partner org, opportunity contributor | 10 orgs posting, 30 matches, 5 closed engagements                                   |
| **3 — Mentor layer**              | 7–9    | `/mentor/dashboard`, `/m/[handle]`, `/dashboard/mentors`, `/contribute/mentor`, matching                                                                                                         | + mentor                               | 20 mentors, 50 sessions logged, positive NPS both sides                             |
| **4 — Ecosystem + content**       | 10–12  | `/builders` directory + filters, `/leaderboard`, `/launches`, `/now`, `/stories`, `/events`, `/blog`, `/partners`, `/map`, `/resources`                                                          | + ambient (public, press, researchers) | Sustained organic traffic, non-WNY inbound, press/university coverage               |
| **5 — Contribution + governance** | 13–15  | `/contribute/*`, `/contribute/proposals`, `/contribute/governance`, RFC flow, `/data/*`, public API docs                                                                                         | + external contributor                 | 5+ external contributors, 2+ accepted RFCs, working governance                      |
| **6 — Platform extension**        | 16–18+ | Connectors (Stripe, Notion, Figma, Substack, X, LinkedIn, Instagram), mobile, `/embed`, full public API, webhooks, extensions, bots                                                              | + developers, integrators              | Cash-flowing or funded, measurable network effects                                  |

**Cross-cutting (every wave):** auth consolidation, observability (telemetry, error tracking, uptime), Firestore indexing + rules at scale, security + audit logs, performance, accessibility, legal, admin panel evolution, moderation tooling.

**Gates are hard.** If a wave misses its gate, we diagnose before advancing. No parallel wave work.

## State (2026-04-09)

**Built and live:** project page (`/b/[handle]`), GitHub sync + webhooks, vouch collection, opportunity feed, view analytics, badges, weekly digest, cohort gating, dashboard hub, auth (LinkedIn + email), admin panel, workspace (cohort), structured JSON endpoint (`/b/[handle]/json` — Schema.org ProfilePage, edge-cached, respects privacy controls).

**Shape of recent work:** the last ~15 commits are landing page rewrites, lint/format/dead-code passes, doc purges, MCP server plumbing, and one cohort CTA tweak. **None of them touched the core acquisition or activation loop.** Polish phase, not progress phase.

**Working tree right now:** `.claude/` eval and plan state deleted (housekeeping); `scripts/seed-opportunities.ts` is **untracked** — opportunities is core (w5) per founder-priorities, so an unmerged seeder is a signal worth resolving.

**Distance from a real user:** unknown. No `/see` walk logged this session. No `/demand` verdict. Score is implicit, not measured.

## Active Predictions

_(empty — log with /predict)_

## Kill Candidates

- **MCP server work** (commits 39ba8b6, 0d4d8c9, 997567e). Does this touch revenue or the wedge? If a Claude integration doesn't help one Buffalo builder get recognized faster, it's overhead. Flag for review.

## Notes

### 2026-04-10 /founder bucket breakdown

**Systems** (load-bearing)

- Firebase Auth + LinkedIn OAuth — **load-bearing**. Works, split properly, don't touch.
- Firestore data layer (database/ split) — **load-bearing**. God object properly decomposed. Re-export shim in place.
- GitHub sync + webhooks — **load-bearing**. Core to the "updates itself" promise.
- Next.js app router + middleware — **load-bearing**. Standard, no issues.

**Systems** (verdict: cut)

- MCP server (packages/mcp-server, 339 LOC, 3 commits) — **over-engineered**. Claude integration for a product with no confirmed users. Overhead.
- Classes/classService — **over-engineered**. Full classroom system (roster, join, classId routes). Not on wedge, not mentioned in frame. Dead weight.

**Features** (keep)

- Project page `/b/[handle]` — **keep**. The wedge. GitHub activity, vouches, language bar, body of work, journey. This IS the product.
- Auth flows (signin, signup, join w/ invite) — **keep**.
- Dashboard hub — **keep**. Home base after login.
- Admin panel — **keep**. Needed for ops.

**Features** (compound)

- Opportunities (public board + dashboard + apply + save + admin CRUD + seed script) — **compound**. 17 files, full pipeline, declared w5 core. Seed script sitting untracked. One week of polish + real data makes this the second leg of the wedge.

**Features** (cut)

- Mentor signup page + API — **cut**. Public form for mentors. No evidence anyone filled it out. Cohort artifact.
- For-organizations page + org signup — **cut**. B2B pitch page from a prior pivot. Nobody's buying.
- Program page — **cut**. Cohort program description. Killed thesis per founder-priorities.
- Cohorts public page — **cut**. Same dead thesis.
- Tools page (dashboard/tools) — **cut**. What tools? For whom?
- AI chat route — **cut**. `/api/ai/chat` — a chat feature nobody asked for.
- LinkedIn share integration — **cut**. 4 route files for sharing to LinkedIn. Premature distribution before product-market fit.
- PDF export + context export — **cut**. Nice-to-have, zero users.
- GBP (Google Business Profile) connect/sync — **cut**. 3 routes. What does this have to do with builder portfolios?
- Digest/weekly email — **cut** until there are users to email.
- Badge endpoints — **cut**. Embeddable badges before anyone embeds them.
- Monitor/check route — **cut**. Monitoring what?

**Micro-features** (keep)

- View analytics + ViewTracker — **keep**. Tells builders someone looked.
- QR button, share button — **keep**. Low cost, supports distribution.

**Micro-features** (cut)

- Screenshot API route — **cut**.
- Builders directory page — **cut**. Empty directory of nobody.
- Coming-soon page — **cut**. Ship or don't.

_(captured via `bin/note.sh` — Claude does not write here directly)_

- 2026-04-10: /ceiling → "Verified talent marketplace where Buffalo orgs post opportunities and get back ranked builders whose work is machine-verified — matched, not applied for." Gap: small (2-3 weeks). Tension: Frame says solo builder portfolio, code says two-sided matching marketplace.
- 2026-04-10: /ceiling (2026 AI world) → "Verified talent credential that AI agents and orgs query instead of reading resumes — structured, machine-readable, continuously-updated proof per builder with an API that answers 'who can do X and how do we know?'" Gap: small (3-4 weeks). Tension: Frame says portfolio page, code says talent intelligence API. Move 1: ship /b/[handle].json endpoint (one afternoon).
- 2026-04-10: /ceiling (bridge features) → "AI-queryable verified talent marketplace." 6 primitives compose into it. Gap: 3-4 weeks, 3 structural moves. Tension: Frame says portfolio, code says two-sided matching with machine-verified credentials.
- 2026-04-10: Move 1 shipped — `/b/[handle]/json` is live. Every builder page is machine-queryable (tags, GitHub stats, vouches, projects, work log). Schema.org ProfilePage format, 5 min edge cache. Move 2: `/api/builders/search` (search by tags/skills/activity). Move 3: org self-serve onboarding (post needs, see matched builders).

### /namer 2026-04-10

current: Buffalo Projects
verdict: rename
reason: "Projects" is dead weight — generic noun, collides with municipal/civic search results ("buffalo projects" = public housing, urban development). "Buffalo" alone is the brand; the product already acts like it. The branding-together ask points at "Buffalo" as a namespace: Buffalo page, Buffalo vouch, Buffalo opportunity.
domain check:

- buffalo.dev — connection refused (possibly unregistered, possibly parked)
- buffalobuild.com — 404 (likely available)
- thebuffalo.com — squatter (fingerprint redirect)
- getbuffalo.com — HugeDomains squatter (for sale, likely $2-5k)
- buffaloprojects.com — current, live
  collisions:
- Buffalo city civic programs — "buffalo projects" returns public housing and urban development
- No direct product competitor named "Buffalo" in builder/portfolio space
  alternatives:

1. Buffalo (standalone) — the product already uses this in copy. "I'm on Buffalo." Domain: buffalo.dev (uncertain), buffaloprojects.com (owned). Cleanest namespace.
2. Buffalo Build — verb not noun, imperative. "Buffalo Build page." Domain: buffalobuild.com (likely available). Best domain availability.
3. Buildfalo — portmanteau, "build" + "buffalo." Memorable, distinct, zero collisions. Domain: buildfalo.com (unchecked). Risk: sounds cute, may not match the tone.

- 2026-04-13: 2026-04-13: /design home page — Hero+CTA+scroll pattern, primary: product screenshot of builder page, feel: warm/direct/fast. Removed mentor/org CTA (dead thesis). Reframed away from GitHub-specific to any-builder differentiation through proof of work.

- 2026-04-13: 2026-04-13: /design full product surface — broadened from dev-builder to any college student. Renamed 'Buffalo Projects' → 'Buffalo' across all surfaces. Home page: cohort-first pitch (Summer 2026, 20 spots, free). Onboarding: 3 tracks (Builder/Creator/Explorer) replacing 2. Dashboard: 'Add what you're working on' before 'Connect GitHub (optional)'. SEO: student accelerator keywords replace developer portfolio. Emails updated. Track type extended (backward-compatible with existing 'operator' data).

## Signals

_(captured via /scout)_

- 2026-04-12: /discover verdict: PIVOT — pain is real and documented, but demand for Buffalo's specific framing (WNY-local, vouch-verified, auto-sync portfolio) requires narrowing the entry point to WNY orgs seeking proof-of-work candidates, not cold self-taught developers building solo profiles. (top evidence: https://fortune.com/2025/12/18/tech-hiring-slow-but-not-fully-stalled-exclusive-codepath-data-new-secret-to-land-tech-role/)

## Positioning

Last written: 2026-04-10 via /storyteller

### One sentence (the dinner party)

Your GitHub repos already prove you can build — Buffalo turns them into a project page that updates itself, so you stop rewriting portfolios and start getting found.

### One paragraph (the cold DM)

You shipped a real project. It's on GitHub. But nobody sees it because your portfolio is six months stale and your resume doesn't speak code. Buffalo connects to your GitHub and generates a project page that stays current — every push, every language, every commit streak, visible without you touching it. Other builders vouch for your work. Opportunities come to you, filtered by what you've actually built. Your work is the resume. Everything else is theater.

### One tweet (the distribution surface)

Your portfolio is already stale. Buffalo syncs your GitHub and builds a project page that updates itself. No Notion template. No "update my site" guilt. Your commits are your resume — live.

### Notes

- KILLED: "builder culture" — generic persona, replaced with specific mechanism language
- KILLED: cohort-first CTA — dead thesis still in the hero, conflicts with solo-first frame
- KILLED: cycling manifesto beliefs — "Building is the credential" etc. are bumper stickers, not product copy
- FLAGGED: "Free and open source" in meta — price is not positioning
- FLAGGED: "Rooted in Buffalo. Open to everyone." — local-and-universal hedge that lands as neither
- First /storyteller run, no prior tiers to compare against

## Stage

**SKELETON** — advancing toward WORKING

Evidence: The product surface exists on production (buffaloprojects.com). Auth flows (signup, signin, join-with-invite, LinkedIn OAuth) function. The landing page renders a clear value proposition. The builder profile page route (`/b/[handle]`) exists with full server-side rendering, GitHub activity, vouches, language bar, journey, body of work. The opportunities board renders with proper empty state. Auth guards redirect correctly with preserved redirect params. Vouch deep links handle invalid tokens gracefully. 404 pages exist and display properly.

However: zero builder profiles exist in production. The opportunities board is empty. No user has completed the end-to-end flow (signup → create profile → get a `/b/[handle]` page). The product shape is complete but no value has been delivered to any human.

## Surface

**What a new user can do (production, 2026-04-12):**

- View a landing page with clear positioning: "Your work is the resume. Everything else is theater."
- Navigate to signup (email + password or LinkedIn OAuth)
- Browse an empty opportunities board with proper empty-state messaging
- View 404s for any builder profile (none exist)

**What appears complete:**

- Landing page (desktop and mobile) — clean, readable, two CTAs, "How it works" 3-step, audience personas, testimonials
- Auth flow — signup, signin, forgot password, LinkedIn OAuth, invite-based join
- Auth guards — protected routes redirect to signin with `?redirect=` preserved
- Error states — invalid vouch tokens, nonexistent profiles, generic 404s all handled
- Mobile responsive — hamburger menu, stacked layout, readable at 375px

**What appears incomplete or blocked:**

- Opportunities — page exists, board is empty, "No opportunities yet. Check back soon." No seed data in production.
- Builder profiles — the wedge feature has no live instances. `/b/[handle]` renders 404 for every handle tested.
- `/builders` directory — redirects to homepage (effectively removed)
- Legal pages (`/legal/terms`, `/legal/privacy`) — 404 in production. No link to them from the current landing page footer, but the code references them.

**What the product appears to be from the surface:**
A pre-launch portfolio platform for non-traditional builders, promising auto-updating project pages from GitHub activity with peer vouches. Currently an attractive shell awaiting its first user.

## System

**Core objects (5):**

1. **Builder** — the primary identity. Handle, tags, GitHub stats, privacy, social links, projects subcollection, milestones, vouches. Contains cohort/pod fields from a dead thesis.
2. **Project** — subcollection of Builder. Title, description, privacy, GitHub repo link, share token.
3. **Opportunity** — standalone collection. Types: internship/job/grant/mentorship/event/resource/collaboration. Application pipeline exists.
4. **Vouch** — token-based. Builder requests vouch via generated link. Author fills in name, role, text.
5. **Organization** — type/status/members/slug. Two-sided: orgs post opportunities, builders apply.

**Main relationships:**

- Builder → has many Projects, Milestones, WorkEntries
- Builder → receives Vouches (via token)
- Organization → posts Opportunities
- Builder → applies to Opportunities (OpportunityApplication)
- Builder optionally belongs to Pod (cohort structure, deprecated)

**What the system appears built for:**
A two-sided talent marketplace where builders maintain verified credential pages (GitHub-synced, vouch-backed) and organizations post opportunities. The system encodes a stronger opinion than the surface currently expresses — it contains org onboarding, opportunity applications with status tracking, builder search, and machine-readable JSON credentials.

**Notable system primitives:**

- WorkEntry (multi-source activity log: GitHub commits, releases, GBP reviews, LinkedIn imports, manual)
- Milestone (project-linked progress entries, feeding the "journey" section)
- JSON credential endpoint (`/b/[handle]/json` — Schema.org ProfilePage, edge-cached)
- View tracking and analytics
- Invite token flow (admin accepts application → generates token → `/join?token=` creates Firebase Auth account)

## Declared Story

**What the docs/copy say the product is:**

- Landing page: "Your work is the resume. Everything else is theater." — a living portfolio that updates from GitHub, witnessed by real collaborators.
- PRODUCT.md Frame: for self-taught/non-traditional builders in WNY who feel invisible. Solo-first, GitHub sync + vouches + live preview.
- Positioning: "Buffalo turns [GitHub repos] into a project page that updates itself."
- README: "Buffalo Projects — Your work is the resume" (builder portfolio, developer portfolio, GitHub portfolio, Buffalo NY)

**Who it says it is for:**
Builders, Founders, Operators, Creatives — "Anyone who ships."

**What stage it claims:**
PRODUCT.md says "building." Landing copy says "building in public" and "Get early access" on signup — implying pre-launch.

**What promises it makes:**

1. Your page updates itself from GitHub
2. Real people vouch for your work
3. You get found/discovered by founders, hiring managers, collaborators
4. Opportunities matched to what you build

## Mismatches

1. **PRODUCT.md "State" says features are "built and live" — surface shows zero live instances.** The state section lists project pages, GitHub sync, vouch collection, opportunity feed, badges, weekly digest as "built and live." In production, zero builder profiles exist, zero opportunities are listed, and the `/builders` directory redirects to homepage. "Built" may be accurate at the code level. "Live" is not — no user has activated any of these features.

2. **Opportunities declared "w5 core" — production board is empty.** PRODUCT.md and founder-priorities describe opportunities as the product's second leg. The board renders with a clean empty state but contains no data. The seed script (`scripts/seed-opportunities.ts`) remains untracked per the last PRODUCT.md update.

3. **Killed cohort thesis leaks through active surfaces.** The join page without a token says "Apply for the next cohort" (links to `/signup`). Builder type includes `mode: "solo" | "cohort" | "alumni"`. The `acceleratorService` name itself encodes the old thesis. The Frame says "solo-first" — the system still encodes cohort primitives as first-class.

4. **Landing page testimonials cite "Early builder" — there are no builders.** Two blockquotes from "Early builder" appear in the "From the community" section. These appear fabricated or aspirational given zero builder profiles exist in production.

5. **"650+ student orgs" and "HIVE" brand running on localhost:3000.** The local dev server at port 3000 serves a completely different product (HIVE — student engagement polls/brackets/RSVPs from `/Users/laneyfraass/REB`). This is not a Buffalo Projects issue per se, but means local development of Buffalo Projects is not currently possible without starting its own dev server separately.

6. **JSON credential endpoint (`/b/[handle]/json`) declared "shipped" — untestable with zero profiles.** Move 1 of the ceiling direction is marked as complete, but the endpoint cannot return meaningful data when no builders exist.

7. **`/api/builders` returns 404 in production.** The builders search API, listed as Move 2 of the ceiling direction, does not exist as a functional endpoint.

## Current Reality

- The product is a well-structured pre-launch skeleton deployed to production at buffaloprojects.com. It has clear positioning, working auth, and proper error handling across surfaces.
- Zero humans have used the product. No builder profiles, no opportunities, no vouches exist in production data.
- The codebase encodes a more ambitious product (two-sided talent marketplace with machine-readable credentials) than the surface currently expresses (portfolio page generator).
- The last 10 commits (since 2026-04-10) are housekeeping: coverage thresholds, formatting, test fixes, dead code removal, metadata updates. No product-facing changes.
- The local dev server (port 3000) is occupied by a different project (HIVE/REB), making local Buffalo development require an explicit port override or killing the other server.
- PRODUCT.md's declared state ("built and live") overstates reality. The code exists. The features render. No user has activated them.

## Scope

## Scope

**Version:** Wave 1 — Builder core
**Cut on:** 2026-04-18
**Release type:** Wedge — tests whether the single load-bearing behavior of the open-source accelerator (weekly check-in by WNY student entrepreneurs at any stage) is real, on the narrowest coherent surface that could compound into the rest of Path A.

**Release claim:**
Wave 1 exists to prove that WNY student entrepreneurs — including those who have nothing shipped yet — will adopt the weekly check-in as their primary cadence, by providing the smallest coherent surface where they can state a bet, post weekly motion, attach any URL as evidence, and see it compound into a public page that honors pre-launch work.

**IN** (4/5):

- **Builder posts a weekly check-in (shipped / learned / stuck / asking) and it renders immediately on their public page with a shareable permalink.** — Cites Frame: "The weekly check-in is the wedge. Every week, every builder posts what they shipped, what they learned, what they're stuck on, and what they're asking for." This is the wedge behavior.
- **Builder states a bet (one-paragraph thesis + why-now + who-for) and can edit it; bet renders as the frame on their public page, above weekly motion.** — Cites Frame: "built so the student's page grows through participation, not as a prerequisite." Without the bet, week-1 posts from a pre-launch student are contextless. The bet is how "I interviewed 3 people" becomes meaningful.
- **Builder attaches any URL as evidence to a project or check-in; OG metadata is auto-captured and the entry renders on the public page regardless of source.** — Cites Frame: "GitHub is one optional evidence source among many." Makes the product usable by non-dev student entrepreneurs on day one.
- **Public page `/b/[handle]` is redesigned motion-first: bet above the fold, this week's check-in as hero, journey view below, evidence + vouches as supporting. GitHub-specific components are demoted or hidden for builders without GitHub connected.** — Cites Frame: "a public record of their arc" + refuses "GitHub-only." The page is the artifact that recruits the next builder and feeds Wave 2's org demand.

**OUT:**

- **Screenshot capture on URL evidence** — Puppeteer/Browserless infra, storage, queues. OG scrape alone covers ~80% of visual evidence. Defer. **Return trigger:** a specific class of evidence (e.g., Stripe dashboards, Figma files without OG tags) is repeatedly needed by live builders.
- **Active vouch-collection as measured behavior** — existing vouch UI stays functional, but requesting/receiving vouches is not a Wave 1 success criterion. **Return trigger:** check-in behavior is proven and we move to optimizing trust signals.
- **Opportunity matching engine + org dashboards + `/orgs/[slug]/*` surfaces** — Wave 2 territory. **Return trigger:** Wave 1 gate hit (20 active builders, 60% retention).
- **Mentor surfaces (`/mentor/*`, `/dashboard/mentors`, matching)** — Wave 3. **Return trigger:** Wave 2 gate hit.
- **Public directories, leaderboard, launches, stories, blog, events, partners, map, `/now` feed** — Wave 4 ambient ecosystem layer. Empty without critical mass. **Return trigger:** Wave 3 gate hit + 50+ active builders.
- **Contribution flow, RFCs, governance, public API docs, data portal** — Wave 5. **Return trigger:** external parties asking how to contribute opportunities or resources.
- **Connectors beyond GitHub (Stripe, Notion, Figma, Substack, X, LinkedIn, Instagram, mobile, embeds)** — Wave 6. URL-paste covers 80% of the use without any connector. **Return trigger:** a specific connector is requested by 3+ live builders.
- **AI annotation suggestions / description generation** — different hypothesis ("will builders accept AI content"). **Return trigger:** curation volume high enough to justify assistance.
- **Streaks / gamification / completion scores / health indicator** — motivation before mechanism. **Return trigger:** retention proven, frequency boost is the actual problem.
- **GitHub sync hardening (webhook signature verification, heatmap drift, topRepos freshness, author attribution)** — 6 known issues documented in session of 2026-04-18. **Return trigger:** a specific live builder files a specific bug.
- **Notification / email digests** — can't nudge users you don't have. **Return trigger:** 10+ active builders and a measured drop-off point.
- **Bet history / pivot log** — secondary surface. **Return trigger:** builders report wanting to show how their thesis evolved.
- **Custom domain support, pro tier, paid anything** — premature. **Return trigger:** free-tier cohort proves retention.

**Proves it when:**
By 2026-07-18, **20 WNY student entrepreneurs** have an active Wave 1 profile (bet filled in + at least one published check-in), **12 of them (60%) publish check-ins in each of weeks 2, 3, and 4** after their first post, and **5 of them reach 8+ consecutive weekly check-ins**. All organic or from direct founder outreach — no synthetic users, no paid incentives. At least **3 of the 5 long-arc builders identify as non-developers** (no GitHub connected, evidence is URLs + manual entries only).

**Primary movement:**
The one behavior: weekly check-in rate per active builder. Baseline: 0 (behavior does not exist today). Target: 60%+ of active builders post a check-in in a given week, measured across weeks 2–4 after signup, sustained.

**Build order:**

1. **System truth first** — introduce `CheckIn` entity (`builders/{uid}/check-ins/{weekKey}`), add `bet` fields to Builder, extend `WorkEntry` with URL-evidence fields. Migration + types before UI. Blocks everything below.
2. **Bet editor** (`/dashboard/bet`) — simplest UI, three fields, saves to Builder. Ships independently.
3. **Weekly check-in surface** (`/dashboard/week`) — the core. Depends on CheckIn entity. Ships with the permalink route `/b/[handle]/week/[weekKey]`.
4. **URL evidence flow** (`/api/evidence/url` + paste UI inside project detail) — depends on WorkEntry schema extension. Ships independently of check-in.
5. **Public page redesign** (`/b/[handle]`) — depends on CheckIn + Bet data existing. Ships last.
6. **Onboarding rewrite** — shifts the landing → signup → first-bet → first-check-in flow. Drops GitHub-first framing. Depends on steps 2 + 3.
7. **Measurement instrumentation** — events for bet-created, check-in-published, evidence-attached, public-page-viewed. Must land with UI, not after.
8. **Cross-cutting (continuous):** auth consolidation check (no new consolidation — just verify invite/email/LinkedIn flow is not drifting), privacy rules for CheckIn, rate limiting on `/api/evidence/url` (scraping abuse).

**System truth required:**

The current data model encodes a cohort-era, output-first product. Wave 1 needs three concrete changes:

1. **`CheckIn` is a first-class entity.** New collection `builders/{uid}/check-ins/{weekKey}` with fields `{ weekOf: ISODate, shipped: string, learned: string, stuck: string, asking: string, publishedAt: Timestamp, visibility: "public" | "private", projectId?: string }`. Existing `WeeklyMilestone` (pod-tied, cohort legacy) is retired, not repurposed — its shape is wrong (`next` vs `stuck/asking`, hard `podId`). Migration: leave WeeklyMilestone collection read-only for any existing data; new writes go to check-ins. Delete type after no reads remain.
2. **`Bet` on Builder.** Add fields `betThesis: string`, `betWhyNow: string`, `betWhoFor: string`, `betUpdatedAt: Timestamp` directly on Builder. Existing `projectTitle` / `projectDescription` are per-default-project and stay (different concept). Bet is builder-level identity.
3. **URL evidence on `WorkEntry`.** Extend the `source` enum with `"url"`. Add optional fields `url: string`, `ogTitle?: string`, `ogDescription?: string`, `ogImage?: string`. Existing `annotation`, `visibility`, `projectId` are reused. Backward-compatible — existing GitHub entries untouched.

Not system truth for this wave: full god-object split, component layer collapse, GitHub sync rebuild, mentor/org schemas, payments, public API. Those belong to later waves or the cross-cutting track.

**Cut line:**

**Screenshot infrastructure on URL evidence.** OG scrape alone captures metadata for 80%+ of likely evidence (Substack posts, Instagram posts, YouTube videos, Product Hunt launches, X posts, Notion docs with public access, landing pages). The remaining 20% — Stripe dashboards, private Figma files, analytics screenshots — usually don't have OG tags anyway and would require user-uploaded images (different feature). Shipping screenshot capture (Puppeteer/Browserless + storage + queue + retries + CDN) is easily 1-2 weeks of infra for a v0.5 feature, and it competes directly with shipping the check-in surface on time. If Wave 1 proves out and builders explicitly request screenshots, it returns as a focused system release (Wave 1.5). Cut now.
## Cut

- Build log framing (Studio v0 prior scope) — superseded by curation framing. Logging is a chore; curation is natural. /think 6-lens convergence, 2026-04-12.
- Build streak / activity grid — motivation, not mechanism. Returns as Studio v1 if curation proves sticky.
- Credential health indicator — second behavior stacked on curation. Returns after proving curation unprompted.
- AI suggestions / description drafting — different hypothesis entirely. Returns as Studio v2.
- Vouch quick action — button relocation, not the bet.
- Proof v0 scope (evaluator-first) — superseded by Studio v0 (builder-first, dashboard-as-product).
- Landing page rewrites — no more rewrites.
- Dead code purge — System release after Studio proves curation.
- Multi-source connectors — GitHub covers the majority. Returns after proving curation with GitHub entries.
- Task management — not this product. Ever.
- AI background jobs — on-demand is sufficient for v0.
- Opportunity seeding — retention, not activation. After curation loop proves out.
- All features flagged as cut in Notes section (AI chat, badges, digest, PDF, GBP, LinkedIn share, mentor, classes, workspace)

### Cut from Wave 1 scope (2026-04-18)

- Screenshot capture on URL evidence — cut line; OG scrape alone. Returns when specific evidence class forces it (Wave 1.5).
- Active vouch collection as measured behavior — existing UI stays, not a success criterion. Returns after check-in behavior proves.
- Opportunity matching / org dashboards — Wave 2. Returns when Wave 1 gate hit.
- Mentor surfaces — Wave 3.
- Public directories, leaderboard, launches, stories, blog, events, partners, map, `/now` feed — Wave 4.
- Contribution / RFCs / governance / public API docs / data portal — Wave 5.
- Connectors beyond GitHub (Stripe, Notion, Figma, Substack, X, LinkedIn, Instagram, mobile, embeds) — Wave 6.
- AI annotation suggestions / description generation — different hypothesis.
- Streaks / gamification / completion scores / health indicator — motivation before mechanism.
- GitHub sync hardening (6 known issues) — out until a live builder files a specific bug.
- Notification / email digests — can't nudge users you don't have.
- Bet history / pivot log — secondary surface.
- Custom domain, pro tier, paid anything — premature.

## Status

stage: skeleton (advancing) — entering Wave 1 of Path A platform build
last: reframe 2026-04-18 (Path A committed — full open-source accelerator platform, 6 waves, Wave 1 scope next)
next: /scope Wave 1 (builder core) → /todo work graph → build the weekly check-in surface as the wedge. In parallel: 5 conversations with WNY student entrepreneurs before code ships.

**System Release v0 — shipped 2026-04-18:**

- LOC: 84,592 → 53,207 (**-37%, ~31k lines removed**)
- Routes: 87 → 62 (**-29%**)
- Services: 30 → 15 (**-50%**)
- acceleratorService: 764 → 417 LOC (**-45%**)
- Tests: 638 passing (was 642 before dead-test deletion)
- Typecheck: clean

Commits: 6 atomic phases, each revertable. Zero feature regressions.

## Architecture

Generated: 2026-04-10 via /architect

Systems:

- Firebase Auth + LinkedIn OAuth — `src/services/firebaseAuth.ts`, `src/lib/auth.ts` — load-bearing, 10+ consumers
- Firestore data layer — `src/services/database/` (split from god object) + `src/services/acceleratorService.ts` (754 LOC, 45 consumers) — load-bearing but acceleratorService is still a god object doing builders, pods, opportunities, vouches, orgs
- GitHub sync — `src/services/githubStatsService.ts`, `src/services/githubImportService.ts` — load-bearing
- Next.js app router + middleware — `app/`, `middleware.ts` — load-bearing

Feature modules:

- Project page `/b/[handle]` — the wedge, intact
- Opportunities — `app/api/opportunities/`, `app/(public)/opportunities/` — compound, w5 core
- Dashboard — `app/(authenticated)/dashboard/` — home base
- Admin — `app/(authenticated)/admin/`, `app/api/admin/` — needed for ops

Drift:

- `src/domain/` — 1766 LOC of DDD architecture (entities, value-objects, repositories, services) with 0 production consumers. Only imported in 2 test files. Full enterprise pattern (IWorkspaceRepository, WorkspaceService, ProjectCode value object) for a product with no confirmed users. Biggest dead weight in the repo.
- `src/utils/` — 10 of 20 files have zero imports outside themselves: `workspaceExport`, `roleChecks`, `publicProjectMapping`, `projectUrls`, `prodLogger`, `pageStrength`, `mentionParser`, `imageUtils`, `flowAnalytics`, `devTools`
- `src/services/` — `emailService.ts` (0 prod consumers), `classService.ts` (3 consumers, dead feature), `gbpStatsService.ts` (2 consumers, dead feature), `webScraperService.ts` (1 consumer), `urlAnalyzerService.ts` (2 consumers)
- `src/components/chat/` — 1 file (`AIChatWidget.tsx`), only imported in `layout.tsx`. AI chat flagged as cut in PRODUCT.md notes.
- `src/components/workspace/` — 35 files, consumed by exactly 1 page (`edit/[code]/page.tsx`). Entire cohort workspace UI for a killed thesis.
- `app/api/` — 24 route files across 12 API directories for dead features (classes, gbp, linkedin, ai, badge, digest, export, mentor, monitor, screenshot, org, organizations)
- `app/(public)/` — 7 page directories for dead features (builders, cohorts, for-organizations, mentor, program, share, coming-soon)
- `packages/mcp-server/` — 339 LOC, 3 files. No connection to wedge. Already flagged as kill candidate.
- `src/lib/proof-utils.ts` — 0 imports anywhere
- Component layers — 5 layers (ui, ui-next, unified, motion, buffalo-implicit) still coexist. `ui-next` is only used by workspace components (dead feature) and a few common components.
- Single-use deps — `cheerio`, `canvas-confetti`, `browser-image-compression`, `dompurify`, `crypto-js`, `lenis`, `@visx/heatmap` each imported in exactly 1 file
- `src/constants/programDefaults.ts` — 0 consumers
- Config sprawl — 4 tsconfig files, `cors.json`, `components.json`, `knip.json` at root. Most justified, but `cors.json` and `components.json` worth checking.
- `src/domain/platform/types.ts` (318 LOC) — type definitions only used in domain tests

Verdict: Drifting. The codebase carries ~40% dead weight from killed theses (cohort, classes, org, mentor, GBP, MCP) that were never cleaned up, plus a 1766-LOC enterprise DDD layer with zero production consumers.

## Todo

> Mode: **Create** — Prior Studio v0 graph complete (10/10 DONE). New version target: System Release v0. Rebuilt from `/build` spec (2026-04-18) and codebase verification (2026-04-18: `src/domain/` and `packages/mcp-server/` confirmed already deleted; workspace/ = 44 files; acceleratorService = 764 LOC).

### Version Target

**System Release v0** — fully clean codebase, one component layer, god object split

Release type: System

### Version Objective

Remove all killed-thesis code and collapse redundant layers so the codebase only contains surfaces that serve Studio (curation) and the ceiling direction (AI-queryable credential). Make the next product version cheaper to ship.

### Workstreams

---

#### W1: Dead Routes (API + public pages)

Lowest risk. No downstream consumers. Features already 404 in production.

**T1.1** — Delete `app/api/cohorts/`

- Why: cohort thesis killed; route files still ship.
- Done means: directory gone, `pnpm typecheck` clean, grep for `api/cohorts` returns no callers.
- Status: **TODO**

**T1.2** — Delete `app/api/linkedin/`

- Why: premature distribution surface, cut.
- Done means: directory gone, typecheck clean, LinkedIn OAuth (in `firebaseAuth`) untouched and still works on signin.
- Status: **TODO**

**T1.3** — Delete `app/api/org/` and `app/api/organizations/`

- Why: org onboarding deferred; Move 3 will build clean.
- Done means: both directories gone, typecheck clean, admin panel org admin (if any) verified.
- Status: **TODO**

**T1.4** — Delete dead public pages: `app/(public)/builders`, `app/(public)/share`, `app/(public)/p`

- Why: empty directory, LinkedIn share, dead project route.
- Done means: directories gone, typecheck clean, middleware doesn't reference them.
- Prerequisite: grep `/p/`, `/builders`, `/share` to confirm no active links in nav/footer/landing.
- Status: **TODO**

**T1.5** — Verify post-Phase-1: boot dev, walk login → dashboard → project detail → `/b/[handle]`

- Done means: no regression; commit "chore: delete dead routes (cohorts, linkedin, org, share, builders)".
- Prerequisite: T1.1–T1.4
- Status: **TODO**

---

#### W2: Dead Services

Services with zero consumers on the wedge. Grep-verify each before delete.

**T2.1** — Delete `cohortService.ts`

- Done means: file gone, grep `cohortService` returns 0 imports, typecheck clean.
- Status: **TODO**

**T2.2** — Delete `groupService.ts`, `localGroupService.ts`, `localGroupService.test.ts`

- Why: group primitive from dead cohort/workspace thesis.
- Done means: files gone, zero imports, typecheck clean.
- Status: **TODO**

**T2.3** — Delete `localWorkspaceService.ts`, `localWorkspaceService.test.ts`, `workspaceMetricsService.ts`

- Why: workspace thesis dead; only consumed by workspace/ components (deleted in W3).
- Done means: files gone, typecheck clean after W3 or shimmed to avoid order dependency.
- Prerequisite: W3 complete, or grep shows only workspace/ consumers.
- Status: **TODO**

**T2.4** — Delete `geminiService.ts`

- Why: AI chat cut.
- Done means: file gone, `AIChatWidget` already deleted in W3, zero imports, typecheck clean.
- Prerequisite: W3.T3.2
- Status: **TODO**

**T2.5** — Delete `urlAnalyzerService.ts`, `webScraperService.ts`

- Why: no consumers on wedge (per 2026-04-10 audit).
- Done means: files gone, zero imports, typecheck clean. If a consumer surfaces, re-evaluate.
- Status: **TODO**

**T2.6** — Delete stray `src/services/AI_EXTRACTION_IMPROVEMENTS.md`

- Why: doc in services/ folder, not code.
- Done means: file gone.
- Status: **TODO**

**T2.7** — Post-W2 verification

- Done means: full test suite passes; commit "chore: delete dead services".
- Prerequisite: T2.1–T2.6
- Status: **TODO**

---

#### W3: Dead Components (workspace + chat)

The biggest single deletion. Unblocks `ui-next/` collapse in W5.

**T3.1** — Delete `src/components/workspace/` (44 files)

- Why: entire cohort workspace UI for killed thesis; consumed by exactly 1 page.
- Done means: directory gone; delete or simplify the sole consumer (`edit/[code]/page.tsx`); typecheck clean.
- Prerequisite: identify and handle the one consumer page — likely delete the route entirely.
- Status: **TODO**

**T3.2** — Delete `src/components/chat/AIChatWidget.tsx` and its import from `layout.tsx`

- Why: AI chat cut.
- Done means: component and import gone, typecheck clean, layout renders.
- Status: **TODO**

**T3.3** — Delete any remaining `/api/ai/chat` route if present

- Done means: no ai chat routes remain.
- Prerequisite: T3.2
- Status: **TODO**

**T3.4** — Post-W3 verification: click-through dashboard + project detail + public page

- Done means: no regression; commit "chore: delete workspace + chat components".
- Prerequisite: T3.1–T3.3
- Status: **TODO**

---

#### W4: God Object Split

`acceleratorService.ts` is 764 LOC mixing builders, vouches, opportunities, orgs. Split into domain services. Keep a shim for import stability.

**T4.1** — Create `src/services/builderService.ts` with builder CRUD, handle, privacy, tags functions moved from acceleratorService

- Done means: file exists, moved functions work identically, tests updated or passing.
- Status: **TODO**

**T4.2** — Create `src/services/vouchService.ts` with vouch token flow + storage

- Done means: file exists, functions moved, consumers import from new path OR acceleratorService re-exports.
- Status: **TODO**

**T4.3** — Create `src/services/opportunityService.ts` with opportunity CRUD + applications

- Done means: file exists, functions moved, admin panel + public board still work.
- Status: **TODO**

**T4.4** — Create `src/services/orgService.ts` with org entity CRUD (thin; Move 3 expands later)

- Done means: file exists, only the minimum kept (CRUD, slug).
- Status: **TODO**

**T4.5** — Convert `acceleratorService.ts` to re-export shim (<20 lines)

- Done means: file only re-exports from domain services; all existing imports still work; typecheck clean.
- Prerequisite: T4.1–T4.4
- Status: **TODO**

**T4.6** — Full test suite + click-through after split

- Done means: tests pass; login → create project → annotate entry → view public page works.
- Prerequisite: T4.5
- Status: **TODO**

---

#### W5: Component Layer Collapse

Target: `ui/` (primitives) + `motion/` (animation only). Delete `ui-next/`, merge `unified/` + `buffalo-implicit/` into `ui/`.

**T5.1** — Grep `ui-next/` consumers; confirm only workspace/ (deleted) or trivial common uses

- Done means: inventory of every import from `ui-next/`.
- Prerequisite: W3 complete
- Status: **TODO**

**T5.2** — Delete `ui-next/` (move any kept primitives into `ui/`)

- Done means: directory gone, imports rewritten, typecheck clean.
- Prerequisite: T5.1
- Status: **TODO**

**T5.3** — Merge `unified/` into `ui/`

- Done means: `unified/` directory gone, imports updated.
- Status: **TODO**

**T5.4** — Merge `buffalo-implicit/` into `ui/`

- Done means: `buffalo-implicit/` gone, imports updated.
- Status: **TODO**

**T5.5** — Post-W5 click-through: every page that renders in production still renders locally

- Done means: no visual or functional regression.
- Prerequisite: T5.1–T5.4
- Status: **TODO**

---

#### W6: Measure + Record

**T6.1** — LOC before/after, route count before/after, service count before/after

- Done means: numbers captured in PRODUCT.md Log.
- Status: **TODO**

**T6.2** — Update PRODUCT.md Architecture section to match new reality

- Done means: Drift section reflects post-cleanup state; god object split documented.
- Status: **TODO**

**T6.3** — Reconcile coverage thresholds if needed

- Done means: CI green; no artificially-lowered thresholds masking deletion gaps.
- Status: **TODO**

### Critical Path

```
W1 (dead routes)
  → W2 (dead services, minus workspace-dependent T2.3)
    → W3 (workspace + chat components)
      → W2.T2.3 (workspace services now safe to delete)
        → W4 (god object split)
          → W5 (component layer collapse)
            → W6 (measure + document)
```

**Cut line:** If W4 (god object) gets hairy, stop at W3. Dead-code deletion is 80% of the win. Splitting the god object is polish.

---

#### Studio v0 — ARCHIVED (all 10/10 DONE)

Studio v0 (curation) graph retired 2026-04-18. See Log entries 2026-04-12 for history. Curation pipeline shipped: project cards dashboard, InlineAnnotation controls, public page annotation rendering. Awaiting activation with real user.

## Blockers

1. **No real builder profile activates the curation loop** — Studio v0 is code-complete but unvalidated. Founder must connect own GitHub + curate 3+ entries to produce the first live instance. This blocker predates System Release v0 and is not resolved by cleanup. Parallel, not sequential.

2. **Workspace service deletion (T2.3) depends on workspace component deletion (W3)** — `localWorkspaceService` and `workspaceMetricsService` are consumed primarily by `src/components/workspace/`. Must delete components first, then services. Handled in critical path.

3. **God object split (W4) may expose hidden coupling** — `acceleratorService.ts` is imported in 45+ places per 2026-04-10 audit. Splitting may surface functions that reach across domain boundaries. Mitigation: keep re-export shim in place; do not force every consumer to migrate this release.

## Deferred

Still deferred from Studio v0 (unchanged):

1. **Build streak / activity grid** — Motivation, not mechanism. Returns as Studio v1 if curation proves sticky.
2. **Credential health indicator** — Second behavior stacked on curation.
3. **AI suggestions / description drafting** — Different hypothesis. Returns as Studio v2.
4. **Multi-source auto-capture** — GitHub covers majority. Returns after curation validated.
5. **Vouch quick action on dashboard** — Button relocation, not the bet.
6. **Cohort feed / social features** — Individual proof-of-work is the wedge.
7. **Opportunity seeding** — Retention, not activation. Seed after curation loop proves out.
8. **Manual outreach / recruiting builders** — After Studio activates with founder's own profile.

New deferrals for System Release v0:

9. **Ceiling Move 2 — `/api/builders/search`** — Queryable builders endpoint. Built on top of cleaned `builderService` (W4). Next version target after System Release.
10. **Ceiling Move 3 — Org self-serve onboarding** — Orgs post needs, see matched builders. Built on top of cleaned `orgService` (W4). Version after Move 2.
11. **Full consumer migration off `acceleratorService` shim** — Keep shim permanently this release. Migrate when touching each consumer for product reasons.
12. **Legal pages, domain rename, mobile polish** — Carried from prior.

## Stale / Kill

- Studio v0 active tasks — all DONE, moved to archive block above.
- Prior "Dead code purge (40%)" deferral — now promoted to this version's active scope (W1–W5).

## Log

- 2026-04-12 — CREATED: work graph for Proof v0. 16 tasks across 5 workstreams.
- 2026-04-12 — IDENTIFIED: 3 blockers (GitHub OAuth env vars, Firestore service account, no human has attempted the flow).
- 2026-04-12 — IDENTIFIED: 8 deferred items, all grounded in "doesn't prove the thesis."
- 2026-04-12 — CONFIRMED: builder privacy defaults to public on creation (`acceleratorService.ts:175-176`).
- 2026-04-12 — CONFIRMED: seed script (`scripts/seed-opportunities.ts`) is untracked but complete with 24 real WNY opportunities.
- 2026-04-12 — IDENTIFIED: 4 cohort-thesis leaks in active surfaces.
- 2026-04-12 — SCOPE SHIFT: version target changed from Proof v0 (evaluator sees real builder page) to Studio v0 (dashboard becomes daily build log). Reason: `/scope` rewrite — builder-first, dashboard-as-product. Proof v0 tasks (activation testing, opportunity seeding, manual outreach) deferred, not killed — they are prerequisites and follow-ups to Studio.
- 2026-04-12 — CREATED: new work graph for Studio v0. 10 tasks across 4 workstreams. 6-task critical path. All system primitives already exist (WorkEntry, Project, projectId, dateKey, manual source, lastActiveAt). Zero schema changes required.
- 2026-04-12 — CONFIRMED: `ActivityStreak` component exists and works (30-day grid + streak counter). Currently only mounted on `/dashboard/log`. Reuse, don't rebuild.
- 2026-04-12 — CONFIRMED: `POST /api/builder/work-entries` accepts `{title, projectId}` — exactly the shape Studio needs. Zero API work required.
- 2026-04-12 — CONFIRMED: `GET /api/builder/work-entries?projectId=X` filters by project — project work log query is already built.
- 2026-04-12 — CONFIRMED: `createManualWorkEntry` does NOT update `Project.lastActiveAt` — T2.3 is real work, not just wiring.
- 2026-04-12 — IDENTIFIED: `CohortJoinCard` makes network request to `/api/cohorts/active` on every dashboard load for a dead feature. Must remove (T1.3).
- 2026-04-12 — SCOPE REFRAME: Studio v0 changed from "build log" (text field + streak) to "curation + credential" (annotate captured entries + publish to page). Reason: /think ran all 6 innovation lenses — riff, invert, steal, elevate converged on curation over journaling. Key insight: WorkEntry already has `annotation` and `visibility` fields, `updateWorkEntry` already accepts both, public page already filters by `publicOnly: true`. The curation pipeline exists in primitives — only the dashboard surface is missing. Release type changed from Wedge to Proof (zero users, untested behavior). Build streak moved to OUT (motivation, not mechanism).
- 2026-04-12 — CONFIRMED: `WorkEntry.annotation` field exists. `updateWorkEntry(builderId, entryId, {annotation, visibility})` exists (`workEntryService.ts:383`). Public page fetches with `publicOnly: true` (`b/[handle]/page.tsx:120`). Full curation pipeline needs zero schema changes.
- 2026-04-12 — DONE: T4.1 (fake testimonials), T4.2 (cohort CTA), T4.3 (cohort metadata) — all completed in commit 469ab84. Landing page now shows open source statement. Join flow says "Create an account." Join metadata says "join Buffalo Projects."
- 2026-04-12 — IDENTIFIED: `join/screen.tsx` still has full cohort-join plumbing in done step (ActiveCohort type, fetch, join handler, UI) despite text fix. Added as T4.4.
- 2026-04-18 — NEW VERSION TARGET: System Release v0. User asked to restructure for scale (product shape + architecture). Routed to architecture first, product shape (ceiling Moves 2–3) deferred until base is clean.
- 2026-04-18 — VERIFIED: `src/domain/` (1766 LOC DDD layer) and `packages/mcp-server/` already deleted. PRODUCT.md Architecture drift section overstated remaining debt. Current targets: workspace/ (44 files), acceleratorService (764 LOC), 4 dead API route dirs, 3 dead public page dirs, ~8 dead services, `ui-next`/`unified`/`buffalo-implicit` layers.
- 2026-04-18 — CREATED: work graph for System Release v0. 24 tasks across 6 workstreams. Critical path: W1 → W2 (partial) → W3 → W2.T2.3 → W4 → W5 → W6. Cut line at W3 if W4 split gets hairy.
- 2026-04-18 — SCOPE NOTE: god object split (W4) uses re-export shim strategy. `acceleratorService.ts` becomes ~20-line shim, consumers unchanged this release. Full migration deferred to organic touches.
- 2026-04-18 — PROMOTED: "Dead code purge (40%)" from deferred (since 2026-04-12) to active scope as System Release v0. Studio v0 proved out the curation primitives; base is stable enough to cut.
- 2026-04-18 — SHIPPED: System Release v0 across 6 commits. W1 dead routes (cohorts, linkedin, org, share, builders, p, admin panels). W2a orphan services. W3 workspace/BMC surgery (44 workspace components, 11 import components, 5 workspace stores, database/ module, 10+ services, BMC block on public page, workspace creation in auth routes). W3b pod/legacyWorkspaces dashboard plumbing. W4 dead acceleratorService functions (pods, orgs, addComment, getPodMilestones). W5 component layer collapse skipped — consumers live, risk > reward. Net: -31,385 LOC (-37%), 25 routes deleted (-29%), 15 services deleted (-50%). Typecheck clean. 638 tests passing.
- 2026-04-18 — DEFERRED: component layer collapse (ui-next, unified, buffalo-implicit) — consumers are live, layers not actively harming product. Revisit when touching nav or primitives for product reasons.
- 2026-04-18 — NOTE: god object split in W4 was pruning-only, not splitting. acceleratorService stays as single file at 417 LOC. Ceiling Moves 2–3 (builder search, org self-serve) will decide whether to split when building new primitives on top.
- 2026-04-18 — MAJOR REFRAME: Path A committed. Product is now explicitly a multi-sided open-source accelerator platform for WNY student entrepreneurs (all stages, pre-launch included). GitHub demoted to one connector. Weekly check-in becomes the wedge behavior. Sitemap expanded from portfolio-tool scope (~30 surfaces) to platform scope (~200 surfaces across 5 user types). Sequenced into 6 waves over 18–36 months with hard validation gates between waves. Wave 1 = builder core; Waves 2–6 deferred until predecessor gate opens.
- 2026-04-18 — PIVOT CHAIN LOGGED: within a single session the frame shifted 5 times (features-and-systems → github-sync-issues → broaden-to-student-entrepreneurs → reframe-GitHub-as-one-road → commit-to-full-platform). Stacked, this is the archaeologist's exact failure pattern. Decision was taken anyway because founder explicitly chose Path A and committed. Risk logged: zero validated users, no team/funding resolved. If Wave 1 doesn't hit its gate, the pattern is the finding.
- 2026-04-18 — OPEN CONSTRAINT: team + funding unresolved. Solo founder can ship Wave 1 over 3 months. Wave 2+ requires second engineer or 6–9 month solo extension. Wave 3+ requires team. To be resolved in parallel; if unresolved by Wave 1 gate, plan stalls at Wave 2.
- 2026-04-18 — NEW VERSION TARGET: Wave 1 — Builder core. Next action: /scope to formally cut Wave 1 (IN/OUT, proves-it-when, build order), then /todo to rebuild work graph.
- 2026-04-18 — /scope Wave 1 — Builder core. Release type: Wedge. 4 IN items (check-in, bet, URL evidence, public page redesign). 13 OUT items spanning Waves 2–6 plus premature cross-cutting. Proves-it-when: 20 active builders, 60%+ weekly retention over weeks 2–4, 5 with 8+ week arc, ≥3 non-developers. System truth: `CheckIn` entity + `Bet` fields + URL-evidence fields on WorkEntry. Cut line: screenshot infrastructure (OG scrape alone). Prior Studio v0 scope superseded — that bet (curation) was never validated with users; Wave 1 subsumes curation into the check-in behavior with a broader audience frame.
- 2026-04-12 — IDENTIFIED: commit 469ab84 also replaced fake dashboard opportunities page (hardcoded "Coming Soon") with real board fetching live data. Added "View your page" link in dashboard header. Neither tracked as tasks but worth noting.
- 2026-04-12 — REBUILT: work graph for Studio v0 curation framing. 10 tasks across 4 workstreams (3 done, 7 todo). 6-task critical path. Prior graph (build log framing) superseded — W2 restructured from check-in to curation (annotation + visibility), W3 (build streak) moved to deferred, new W3 (public page output verification) added. Core insight: curation surface is the only missing layer; all backend primitives exist.
- 2026-04-12 — CONFIRMED: `ProofPageJourney.tsx:277-280` already renders `entry.annotation` as italic subtext when present. T3.1 is verification, not implementation.
- 2026-04-12 — CONFIRMED: `ProjectDetailScreen.tsx` has zero work entry awareness. Pure metadata editor. T2.1 (entry list) and T2.2 (curation controls) are the largest new surface work.

## Open Questions

1. When did a real human last use the live product end-to-end? If the answer is "I don't know," that's the next thing.
2. Are GitHub OAuth env vars (`GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`) configured in Vercel production?
3. Do you have a local service account JSON with write access to production Firestore for running the seed script?
