# Product Truth — Buffalo Projects

Manual product audit. Authoritative source-of-truth for Movement OS in
this repo. Overrides any inference the auto-scanner makes from
`package.json`, directory shapes, or README first lines.

Authored: 2026-05-27
Anchored to: `STRATEGY.md`, `DOMAIN.md`, `CLAUDE.md`, live repo at HEAD.
Re-read this file before running `daily`, `portfolio`, `promote`, or
`shape`. Update it when the live surface or the bet changes — not when
the scanner disagrees.

## 1. What the product actually is

> **Noun update (2026-05-28).** Primary noun is now **work**, not "proof
> page." Public page is "[Name]'s work"; you *log* and *show* your work.
> See `WORK-SPEC.md` for the IA contract. "Proof page" below = "work."

**Buffalo Projects is the work page college builders in Buffalo, NY
send to land work.** A page at `/b/[handle]` that auto-populates
from a builder's terminal, their AI co-pilot (via MCP), and GitHub.
Inspectable by humans, machine-readable by hiring agents.

The profile is the artifact. Projects, Milestones, WorkEntries, and
Vouches feed it. `/b/[handle]/[project]` is a drill-down off the
profile, not a peer surface.

Wedge: **CS-first Buffalo college builders.** UB, Buff State, Canisius.
The substrate assumes code (commits, repos, MCP, CLI). Non-CS builders
aren't blocked (film, research, civic) — but CS is the launch pitch.

Buffalo is the **identity**, not a wedge into a multi-city network.
`BuffaloSchool` enum is hardcoded. New cities are refused.

## 2. Stage

- **Project type:** `startup_product` (live Next.js 15 app, not a
  Claude Code workflow tool)
- **Product stage:** `eighty_five_percent` — code-launchable, pre-signal.
  - 36 pages, 93 API routes, 53 services, 50 components, MCP server,
    CLI, 5 workspace packages.
  - Recent 15 commits are pre-launch polish (parser, empty states,
    sidebar jargon, free-pitch copy sweep, landing copy pivot to
    Buffalo identity, PWA cleanup, dead-file sweep, STRATEGY.md lock).
- **Roadmap objective:** Land the public-now launch and produce the
  first external builder signal (a Buffalo college builder publishes
  `/b/[handle]`, sends it, and a real reader responds).

## 3. Real product features

The auto-scanner labeled `dev script`, `build script`, `test:e2e
script` as features. Those are pnpm passthroughs. The actual features:

### Builder-side (write paths into the profile)

1. **Proof page generation** — `/b/[handle]`, `/b/[handle]/[project]`,
   `/b/[handle]/json`, `/b/[handle]/edit`. Owner-controlled publish via
   `Project.privacy ∈ {private, link, public}`.
2. **Project parsing from a pasted link** — `/api/artifacts/parse` +
   `/app/projects/new`. The non-GitHub-gated entry path. Critical for
   day-one session step 2.
3. **GitHub auto-log** — `/api/github/{connect,callback,repos,sync,webhook}`.
   Commits → Milestones + WorkEntries via idempotency key
   `(projectId, source, sourceRef)`.
4. **Agent-write via MCP** — `apps/mcp` exposes a stdio server with
   `draftProject`, `suggestEvidence`, `checkDensity`,
   `logMilestone`, and project-template/example resources at
   `buffalo://schema/project`, `buffalo://templates/{type}`,
   `buffalo://rubric`.
5. **CLI** — `apps/cli` exposes `buffalo lint` for local `project.md`
   files; pairs with `/cli/login` device-code auth.
6. **Vouching** — `/api/builder/me/vouch-tokens` issues; `/vouch/[token]`
   redeems; one-shot per token; trust-by-token.
7. **Owner notification & privacy controls** — `/api/builder/me/{notifications,
   privacy,page-strength,profile-views,metrics,handle,follows}`.
8. **Builder hub** — `/app`, `/app/[projectId]`, `/app/projects/new`,
   `/app/discover`, `/app/settings`.

### Reader-side (the org / hiring-agent path)

9. **Public proof page** at `/b/[handle]` — the share unit.
10. **JSON twin** at `/b/[handle]/json` — the machine-readable shape.
11. **Discover search** — `/discover`, `/discover/results`,
    `/discover/workspace`, `/discover/b/[handle]`. Org-facing, not
    peer-facing.
12. **Discover MCP** — `/api/mcp` (HTTP/JSON-RPC). Hiring agents can
    read profiles through MCP via `discoveryMcpService`.
13. **Per-school + per-place directories** — `/at/[school]`,
    `/in/buffalo`. `BuffaloSchool` enum is canonical.
14. **OG image generation** — `/api/og/builder`, `/api/og/project`.
    The share preview is part of the product.

### Substrate (engineering, not currently surfaced as user value)

- Organization → Contact write semantics (preserved for future
  outcome-priced reach; not priced today).
- Notification dispatcher with email (Resend) + legacy SMS branches.
- Scoring + decay + snapshot crons (`score-decay`, `score-snapshot`,
  `url-health`, `process-queue`, `process-scheduled-notifications`).
- `digest-weekly-builder` cron implemented, **deferred indefinitely**
  per STRATEGY.md.
- Admin moderation surface (`/api/admin/*`).

## 4. Real product surfaces

### Public

- `/` landing
- `/b/[handle]`, `/b/[handle]/[project]`, `/b/[handle]/json`,
  `/b/[handle]/edit`
- `/discover`, `/discover/results`, `/discover/workspace`,
  `/discover/workspace/settings`, `/discover/b/[handle]`,
  `/discover/signup`
- `/in/buffalo`, `/at/[school]`
- `/invite/[token]`, `/vouch/[token]`, `/vouch/[token]/states`
- `/agents`, `/mentors`, `/developers`, `/example`,
  `/example/community`
- `/legal/privacy`, `/legal/terms`
- `/programs`, `/programs/[id]` (deferred / noindexed)

### Auth + auth-only

- `/signin`, `/signup`, `/join`, `/linkedin-complete`
- `/app`, `/app/[projectId]`, `/app/projects/new`, `/app/discover`,
  `/app/programs/new` (deferred), `/app/settings`
- `/admin`

### Agent-readable

- `/api/mcp` (HTTP) for Discovery readers
- `apps/mcp` stdio server for builder-side writes
- `/b/[handle]/json` JSON twin
- Per-project `project.md` rendering at `/api/buffalo/projects/[projectId]/project-md`

### Operational

- `/cli/login` device-code page
- `/offline` PWA fallback
- 6 active crons (`process-queue`, `process-scheduled-notifications`,
  `score-decay`, `score-snapshot`, `url-health`, `notifications/views`)

## 5. Real product journeys

### J1 — Day-one builder session (the spec)

Six steps, source-of-truth in CLAUDE.md + README.md + STRATEGY.md.

1. Land on `/`. See a real proof page above the fold.
2. `/join` — **not GitHub-gated.** Paste one shipped thing.
3. Create account, land at `/app` with first proof object ready to finish.
4. Optional: `/app/settings` → connect GitHub.
5. Hit Publish at `/app/[projectId]`. `/b/[handle]/[project]` goes live.
6. Send the link. Discover surfaces it to orgs. Past collaborator
   vouches via `/vouch/[token]`.

Code-complete. Activation event: `Project.privacy = public` + send.

### J2 — Recruiter / org discovery

1. Org lands on `/discover` or `/in/buffalo` or `/at/[school]`.
2. Searches by skill / school / proof type via `/api/discover/search`.
3. Opens `/b/[handle]`.
4. (Engineering substrate, currently free.) Org initiates Contact via
   `/api/discover/contact`.

Code-complete. Org-side onboarding is `/discover/signup` →
`/discover/workspace`. Activation: a Contact write where the org is
`status="active"`.

### J3 — Hiring agent fetch

1. Agent host (Claude, Cursor, etc.) calls `/api/mcp` with a JSON-RPC
   request.
2. `discoveryMcpService` returns builder profiles + project metadata.
3. Agent can dereference `buffalo://schema/project`,
   `buffalo://templates/{type}`, `buffalo://rubric` resources.

Code-complete. **No external evidence anyone has done this yet.**

### J4 — Agent-write loop

1. Builder uses Claude / Cursor; the agent calls `apps/mcp` tools
   (`logMilestone`, `draftProject`, `suggestEvidence`) against the
   builder's project.
2. CLI `buffalo lint` validates a local `project.md`.
3. GitHub webhook fires on tagged commits → Milestone upsert
   (idempotent on `(projectId, source, sourceRef)`).
4. Profile auto-updates with new Milestones / WorkEntries.

Code-complete. **No external evidence anyone has run this loop end-to-end.**

### J5 — Trust / vouch loop

1. Builder issues VouchToken via `/api/builder/me/vouch-tokens`.
2. Past collaborator opens `/vouch/[token]`.
3. They submit name, role, contribution, outcome.
4. Vouch appears on `/b/[handle]`, ordered by `completedAt` desc.

Code-complete. **No external evidence anyone has redeemed a real
vouch yet** (zero-state risk for a launched profile is real here).

## 6. Truths vs taste vs unknowns

### Truths (repo-grounded)

- 6 of 7 audiences explicitly named in STRATEGY.md: college builders,
  recruiters, mentors, accelerators, grant orgs, schools.
- Buffalo identity is hard-locked at the schema level
  (`BuffaloSchool` enum, `placeSlug` defaults to `"buffalo"`).
- Free is in `/legal/terms`; **not** in user-facing copy (verified by
  recent commit `35e03729` "Pivot landing copy from free-forever to
  Buffalo identity").
- Pure outbound contract enforced: no follow / feed / comments /
  reactions (`967b395c` "cut Follow UI, sweep free-pitch copy").
- Programs deferred (verified: `/api/programs/*` is paused;
  `/app/programs/new` redirects to `/app/discover`).
- Open-source posture is protocols-only; `apps/web` stays closed.

### Taste hypotheses (load-bearing but unproven)

- T1: **Buffalo college builders feel a real proof-gap** that LinkedIn
  + resume don't cover. The bet of the whole product. No external
  signal yet.
- T2: **The agent loop is the moat** — neither builders nor hiring
  agents have done this with another product, and once it works it
  compounds. No external signal yet.
- T3: **Discover side is org-facing and that's enough community
  signal** without a feed. Reasonable but untested.
- T4: **CS-first wedge will pull a Buffalo college builder to publish
  unprompted.** No external signal yet.
- T5: **MCP read endpoint will produce agent traffic** if profiles are
  in the wild. No external signal yet.

### Unknowns

- U1: Will the first Buffalo CS builder publish without manual founder
  outreach?
- U2: Will any hiring agent actually fetch `/api/mcp` or
  `/b/[handle]/json`? (No analytics on this surface today.)
- U3: Will vouches land in <72h (the implicit assumption in the
  zero-state)?
- U4: Will recruiters find the search useful given Buffalo's small N
  at launch?
- U5: Does the pasted-project parser handle the long tail of links
  (Vimeo for film, arXiv for research, news for civic) cleanly enough
  for non-CS builders to feel welcome?

## 7. Evidence state

- **Evidence grade:** `repo_claims_only`.
- **Direct user signal:** none logged.
- **Internal proof:** none logged (no `.movement/context/evidence/*`
  files written yet).
- **External research:** none logged.
- **Saved hypotheses:** STRATEGY.md is the hypothesis doc — but it
  hasn't been recorded into Movement OS as an evidence object.

**Evidence decision:** `collect_market_evidence`. The next push that
counts as roadmap progress must either:

(a) produce signal that resolves U1, U2, U3, U4, or U5, OR
(b) record a piece of existing evidence (a beta tester, a builder ask,
a Discord screenshot, a recruiter response) into
`.movement/context/evidence/`, OR
(c) launch the product with a measurable signal threshold attached.

Code improvements that do not advance one of those three are
*polish*, not *movement*.

## 8. Real 85% gaps (not the auto-scanner's list)

The scanner flagged: no `llms.txt`, no changelog, no signal
instrumentation, no `.env.example` at repo root. The `.env.example`
flag is wrong (one exists at `apps/web/.env.example`). The others are
correct but only one of them is load-bearing for the bet.

Re-derived against the real bet:

### G1 — No external builder has published end-to-end (load-bearing)

The day-one session is code-complete but has zero external
verification. This is the launch gap.

- Fix shape: invite 3–5 Buffalo CS builders, watch them attempt steps
  1–6, record the friction.
- Signal threshold: 3 Buffalo CS builders complete steps 1–6 within
  one week without founder hand-holding past step 2.
- Evidence kind: `direct_user_signal`.

### G2 — No agent-fetch evidence (load-bearing for the agent-loop moat)

Per T2 + U2. `/api/mcp` and `/b/[handle]/json` are live but there's
no instrumentation showing whether agents actually hit them.

- Fix shape: add an `llms.txt` at the root + measure fetcher
  user-agents on `/b/[handle]/json` and `/api/mcp`. Pair with a
  single seeded profile and a builder DMing the link to a known
  hiring-agent operator.
- Signal threshold: ≥1 non-browser user-agent fetches the JSON twin
  or `/api/mcp` within 14 days of seeding.
- Evidence kind: `internal_proof` + `direct_user_signal`.

### G3 — No vouch zero-state evidence (load-bearing for trust)

A published `/b/[handle]` with zero vouches looks lonely. The vouch
token flow is code-complete but never tested end-to-end externally.

- Fix shape: seed-issue 2 vouch tokens with a real builder, watch the
  redemption flow.
- Signal threshold: 1 vouch lands in <72h with no founder coaching of
  the voucher.
- Evidence kind: `direct_user_signal`.

### G4 — No saved research on Buffalo college-builder pain

The thesis (T1) has no saved external research. STRATEGY.md is
internal conviction, not evidence.

- Fix shape: `movement research` packet on Buffalo CS-builder
  proof-gap (UB AGSE, Buff State CS, Canisius CS — Discord channels,
  Slack alumni groups, course Slack channels, past hackathon
  submissions, the UB SEAS student newsletter).
- Signal threshold: at least 3 primary sources documenting students
  asking "how do I prove what I built" outside Buffalo Projects.
- Evidence kind: `external_research`.

### G5 — No signal surface (lower priority but real)

The auto-scanner is right that there's no analytics SDK or explicit
signal surface for **movement evidence** — even though
`/api/analytics/{clicks,views}` and `profileViewService` exist for
in-product analytics. The gap: Movement OS can't see whether
the public-now launch produced market response without manual entry.

- Fix shape: pick three movement metrics (profile publishes per
  week from `publishedAt` writes, JSON-twin fetches by non-browser
  UA, Contact writes from active orgs) and log them into
  `.movement/context/evidence/` weekly via a tiny script or manual
  entry.
- Evidence kind: `internal_proof`.

### G6 — Existing 3 pushes are scanner-default, not strategy-aligned

- `push_85ec9cf7 — Add llms.txt for agent-readable docs` — aligned
  with G2; keep, re-shape to include G2's signal threshold.
- `push_96f70b51 — Publish weekly changelog` — **conflicts with
  STRATEGY.md** (`digest-weekly-builder` is deferred indefinitely
  until the public "what shipped in Buffalo this week" surface ships).
  Kill or re-purpose.
- `push_beafd5b0 — Package as marketplace plugin` — **not Buffalo
  Projects' product.** That push describes /movement itself. Kill.

## 9. Source-of-truth contract for future pushes

Movement OS pushes shaped from this product-truth must satisfy:

| Contract | Rule |
| --- | --- |
| **Product feature** | Must name one of the 14 numbered features in §3, or explicitly extend §3. |
| **Product surface** | Must name a route or API in §4, or explicitly add one with route + auth + purpose. |
| **Product journey** | Must improve at least one of J1–J5 in §5, or define a new journey in the same shape. |
| **Evidence basis** | Must cite which truth (T1–T5) or unknown (U1–U5) the push affects. |
| **Artifact** | Must be either (a) a code change visible at one of the surfaces in §4, (b) a Movement OS artifact (research, evidence, launch receipt, learning), or (c) an external GTM artifact (post, demo, teardown) that names a §4 surface. |
| **Exposure path** | Must name a real channel — DM, post, Discord, school listserv, accelerator partner, GitHub README, MCP marketplace, Hacker News, Indie Hackers, etc. "Share organically" is not a channel. |
| **Signal path** | Must include a measurable threshold and a time window. "Get traction" is not a signal. "3 Buffalo CS builders publish in 7 days" is. |
| **Learning question** | Must close one of U1–U5, or revise STRATEGY.md if the signal contradicts T1–T5. |
| **Implementation freedom** | Builder may change code paths, file names, and component shapes freely as long as the surface contract (§4), journey shape (§5), and evidence threshold are preserved. |

## 10. What the auto-scanner gets wrong (so future scans can be corrected)

- **Project type:** auto-scanner says `startup_product` (correct) but
  the *thesis* reads from `package.json`. Override: thesis = §1.
- **Features:** auto-scanner pulls 7 npm scripts. Override: §3.
- **Surfaces:** auto-scanner says "no product surfaces inferred."
  Override: §4.
- **Journeys:** auto-scanner says "no product journeys inferred."
  Override: §5.
- **Missing context: `no_env_example`** — wrong, `apps/web/.env.example`
  exists per CLAUDE.md.
- **Recommended first push: "Generate the 85% Feature Gap Report"** —
  this very file IS that report. The next first push should be a G1,
  G2, G3, or G4 push, not another self-audit.

## 11. Next-move heuristic

Given evidence_decision = `collect_market_evidence` and the
public-now launch state:

1. If the launch hasn't happened yet → shape one push whose artifact
   IS the launch, with a G1-style signal threshold attached.
2. If the launch has happened → log every observed signal as
   `movement evidence` and run `movement learn` against the launch
   push when the signal window closes.
3. If neither — meaning the launch is days away and signal is
   pre-collectable — work G4 (research packet) and G2 (`llms.txt` +
   JSON-twin instrumentation) in parallel. Both compound the launch.
