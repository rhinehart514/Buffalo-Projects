# status.md — Buffalo Projects

Home base export. Reads structure.md. Refreshed 2026-06-14 (doc-drift audit; Foundation Wave 11 committed).
Build side auto-derived from repo; market side founder-set.

**Stage:** deployed · pre-outreach · pre-revenue
**Path:** idea → built → **dogfood** → first-builder → outreach → retention → MRR

## The one move

**Flip one real project public — one click, not a 30-minute `/join`.**
The page is already live: `/b/jacobrhinehart/json` returns **200** and
server-renders (account "Jacob Rhinehart", GitHub linked). The public record
reads empty (`projects: 0`) **only because the founder's real projects are
private** (founder-confirmed 2026-06-14). Making one project public retires
the central-call risk ("does a real progression record render + send?") and
unblocks every GTM send (all gated on "builder #1 live" = a non-empty public
page). The earlier "still 404" readings were checking the wrong handle
(`jacob-rhinehart` with a hyphen, never registered); the real handle is
`jacobrhinehart`. The "slipped 19+ days" framing tracked that false 404,
not real state. Nothing else on the board beats this one toggle.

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

1. **Dogfood gate one-click-from-open (binding)** — `/b/jacobrhinehart/json`
   = HTTP 200, re-verified 2026-06-14; real projects exist but are private, so
   the public record reads `projects: 0`. The central call has 0 *public*
   instances. Prior "404" readings checked the wrong handle (`jacob-rhinehart`,
   hyphenated, never registered). Everything downstream waits on one visibility
   toggle, not a build.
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
