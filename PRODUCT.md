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

> Last run: /scope 2026-04-12 (Studio v0 — reframed from build log to curation + credential)
> Prior scope (build log) superseded. Reason: /think ran all 6 innovation lenses — 4 of 6 converged on curation over journaling. Logging asks builders to do a new chore. Curation asks them to shape work that already exists. Lower friction, higher signal.

**Release type:** Proof — zero users have touched the product. The curation behavior is untested. This release tests whether a builder will annotate and publish auto-captured work entries without being prompted.

**Release claim:** This version exists to test whether builders will curate their auto-captured GitHub activity into annotated, published entries on their project page — making the page grow from real work without portfolio maintenance.

**IN:**

1. Builder can see their projects as the primary dashboard surface (project cards replace stats cockpit + GitHub heatmap — each card is a door into the project)
2. Builder can see captured work entries inside a project's detail view (GitHub commits/releases matched by repo, plus manual entries, displayed chronologically — this is the raw material to curate)
3. Builder can annotate and set visibility on any work entry (tap entry, add one-line annotation, toggle public/private — uses existing `updateWorkEntry` API, zero schema changes)
4. Builder can manually add a work entry when no auto-captured entry exists (for non-code work — uses existing `createManualWorkEntry`, secondary to curation)
5. Public project page shows curated entries with annotations as a build log (ProofPageJourney already renders public entries — annotations transform raw commits into narrative)

**OUT:**

- Build streak / activity grid — tests motivation, not curation. The bet is whether builders curate, not whether a streak counter drives return visits. Returns as Studio v1 if curation proves sticky and we need to boost frequency.
- AI suggestions / description drafting — tests "will builders accept AI content?" not "will builders curate?" Bundling weakens both. Returns as Studio v2.
- Credential health indicator ("your page is missing X") — compelling direction from /think elevate lens, but adds a second behavior (responding to prompts) on top of curation. Returns after proving builders curate unprompted.
- Multi-source auto-capture (Notion, Figma, Google) — each connector serves ~5% of builders. GitHub covers the majority. Returns after proving curation with GitHub entries.
- Vouch quick action — button relocation, not the bet.
- Cohort feed / social features — individual proof-of-work is the wedge.
- Task management / notes / kanban — not this product. Ever.
- Dead code purge (40%) — real debt, doesn't serve this bet. System release after Studio proves curation.
- Opportunity seeding — opportunities are retention, not activation. Returns after Studio v0 proves the curation loop.

**Proves it when:** One builder annotates 3+ auto-captured entries and publishes them to their public project page within 14 days — without being prompted by the founder.

**Primary movement:** Annotation rate — work entries with non-null `annotation` / total captured entries per builder per week. Currently zero (no users). Target: 20%+ of captured entries get annotated.

**System truth required:** None. Zero schema changes.

| Primitive                                       | Exists | Location                               |
| ----------------------------------------------- | ------ | -------------------------------------- |
| `WorkEntry.annotation`                          | Yes    | `src/types/accelerator.ts`             |
| `WorkEntry.visibility`                          | Yes    | `src/types/accelerator.ts`             |
| `updateWorkEntry(id, {annotation, visibility})` | Yes    | `src/services/workEntryService.ts:383` |
| `createManualWorkEntry(id, {title, projectId})` | Yes    | `src/services/workEntryService.ts:393` |
| `getWorkEntries(id, {projectId, publicOnly})`   | Yes    | `src/services/workEntryService.ts`     |
| `Project.lastActiveAt`                          | Yes    | `src/types/accelerator.ts`             |
| Public page fetches public entries              | Yes    | `app/(public)/b/[handle]/page.tsx:120` |

One backend gap: `createManualWorkEntry` doesn't update `Project.lastActiveAt`. One line.

**Build order:**

1. Project cards on dashboard home — replace SoloDashboard stats cockpit + GitHub section with project card grid
2. Work entry list in project detail view — fetch entries by projectId, display chronologically with source badges
3. Annotate + visibility controls on entries — inline edit UI, existing `updateWorkEntry` API
4. Manual check-in input as secondary action — existing `createManualWorkEntry` API, new surface below entry list
5. Annotation rendering on public page build log — ProofPageJourney displays `annotation` field on curated entries

**Cut line:** If time pressure hits, cut step 5 (public annotation rendering). Curation behavior can be tested before the public output changes. But motivation weakens — the builder can't see the payoff on their page.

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

## Status

stage: skeleton (advancing)
last: /todo 2026-04-12 (Studio v0 — curation graph rebuilt, 10 tasks, 4 workstreams, 3 done)
next: build — start T1.1 (dashboard restructure: project cards replace stats cockpit)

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

> Mode: **Create** — Prior graph (build log framing) superseded by scope reframe to curation + credential. Rebuilt from `/scope` (Studio v0 curation, 2026-04-12) and codebase verification (2026-04-12).

### Version Target

**Studio v0** — curation as the core dashboard behavior

Release type: Proof

### Version Objective

Test whether builders will annotate and publish auto-captured GitHub activity on their project page — making the page grow from real work without portfolio maintenance.

### Workstreams

---

#### W1: Dashboard Restructure (project cards as primary surface)

The dashboard today shows a stats row + GitHub section + project cards in a bento grid. Studio v0 makes the project list the primary surface — each card is a door into the project's work entries.

**T1.1** — Replace stats cockpit + GitHub section with project card grid as dashboard home

- Why: IN item #1. The current dashboard leads with StatCards and a GitHub heatmap. The builder's projects should be the hero — each card is a door to curate work. Stats and GitHub section become secondary or removed.
- Prerequisite: none
- Done means: `SoloDashboard.tsx` renders project cards as the primary content area. Stats row removed or collapsed to a single-line summary. GitHub section removed from dashboard home (lives on `/b/[handle]`). Empty state still links to `/dashboard/projects` to create first project.
- Status: **TODO**
- Files: `app/(authenticated)/dashboard/components/SoloDashboard.tsx`

**T1.2** — Make project cards navigate to project detail view

- Why: Each project card must be a tap target that opens the project's detail view where curation happens. Current `ProjectCard` component has an external URL link but no internal navigation to `/dashboard/projects/[projectId]`.
- Prerequisite: T1.1
- Done means: Clicking a project card navigates to `/dashboard/projects/[projectId]`. External URL link preserved as secondary action (icon button). GitHub-sourced repo cards link to GitHub (no detail view for unimported repos).
- Status: **TODO**
- Files: `app/(authenticated)/dashboard/components/SoloDashboard.tsx` (ProjectCard component)

**T1.3** — Remove CohortJoinCard from solo dashboard

- Why: `CohortJoinCard` fetches `/api/cohorts/active` and renders cohort-join UI. Cohort thesis is dead. Network request to a dead feature on every dashboard load.
- Prerequisite: none
- Done means: `CohortJoinCard` component and its render call removed from `SoloDashboard.tsx`. No `/api/cohorts/active` fetch on dashboard load.
- Status: **TODO**
- Files: `app/(authenticated)/dashboard/components/SoloDashboard.tsx`

---

#### W2: Work Entry List + Curation (the core bet)

The builder sees auto-captured entries inside a project, annotates them with context, and toggles visibility. This is the primary behavior Studio v0 tests.

**T2.1** — Show work entries in ProjectDetailScreen filtered by project

- Why: IN item #2. `ProjectDetailScreen` currently only shows project metadata editing (title, description, URLs). It has zero work entry awareness. The builder needs to see what's been captured (GitHub commits, releases, manual entries) inside the project context. `getWorkEntries(builderId, {projectId})` already supports this query.
- Prerequisite: none
- Done means: `ProjectDetailScreen.tsx` fetches work entries for the current project via `GET /api/builder/work-entries?projectId=X`. Entries render chronologically (newest first) with title, date, source badge (github_commit / github_release / manual). Empty state: "No entries yet. Connect GitHub or add one manually."
- Status: **TODO**
- Files: `app/(authenticated)/dashboard/projects/[projectId]/ProjectDetailScreen.tsx`

**T2.2** — Add inline annotation + visibility controls to each work entry

- Why: IN item #3. This IS the curation behavior. Each entry shows a tap target to add/edit a one-line annotation and a public/private toggle. Uses existing `updateWorkEntry(builderId, entryId, {annotation, visibility})` — zero schema changes. A commit like "fix auth redirect" becomes "Solved a week-long bug where LinkedIn OAuth lost the redirect URL" with one tap.
- Prerequisite: T2.1 (entries must be visible before they can be annotated)
- Done means: Each entry in the list has: (a) tap-to-edit annotation field (inline text input, saves on blur/enter via PATCH to `/api/builder/work-entries/[id]`), (b) public/private toggle (eye icon, calls same PATCH endpoint with `{visibility}`). Optimistic UI — toggle flips immediately, rolls back on error. Annotation field shows placeholder "Add context..." when empty.
- Status: **TODO**
- Files: `app/(authenticated)/dashboard/projects/[projectId]/ProjectDetailScreen.tsx`

**T2.3** — Add manual work entry input as secondary action

- Why: IN item #4. For non-code work (design, writing, research), the builder needs to add entries manually. Uses existing `createManualWorkEntry(builderId, {title, projectId})`. This is secondary to curation — most entries should come from GitHub auto-capture.
- Prerequisite: T2.1
- Done means: Below the entry list, a text input ("Add a work entry...") + submit button. POSTs to `/api/builder/work-entries` with `{title, projectId}`. New entry appears in list without page refresh. Input clears on success. Error toast on failure.
- Status: **TODO**
- Files: `app/(authenticated)/dashboard/projects/[projectId]/ProjectDetailScreen.tsx`

**T2.4** — Update `lastActiveAt` on project after work entry creation

- Why: `Project.lastActiveAt` exists but `createManualWorkEntry` doesn't update it. Project cards should sort by recency so the most-active project is always first.
- Prerequisite: T2.3
- Done means: `createManualWorkEntry` in `workEntryService.ts` updates `builders/{uid}/projects/{projectId}.lastActiveAt` to `serverTimestamp()` when `projectId` is provided. Dashboard project cards reorder by most recent activity.
- Status: **TODO**
- Files: `src/services/workEntryService.ts`

---

#### W3: Public Page Curation Output

The payoff: curated entries with annotations render on the public project page so the builder can see the result of their curation.

**T3.1** — Verify annotation rendering on public project page

- Why: IN item #5. `ProofPageJourney` already checks `entry.annotation` and renders it as italic subtext below the entry title (`ProofPageJourney.tsx:277-280`). This should already work. Task is verification + any polish needed, not new implementation.
- Prerequisite: T2.2 (annotations must be saveable before they can render)
- Done means: A work entry with `visibility: "public"` and a non-null `annotation` renders on `/b/[handle]` with annotation visible below the entry title. Verified in browser with real data.
- Status: **TODO**
- Files: `app/(public)/b/[handle]/components/ProofPageJourney.tsx`

---

#### W4: Cleanup / Dead Surface Removal

Dead cohort plumbing still makes network requests on active surfaces.

**T4.1** — Remove fake testimonials from landing page — **DONE** (469ab84)

**T4.2** — Fix "Apply for the next cohort" CTA on join error page — **DONE** (469ab84)

**T4.3** — Fix join page metadata referencing "Cohort 1" — **DONE** (469ab84)

**T4.4** — Remove cohort-join plumbing from join/screen done step

- Why: `join/screen.tsx` lines 341-460 still fetch `/api/cohorts/active` and render cohort-join UI after account creation. The CTA text was fixed (T4.2) but the dead flow remains — network request to a dead feature on every join completion.
- Prerequisite: none
- Done means: `ActiveCohort` type, cohort state, cohort fetch, `handleJoinCohort`, and cohort-join UI removed from `join/screen.tsx`. No `/api/cohorts/active` fetch during join flow.
- Status: **TODO**
- Files: `app/(auth)/join/screen.tsx`

---

### Critical Path

```
T1.1 (project cards replace stats cockpit)
  → T1.2 (cards navigate to detail view)
    → T2.1 (work entries visible in project detail)
      → T2.2 (annotate + visibility controls — THE BET)
        → T2.3 (manual entry input)
          → T3.1 (verify annotation renders on public page)
```

6 tasks in sequence. T1.3, T2.4, T4.4 are parallelizable with any step. T4.1-T4.3 complete.

**Cut line (from /scope):** If time pressure hits, cut T3.1 (public rendering verification). Curation behavior can be tested before the public output changes — but motivation weakens because the builder can't see the payoff.

## Blockers

1. **No real builder profile exists in production** — Studio v0 can be built and deployed, but "proves it when" requires a real human annotating 3+ entries in 14 days. Unblocked by: founder activates own profile first with GitHub connected, generating auto-captured entries to curate.

2. **ProjectDetailScreen has zero work entry awareness** — The current component is a metadata editor (title, description, URLs, visibility, cover image). Adding work entry list + curation UI is the largest single change in this version. Not blocked by anything external — just the biggest task.

## Deferred

1. **Build streak / activity grid** — Motivation, not mechanism. Returns as Studio v1 if curation proves sticky and frequency needs boosting.

2. **Credential health indicator** — Second behavior stacked on curation. Returns after proving builders curate unprompted.

3. **AI suggestions / description drafting** — Different hypothesis ("will builders accept AI content?"). Returns as Studio v2.

4. **Multi-source auto-capture (Notion, Figma, Google)** — Each connector serves ~5% of builders. GitHub covers the majority. Returns after proving curation with GitHub entries.

5. **Vouch quick action on dashboard** — Button relocation, not the bet.

6. **Cohort feed / social features** — Individual proof-of-work is the wedge.

7. **Dead code purge (40%)** — Real debt. System release after Studio proves curation.

8. **Opportunity seeding** — Retention, not activation. After curation loop proves out.

9. **LogWorkScreen refactor** — `/dashboard/log` has its own check-in input. May become redundant after Studio (curation moves to project detail). Evaluate post-ship.

10. **Manual outreach (old T5.1-T5.3)** — Recruiting builders is next AFTER Studio ships. Activate own profile first.

11. **Legal pages, domain rename, mobile polish** — Carried from prior deferrals. Same reasoning.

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
- 2026-04-12 — IDENTIFIED: commit 469ab84 also replaced fake dashboard opportunities page (hardcoded "Coming Soon") with real board fetching live data. Added "View your page" link in dashboard header. Neither tracked as tasks but worth noting.
- 2026-04-12 — REBUILT: work graph for Studio v0 curation framing. 10 tasks across 4 workstreams (3 done, 7 todo). 6-task critical path. Prior graph (build log framing) superseded — W2 restructured from check-in to curation (annotation + visibility), W3 (build streak) moved to deferred, new W3 (public page output verification) added. Core insight: curation surface is the only missing layer; all backend primitives exist.
- 2026-04-12 — CONFIRMED: `ProofPageJourney.tsx:277-280` already renders `entry.annotation` as italic subtext when present. T3.1 is verification, not implementation.
- 2026-04-12 — CONFIRMED: `ProjectDetailScreen.tsx` has zero work entry awareness. Pure metadata editor. T2.1 (entry list) and T2.2 (curation controls) are the largest new surface work.

## Open Questions

1. When did a real human last use the live product end-to-end? If the answer is "I don't know," that's the next thing.
2. Are GitHub OAuth env vars (`GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`) configured in Vercel production?
3. Do you have a local service account JSON with write access to production Firestore for running the seed script?
