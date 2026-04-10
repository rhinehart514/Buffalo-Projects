# PRODUCT.md

> Living notebook. Strategy (thesis, feature inventory, language) lives in `PRODUCT_DIRECTION.md`.
> This file captures current state, bets, and what's actually being worked on.
> Updated: 2026-04-10

## Frame

**Who specifically?** A self-taught or non-traditional builder in WNY who has shipped *something* (a repo, a side project, a deployed thing) and feels invisible — applications go nowhere, LinkedIn feels like theater, GitHub green squares are not legible to anyone hiring. First user is a real human in Buffalo, not "developers."

**How do we know they want this?** Trigger evidence in `PRODUCT_DIRECTION.md` (structural exclusion, application black hole, pivot proof gap). Need fresher signal — no `/demand` run logged this cycle. Recent landing page rewrites are guesses, not validated against quotes.

**The one thing nothing else does:** A project page that *updates itself from your actual code activity*, witnessed by people who saw the work — not self-reported, not stale, not curated. GitHub sync + vouches + live preview is the mechanism. Portfolio sites are stale; LinkedIn is performative; GitHub is illegible. Buffalo collapses the three.

## Current Bet (Wedge)

Solo-first platform. Cohort is the moat, not the entry point. Day-one value must work for one person with one repo. Everything that doesn't feed the project page or amplify it is overhead.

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

## Status

stage:   building
last:    /storyteller 2026-04-10
next:    /editor the landing against tier one — kill cohort CTA, surface the mechanism in hero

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

## Open Questions

1. When did a real human last use the live product end-to-end? If the answer is "I don't know," that's the next thing.
2. Does `scripts/seed-opportunities.ts` need to ship, or be deleted? Either is fine. Sitting untracked is not.
3. Is the landing page rewrite cycle producing learning, or is it taste-driven iteration without a feedback loop?
