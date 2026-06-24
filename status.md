# status.md — Buffalo Projects

Home base export. Reads structure.md. Refreshed 2026-06-14, **binding lines
patched 2026-06-24 to cohort-first** — the rest of this file (build-side %s,
"shipped since", drift flags 2–5) predates the 2026-06-19 cohort-first lock and
the Cohort Loop 0–3 commits. **Run `/status` for a full regen** — note the
build-side "feature ~85%" below conflicts with the 2026-06-16 stochastic pass's
~39% (`build-state-current` memory); the ~39% surface-readiness number is the
current one.

**Stage:** deployed · **pre-cohort** · pre-revenue
**Path:** idea → built → **cohort #1 runs** → outreach → retention → MRR
*(publishing the founder's own project public is a prerequisite folded under
the cohort gate, not a separate stage)*

## The one move

**Run the first cohort.** Binding gate (founder, 2026-06-24): the product is
ready / outreach starts when a real Buffalo cohort of 4–6 has met — weekly
sessions, a speaker who's done it — and a builder says it helped them learn and
build. No cohort has run yet; demand is unproven until one does. The cohort
backend is built (Cohort Loop 0–3: `/api/cohort-apply`, `/api/cohort/me`,
`/api/admin/cohort/*`) but has **no UI front door yet** — no intake form, no
member-home page, no operator cohort tab. **Flipping one real founder project
public is the prerequisite** (the cohort's week-1 live demo):
`/b/jacobrhinehart/json` returns 200 and server-renders; it reads `projects: 0`
only because the real projects are private — one visibility toggle, not a 404,
not a `/join` task. That toggle serves the cohort; it is no longer the top of
the board on its own.

## Layer × State

| Layer | Decided | Built | Validated |
|---|---|---|---|
| Mission (`/mission`) | solid — committed 06-11 | n/a | empty |
| Product (`/positioning`) | solid — committed 06-11 | deployed | **drift — 0 users** |
| Structure (`structure.md`) | solid | partial — read-model | empty |
| Features (`/features`) | solid | partial — most ship | empty |
| Interface (`/interface`) | solid — WORK-SPEC | partial — honest now | empty |

The entire **Validated** column is empty: distribution hasn't started. Mission
and Product are now *committed* (MISSION.md / POSITIONING.md), up from "set."

## Build side (auto · repo)

- Feature completion: ~85% built / 0% validated
- Codebase health: **1 TODO/FIXME** (down from 7 — honest-record release cleaned
  dead UI) · 531 source files
- Test coverage: 116 spec files (732 unit tests passing as of last full run)
- Churn: heavy regeneration in `/join` and `/events` (active redesign, expected)

## Market side (founder-set)

- Validation: 0 *public* real builder pages (founder's own page is live with
  real projects, currently private — one toggle from being the first)
- Distribution: 0 channels live · 3 named & ready (UB Hacking Devpost, MOS, ACM)
- Retention: no return data yet

## Shipped since last refresh (06-11 → 06-12)

1. **Honest-record release (#13)** — 44-agent audit, 233 findings, 63 high-sev.
   Theme: get the platform's voice off the builder's page + stop writing
   non-coders out. Cut platform voice from record/project pages, de-CS'd the
   indexed discovery copy (`llms.txt`, `.well-known/buffalo.json`, `agents.md`,
   FAQ JSON-LD), fixed lying-state indicators (fake "Ready" pill, false "live"
   dots, premature nudges), fixed the LinkedIn-signup data-loss bug, and shipped
   the **evidenceTrack selector** (the one real feature — makes "logging beyond
   code" true, not just claimed). Correctness + honesty + inclusion, not features.
2. **Target routing (a47b5892)** — opportunity corpus + matcher + `/targets` +
   record trajectory. The routing reframe (record → matching Buffalo
   opportunities, from aggregated public supply) is now built, not just decided.
3. **Public tools reset to 0.0.1 (#12)** — MCP/CLI clean-slate release.

## Drift flags

1. **Binding gate is now "first cohort runs" (cohort-first, 2026-06-24)** — the
   former dogfood visibility toggle is a *prerequisite folded under* it, not the
   gate itself. `/b/jacobrhinehart/json` = HTTP 200 (re-verified 2026-06-14);
   real projects are private so the record reads `projects: 0` — flip one public
   for the cohort's week-1 demo. **The cohort UI front door is now BUILT**
   (branch `feat/cohort-front-door`, 2026-06-24: cohort-intent `/join`, applicant
   band + member room on `/app`, operator admin console; typecheck + lint + 905
   tests green). A builder can apply, an operator can match, a member sees their
   room — the loop runs through the product. Pending: render-verification (needs
   the emulator stack) and a founder-gated deploy.
2. Storage convergence COMPLETE (06-11): `WorkEntry` is the one stored shape.
   Remaining = dead-code deletion only (orphaned milestone routes/service/rules),
   held for sign-off.
3. Token drift — RESOLVED (2026-06-14). Neutral ink is the primary accent;
   blue is the single rationed signal (`blue[400] #4C86F4`, rendered from the
   brand constant `#2F73F0`). DESIGN.md reconciled; source of truth is
   `apps/web/src/tokens/source/color.tokens.json`.
4. Doc drift — RESOLVED (2026-06-14). The ecosystem-wide audience reframe is
   fully propagated; AGENTS/README/DESIGN no longer say "college CS."
5. OPEN — the landing is decided to go one-screen (interactive hero + one
   proof line) but the cut is not yet executed: `DESIGN.md §Landing` and
   `HomeScreen` sections 5–9 are pending.
