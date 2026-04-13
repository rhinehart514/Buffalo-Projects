# PRODUCT.md

> Living notebook. Strategy (thesis, feature inventory, language) lives in `PRODUCT_DIRECTION.md`.
> This file captures current state, bets, and what's actually being worked on.
> Updated: 2026-04-10

## Frame

> Last run: /frame 2026-04-12. Corrected: primary user is the builder (students + community), not the evaluator.

**The thesis:** I believe students and community builders in WNY who are shipping real work but have no structured way to get visible or access opportunities will use Buffalo as their open source accelerator — a place where their GitHub activity becomes a live project page, peers vouch for their work, and real local opportunities come to them — and I'll know this is true if 5 real builders activate profiles and at least 2 apply to or engage with a seeded opportunity within 30 days.

**I'd be wrong if** WNY students and builders don't feel invisible enough to activate, or if they already have a community/platform that connects them to local opportunities effectively.

**Who specifically:** A student or self-taught builder in WNY who has shipped something (a repo, a side project, a deployed thing) and has no structured path to local opportunities. They're in the community — Code Buffalo, Buffalo Devs, university CS programs, 43North orbit — but the community doesn't have infrastructure that turns their work into access. They apply cold, get ghosted, and don't know what opportunities exist locally.

**The one thing nothing else does:** An open source accelerator that connects real work to real opportunities. Your GitHub syncs into a project page that stays current. People who saw your work vouch for it. Local opportunities (internships, grants, collabs, jobs) are surfaced and matched to what you actually build. Not a job board you spray resumes into. Not a portfolio you rebuild every 6 months. A living page backed by real activity and real people, connected to real WNY opportunities.

**What this refuses:** Not a hiring platform (orgs benefit, but builders are the user). Not a resume builder. Not nationwide (WNY community density is the moat). Not a course or bootcamp.

**Expansion path:** Builders activate pages → opportunities get seeded from WNY orgs → builders apply/connect → orgs start posting directly → Buffalo becomes the default place WNY builders and orgs find each other. The builder page is the entry point. The opportunity connection is the retention loop.

**Why now:** Application black holes (242 apps per opening, 0.4% callback). AI resume inflation means polish is noise — verified work is signal. WNY tech ecosystem hitting density (43North, TechBuffalo, Code Buffalo) but no infrastructure connecting builders to opportunities. The community exists. The connective tissue doesn't.

**Falsification:** I'd be wrong if WNY builders don't activate even when handed a working product, or if the local opportunity pool is too thin to sustain engagement.

## Current Bet (Wedge)

Builder-first. The accelerator works when a student or community builder signs up, connects GitHub, gets a live page, and finds a real opportunity they wouldn't have found otherwise. The builder page is the entry point. Opportunities are the retention loop. Orgs benefit, but the person we serve is the builder.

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

> Last run: /scope 2026-04-12

**Release type:** Proof — the product has zero users. Wedge-sharpening is premature. The question is whether the core behavior (evaluator looks at builder page, takes action) happens at all.

**Release claim:** This version exists to prove that a WNY hiring manager will look at a Buffalo builder page and take action by getting one real builder profile live and putting it in front of one real evaluator.

**IN:**

1. A real builder can sign up, connect GitHub, and have `/b/[handle]` render with real synced activity
2. An evaluator can view a builder page without logging in and understand what the builder ships in under 3 minutes
3. The builder can request and collect at least one vouch that appears on their page
4. Seed 3-5 real WNY opportunities on the board (actual orgs, not test data)
5. Remove surfaces that mislead new users: cohort CTAs, fake testimonials, copy contradicting solo-first frame

**OUT:**

- Full dead code purge (40%) — doesn't prove the thesis. Returns as System release after proof.
- Org self-serve onboarding — evaluator side testable manually. Returns after 3 orgs express interest from seeing a real page.
- Builder search API — search over zero profiles is meaningless. Returns at 10+ profiles.
- AI chat, MCP server, badges, digest, PDF export, GBP sync, LinkedIn share, mentor signup — cut per PRODUCT.md notes. Returns never or post-proof.
- Mobile polish, admin improvements, landing page rewrites — last 10 commits were polish. Returns after proof.
- Domain rename — naming doesn't prove the thesis. Returns post-proof.

**Proves it when:** One named WNY hiring manager views a real builder page and either reaches out, bookmarks it, or says unprompted "I'd call this person."

**System truth required:** None structural. The model (Builder, Project, Vouch, Opportunity, Organization) encodes the right opinions. What's missing is existential: one Builder document in production Firestore with real GitHub data, at least one Project, at least one Vouch.

**Build order:**

1. Fix activation flow: signup → profile creation → GitHub connect → `/b/[handle]` renders with real data. Test end-to-end on production.
2. Remove misleading surfaces: kill "Apply for the next cohort" CTA, remove fake testimonials, fix copy contradicting solo-first frame.
3. Seed real opportunities: commit seed script with actual WNY opportunities, run against production.
4. Get one real builder signed up with real GitHub activity populating their page.
5. Put the page in front of one WNY evaluator. Manual. Capture reaction.

## Cut

- Landing page rewrites — the page is fine, the product behind it is empty. Every hour on copy is an hour not spent on first activation.
- Dead code purge — real but not this version. System release after proof.
- Org self-serve — manual evaluator testing is faster and more informative.
- Builder search API — no profiles to search.
- All features flagged as cut in Notes section (AI chat, MCP, badges, digest, PDF, GBP, LinkedIn share, mentor, classes, workspace)

## Status

stage: skeleton (advancing)
last: /scope 2026-04-12
next: first human activation — one real builder profile live on production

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

> Mode: **Create** — no work graph existed. Built from `/see` current reality (2026-04-12) and `/scope` proof release intent.

### Version Target

**Proof v0** — first real activation

Release type: Proof

### Version Objective

Prove that a real WNY builder can activate a profile on production and a real evaluator will look at it and take action.

### Workstreams

---

#### W1: Activation Flow (end-to-end)

The core path: signup → profile creation → GitHub connect → `/b/[handle]` renders with real data. Nothing else matters until this works on production with a real person.

**T1.1** — Test signup-to-profile-creation flow on production (email + password path)

- Why: Zero humans have completed this flow. The code path exists but has never been validated in prod.
- Prerequisite: none
- Done means: A real person signs up on buffaloprojects.com, builder doc appears in Firestore, `/b/[handle]` resolves and renders identity section
- Status: **TODO**

**T1.2** — Test GitHub OAuth connect on production

- Why: GitHub sync is the "updates itself" promise. The connect flow (`/api/github/connect` → callback → sync) needs to work with real prod env vars.
- Prerequisite: T1.1 (builder must exist)
- Done means: After connecting GitHub, `builder.githubStats` populates in Firestore. `/b/[handle]` shows language bar, top repos, recent commits, commit heatmap.
- Status: **TODO**

**T1.3** — Test LinkedIn OAuth signup path on production

- Why: LinkedIn is the alternative auth path. If GitHub is the dev entry, LinkedIn is the non-dev entry.
- Prerequisite: none
- Done means: LinkedIn OAuth → account creation → builder profile → dashboard. No errors in Vercel logs.
- Status: **TODO**

**T1.4** — Verify profile page renders all sections with real data

- Why: The builder page is the product. If any section fails with real (not test) data, the value prop is broken.
- Prerequisite: T1.2
- Done means: `/b/[handle]` on production shows: identity, language bar, top repos, journey/heatmap, GitHub activity. All sections render without console errors.
- Status: **TODO**

**T1.5** — Verify builder page is publicly accessible (no auth required)

- Why: IN item #2 — evaluators view builder pages without logging in. Privacy defaults to public (confirmed in code), but never tested in production.
- Prerequisite: T1.1
- Done means: Incognito browser can load `/b/[handle]` and see full profile. No auth redirect.
- Status: **TODO**

---

#### W2: Vouch Collection

The social proof mechanism. A builder requests a vouch link, sends it to a collaborator, they fill it out, it appears on the builder page.

**T2.1** — Test vouch request + collection flow on production

- Why: IN item #3. Vouches are the "verified by real people" differentiator. The `/api/vouch` endpoints exist but have never processed a real vouch.
- Prerequisite: T1.1 (builder must exist)
- Done means: Builder generates vouch link from dashboard. Recipient opens link, fills in name/role/text, submits. Vouch appears on `/b/[handle]` in the Vouches section.
- Status: **TODO**

---

#### W3: Seed Real Opportunities

The opportunity board is empty on production. `scripts/seed-opportunities.ts` has 24 real WNY opportunities already written — grants, jobs, internships, events, resources. The data is good. It needs to hit Firestore.

**T3.1** — Commit seed-opportunities.ts (currently untracked)

- Why: The script exists, is well-written, has dedup logic, but was never committed. Sitting untracked means it could be lost.
- Prerequisite: none
- Done means: Script is committed and tracked in git.
- Status: **TODO**

**T3.2** — Run seed script against production Firestore

- Why: IN item #4. The opportunities board at `/opportunities` shows "No opportunities yet." 24 real opportunities are ready to load.
- Prerequisite: T3.1, GOOGLE_APPLICATION_CREDENTIALS for prod
- Done means: `/opportunities` on production shows 24 opportunities with real orgs, real links, real deadlines.
- Status: **TODO**

**T3.3** — Verify opportunities match to builder tags on profile page

- Why: The builder page has a "Matched Opportunities" section that shows opportunities matching the builder's tags. This only works if both builder tags and opportunity tags exist.
- Prerequisite: T1.1 (builder with tags), T3.2 (opportunities in Firestore)
- Done means: A builder with tags like "engineering" or "buffalo" sees matched opportunities on their `/b/[handle]` page.
- Status: **TODO**

---

#### W4: Kill Misleading Surfaces

IN item #5. Three surfaces actively mislead users about what Buffalo is.

**T4.1** — Remove fake testimonials from landing page

- Why: "From the community" section at `HomeScreen.tsx:275-306` shows two blockquotes from "Early builder." There are zero builders. These are fabricated.
- Prerequisite: none
- Done means: The "From the community" section is either removed entirely or replaced with something honest (e.g., "Built in Buffalo, NY. First builders joining now.").
- Status: **TODO**

**T4.2** — Fix "Apply for the next cohort" CTA on join error page

- Why: `join/screen.tsx:775` says "Apply for the next cohort" linking to `/signup`. The cohort thesis is dead. This misleads users who hit an invalid invite token.
- Prerequisite: none
- Done means: Text changed to something like "Create an account" or "Sign up." No mention of cohort.
- Status: **TODO**

**T4.3** — Fix "Next cohort coming soon" card on solo dashboard

- Why: `SoloDashboard.tsx:582-585` shows "Next cohort coming soon / We will announce the next cohort on our site." This is a dead thesis leaking into the active user dashboard.
- Prerequisite: none
- Done means: Card removed entirely, or replaced with something relevant to solo builders (e.g., a prompt to connect GitHub or share their page).
- Status: **TODO**

**T4.4** — Fix join page metadata referencing "Cohort 1"

- Why: `join/page.tsx:9` has `description: "Set up your account and join Buffalo Projects Cohort 1."` This is stale copy from the killed cohort thesis.
- Prerequisite: none
- Done means: Meta description updated to generic onboarding language.
- Status: **TODO**

---

#### W5: Manual Outreach (the actual proof)

The version objective is not "code works." It's "one evaluator looks at a real builder page and takes action." This workstream is manual.

**T5.1** — Recruit 1 real WNY builder to activate a profile

- Why: The proof release proves nothing without a real human. You (Laney) are the obvious first builder — ship your own profile, connect your GitHub, get a vouch.
- Prerequisite: W1 complete (activation flow works)
- Done means: At least 1 real `/b/[handle]` page exists on production with real GitHub data and at least 1 vouch.
- Status: **TODO**

**T5.2** — Put the builder page in front of 1 WNY evaluator

- Why: "Proves it when" = one named WNY hiring manager views a real builder page and takes action. This is a manual DM, email, or in-person demo.
- Prerequisite: T5.1
- Done means: One named person has viewed the page and given a reaction (positive, negative, or indifferent — all are signal).
- Status: **TODO**

**T5.3** — Recruit 4 more WNY builders to activate profiles

- Why: The 30-day target is 5 real builders. After the first activation proves the flow works, expand.
- Prerequisite: T5.1 (flow proven), W4 complete (misleading surfaces killed)
- Done means: 5 total builder profiles on production with real data.
- Status: **TODO**

---

### Critical Path

```
T1.1 (signup works) → T1.2 (GitHub works) → T1.4 (page renders with data)
                                                       ↓
T4.1-4.4 (kill misleading surfaces) ←─── can parallel ─── T3.1 → T3.2 (seed opportunities)
                                                       ↓
T5.1 (first real builder) → T2.1 (vouch works) → T5.2 (evaluator sees page)
                                                       ↓
                                              T5.3 (4 more builders)
```

Shortest path to proof: T1.1 → T1.2 → T1.4 → T5.1 → T5.2 (5 tasks). Everything else strengthens the proof but doesn't gate it.

## Blockers

1. **Production env vars for GitHub OAuth** — T1.2 requires `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` set in Vercel. If these aren't configured, GitHub sync is dead. Unknown whether they're set.

2. **Production Firestore service account** — T3.2 requires `GOOGLE_APPLICATION_CREDENTIALS` pointing to a service account JSON with write access to the production Firestore. If this doesn't exist locally, the seed script can't run.

3. **No real builder has attempted the flow** — The entire W1 workstream is "does the code actually work with real data in production?" This is an existential unknown. Every prior commit was tested against dev/mock data.

## Deferred

1. **Dead code purge (40% of codebase)** — Real debt, documented in Architecture section. Doesn't prove the thesis. Returns as a System release after proof.

2. **Org self-serve onboarding** — The evaluator side is testable manually. Returns after 3 orgs express interest from seeing a real page.

3. **Builder search API (`/api/builders/search`)** — Search over zero profiles is meaningless. Returns at 10+ profiles.

4. **Domain rename** — "Buffalo Projects" vs "Buffalo" naming doesn't prove the thesis. Returns post-proof.

5. **Mobile polish, admin improvements, landing page rewrites** — The last 10 commits were polish. Returns after proof.

6. **AI chat, MCP server, badges, digest, PDF export, GBP sync, LinkedIn share, mentor signup, classes, workspace** — All cut per Notes section. Returns never or post-proof.

7. **Legal pages (terms/privacy)** — 404 in production. Real need, but doesn't block proof. Returns before public marketing push.

8. **JSON credential endpoint validation** — `/b/[handle]/json` shipped but untestable with zero profiles. Validate once T5.1 is complete.

## Log

- 2026-04-12 — CREATED: work graph for Proof v0. 16 tasks across 5 workstreams. Built from `/see` (2026-04-12) and `/scope` (2026-04-12).
- 2026-04-12 — IDENTIFIED: 3 blockers (GitHub OAuth env vars, Firestore service account, no human has attempted the flow).
- 2026-04-12 — IDENTIFIED: 8 deferred items, all grounded in "doesn't prove the thesis."
- 2026-04-12 — CONFIRMED: builder privacy defaults to public on creation (`acceleratorService.ts:175-176`). No blocker to evaluator viewing.
- 2026-04-12 — CONFIRMED: seed script (`scripts/seed-opportunities.ts`) is untracked but complete with 24 real WNY opportunities. Needs commit + run.
- 2026-04-12 — IDENTIFIED: 4 cohort-thesis leaks in active surfaces (fake testimonials, join page CTA, dashboard card, join metadata). All IN scope for removal.

## Open Questions

1. When did a real human last use the live product end-to-end? If the answer is "I don't know," that's the next thing.
2. Are GitHub OAuth env vars (`GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`) configured in Vercel production?
3. Do you have a local service account JSON with write access to production Firestore for running the seed script?
