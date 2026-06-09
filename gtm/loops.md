# Buffalo Projects — GTM Loops & Harnesses

Created: 2026-06-08
Source: divergent strategy review (5 grounded reality reports → 5 scored
bets → 6 loop designs).

These are the **repeatable GTM motions** personalized to this repo — not
generic playbooks. Every loop is grounded in an existing file/skill/tool,
passes the `GTM-ENGINE.md` participation test (creates an action/data/proof,
not passive content), and is **interactive (free-pool)**. None is wired to
the scheduled/headless metered pool (the June-15-2026 split) — doing so
needs explicit founder opt-in and a stated cost.

## The one gate they all share

Every loop runs the `buffalo-gtm` skill's **artifact verifier first**: curl
`buffaloprojects.com/b/[handle]/json` → proceed only on HTTP 200 +
`privacy:public` + ≥1 published project + non-placeholder identity.

**As of 2026-06-08 this gate is CLOSED** (`/b/jacob-rhinehart/json` → 404).
Until builder #1 is live, every loop below correctly produces a single
output: *"publish builder #1 first."* That is the design, not a bug — it is
the guard against Buffalo's #1 failure mode: sending an empty/embarrassing
page.

**The unblock (Week 0, ~30 min, no code):** complete `/join` as the founder,
claim a handle, add Buffalo Projects itself as project #1 (it is real
shipped work — use `buffalo_draft_project` → `buffalo_save_work` via the
local MCP), set `privacy:public`, then `curl .../b/[handle]/json` and
confirm 200 + public + ≥1 project.

---

## 1. Campus-Org Send Loop  ·  *the discipline spine — do this first*

**Serves:** Distribution-first (freeze the build). **Cadence:** weekly,
manual `/buffalo-gtm`.

The accountability wrapper that converts "Status: not sent" into falsifiable
reality-contact, one named channel per week.

1. **Verify** the artifact (gate above). NOT SHIP → the week's job is
   publishing builder #1. Re-run the curl every week; the artifact can
   regress (privacy flipped, project deleted).
2. **Pick one unknown.** Week 1 = Target 2 (10 UB Hacking F25 Devpost teams
   with a deployed link — tests "does a builder feel their work going
   invisible?"). Week 2 = Target 1 (UB Hacking org + faculty advisors —
   tests organizer carry). Week 3 = Target 3 (UB ACM — tests will a standing
   org book 20 min?).
3. **Send the drafted message** from `gtm/outreach-targets.md` verbatim,
   real `/b/[handle]` URL pasted in. Do not rewrite it longer.
4. **Log the send as work** via `buffalo_save_work` (`source:manual`) — this
   dogfoods the product on the GTM motion and makes "touch velocity" a
   datable number, not a vibe.
5. **Record reply/silence** after 5 days; update the Status line (git-
   committed ledger); re-arm the kill rule.

- **Grounding:** `.claude/skills/buffalo-gtm/SKILL.md` (verifier + §9 push
  contract), `gtm/outreach-targets.md` (3 pre-written sends),
  `buffalo_save_work` (`apps/mcp/src/index.ts`).
- **Guard:** the live HTTP verifier cannot be bypassed by a stale doc or a
  confident plan — the 18-day slip happened because the check was a
  convention, not a gate. This makes it a gate.
- **Kill:** 3 weekly cycles, zero published builders + zero carrier replies
  → stop product work, go in-person.

## 2. Dogfood-First Outreach Gate Loop  ·  *keep builder #1 permanently live*

**Serves:** Distribution-first; also tests WORK-SPEC §10 by proving the
founder can sustain the habit before recruiting anyone. **Cadence:** weekly.

`buffalo record --save` in this repo → push one `buffalo_save_work` entry →
`/buffalo-gtm` curls the live page → only on SHIP does it write the week's
`.movement` push JSON. Makes "builder #1 live" a self-healing state, not a
one-time task that slips.

- **Grounding:** `apps/cli/src/index.ts` (`buffalo record --save`, added in
  `c75d607a`), `buffalo_save_work` idempotency key, `/api/builder/work-entries`.
- **Next evolution:** `unlocks.md` #1 — a `SessionEnd` Claude Code hook that
  auto-fills the `agent` lane from real coding sessions (passive,
  hard-to-fake proof-of-work). The receiver already exists; the producer
  doesn't. Build only after the manual dogfood proves the loop.
- **Guard:** verifier blocks any push JSON while the page is 404/empty/private.

## 3. buffalo-signal-read  ·  *turn free inbound signal into warm contact*

**Serves:** Distribution-first + Post-Hackathon Receipt. **Cadence:** weekly,
~20 min.

Scan signals the repo already captures, draft one personalized outreach per
warm signal (founder sends — the loop never sends):

1. Verify gate.
2. **Page views** — Firestore `page_views` (written by
   `/api/analytics/views`): flag `referrerDomain` ∈ {devpost, github,
   linkedin} or non-null `viewerRole`.
3. **GitHub** — unauthenticated `api.github.com/repos/rhinehart514/Buffalo-Projects/stargazers`
   + `/forks`; new logins since last run are warm (a dev found the MCP repo).
4. **Citation** — `python3 citation-monitor/run.py` (interactive) for the
   weekly mention baseline.
5. **Draft** one ≤4-sentence outreach per *named* signal, real URL only,
   appended to `.gtm-os/signals/signal-log.md` as `status: draft — not sent`.

- **Grounding:** `buffalo-gtm` verifier, `citation-monitor/`, `page_views`
  collection, `.gtm-os/signals/` (existing).
- **Guard:** drafts only for named individuals/orgs (never anonymous IPs);
  status starts "not sent" — no auto-send path exists.

## 4. Hackathon Event-Output Harness  ·  *one organizer yes = bulk activation*

**Serves:** Event-continuity / The After-Party (the lead bet at organizer
altitude). **Trigger:** per event, within 72h of demo-day close.

Generate a curated public event-output file from **public** Devpost data
that the organizer can link in their post-event email; each team entry links
to a `/join?ref=[event-slug]` claim flow.

1. Verify gate → BLOCKED stops everything.
2. **Scrape** the public Devpost gallery (WebFetch); keep only teams with a
   verifiable external link (deployed URL or post-event commits) — name-only
   teams are excluded so the page can't misrepresent unfinished work.
3. **Build** `gtm/event-outputs/[event-slug].md` (a plain file, **not** a new
   product route) — 10–20 teams, each with a `?ref=` claim URL for cohort
   analytics.
4. **Send the carry email to the organizer** (Target 1 message), with 3 team
   entries as a concrete preview. One email — not a campaign to teams yet.
5. **Measure + kill:** 14 days. ≥2 teams claim → organizer carry validated,
   `/e/[event]` surface worth building. Zero claims + no carry → the format
   fails; do **not** build the route.

- **First instance:** UB Hacking Fall 2025 (gallery live now, 416 teams).
- **Grounding:** `buffalo-gtm`, `gtm/outreach-targets.md` Target 1,
  `GTM-ENGINE.md` §3, `/api/events/claim` (ref-tagged inbound precedent).
- **Guard:** organizer reviews the file before any team is contacted — their
  familiarity with their own cohort is the human verification layer. No
  `/b/[handle]` pages are pre-created on anyone's behalf; teams claim their own.
- **Watch:** this is the one loop at risk of becoming the passive-event-
  calendar anti-goal — it is only allowed to exist if it produces *claimed*
  individual records; kill it the moment it's a gallery builders ignore.

## 5. What Shipped in Buffalo This Week  ·  *the recurring public artifact*

**Serves:** Post-Hackathon Receipt + Distribution-first. **Cadence:** Friday,
manual.

Compile real work events from connected builders into a public recap;
**only ships if there are real events** (empty-artifact guard).

1. Verify gate.
2. **Pull** the week's real events: `GET /api/builder/work-events?days=7`
   (`github_push`, `github_release`, `mcp_call`). Zero events → do **not**
   publish an empty recap; output points to the builder-#1 blocker instead.
3. Run `citation-monitor` for the week's GEO delta.
4. **Compile** `gtm/what-shipped-YYYY-WNN.md` — every row links a real
   `/b/[handle]` with a real `sourceRef`. No builder without a real event.
5. **Fire** `digest-weekly-builder` manually (POST with `CRON_SECRET`) — the
   route is built but **not in `vercel.json` crons**, so triggering it here
   runs the retention loop without adding a scheduled entry before real
   builders exist.
6. **Post** publicly with one concrete shipped thing + the page link → lets a
   builder reply "that's my project."

- **Grounding:** `/api/builder/work-events` (live), `digest-weekly-builder`
  route (built, unscheduled), `citation-monitor/`, `buffalo-gtm`.
- **Guard:** the event-row query gates compilation — no events, no artifact,
  no post. The Maya-Chen fictional-page pattern cannot pass the verifier.

## 6. GEO Citation Climb Loop  ·  *background instrument, not a primary channel*

**Serves:** Agent-readable-as-channel (demoted to background). **Cadence:**
weekly, manual `python3 citation-monitor/run.py`.

The loop can't drive first-user acquisition alone (zero published builders =
zero citable records), but it closes the GEO gap so the citation surface is
live and baselined when builder #1 publishes.

1. **Merge the 5 `geo/` patches** in order — P1 `sameAs` first (~+34% per
   `geo/PATCHES.md`; extend the existing Organization JSON-LD, don't add a
   second node), then FAQPage, comparison table, answer-first block, robots
   allowlist.
2. **Capture the zero baseline** — `citation-monitor/log.jsonl` is currently
   **0 lines**; the first honest result is 0% share. Record the date.
3. **Publish one answer-first artifact/week** that passes the participation
   test (e.g. a real `/developers` page with a live `curl /b/[handle]/json`
   example; a `/why` comparison page) — never a blog post with no action.
4. **Re-run after 7 days** — report the WoW delta, not the absolute. Keep the
   query set stable.
5. **Earn one third-party mention/cycle** (off-domain ≈ 6.5× on-domain) — MOS
   Discord, UB CS Discord, or a faculty link from a recap. Log it in
   `gtm/citation-actions.md`.

- **Grounding:** `citation-monitor/` (run/digest/queries, log empty),
  `geo/PATCHES.md` (P1–P5 written, unmerged), `buffalo-gtm` verifier (gates
  which pages the artifacts can cite).
- **Metered-pool note:** `routine.json` documents a daily cron shape — **do
  not** wire it to Claude Code `/schedule` or `CronCreate`. Run manually via a
  `geo-check` shell alias. API cost is micro-cents; the metered pool is the
  concern, not the provider bill.
- **Verify before first run:** `run.py` references a model id that may be
  stale — check against the current model list.

---

## Sequencing

| Week | Move | Loop |
|------|------|------|
| **0** | Publish builder #1 (unblocks everything) | gate for all |
| 1 | Pre-flight: fix the 3 honesty gaps (CLI / vouch / agent-readable) | — |
| 1 | Send to 10 UB Hacking Devpost teams | #1 Campus-Org Send |
| 1 | Email the 3 faculty advisors the organizer carry question | #4 Event-Output |
| 2+ | Weekly send + signal scan + Friday recap | #1, #3, #5 |
| ongoing | Merge GEO patches, baseline citation share | #6 GEO Climb |
| later | `SessionEnd` passive proof-of-work; employer-side MCP | #2 → `unlocks.md` |

**The kill rule (`gtm/velocity-run.md`, re-armed):** 3 weekly cycles with
zero published builders and zero carrier replies → stop net-new product
work, go in-person. It already fired once (72h → 18 days) and was ignored.
Do not ignore it twice.
