# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Read `AGENTS.md` first. It is the canonical repo contract — product
invariants, monorepo layout, routes, API namespaces, architecture
boundaries, UI rules, commands, and known drift. Do not duplicate it
here; duplicate instructions drift. When this file conflicts with
`AGENTS.md`, `AGENTS.md` wins.

This file adds only what `AGENTS.md` does not: a root-doc map and a
dated snapshot of where the product actually stands today.

## Root docs by task

- `COMPANY-THESIS.md` — company thesis beyond the current software wedge.
- `STRATEGY.md` — product and copy direction (updated 2026-06-11 to the
  ecosystem-wide, artifact-agnostic audience; the old "college CS first"
  framing is gone).
- `MISSION.md` / `POSITIONING.md` — committed mission and standing
  product claim (both committed 2026-06-11).
- `structure.md` — what the product is centered on (the builder's
  self-filling record) and its main loop.
- `WORK-SPEC.md` — work-velocity vocabulary and IA contract.
- `DOMAIN.md` — read before changing schemas, services, privacy, source
  ingestion, or state machines; documents legacy field-name debt.
- `DESIGN.md` — UI direction and the anti-generic blocklist.
- `PRIMITIVES.md` — the core-primitive contract (variants / sizes /
  states / slots + the rename/prune ledger); pairs with the `/design`
  showcase as the rendered proof.
- `STACK.md` — the design-engineering foundation and roadmap (Tailwind
  v4 `@theme` via Style Dictionary, React 19, shadcn-on-Base-UI, the
  authored motion language, and Astro as a deferred Phase 2).
- `GTM-ENGINE.md` / `ECOSYSTEM-MODEL.md` — public shipping cadence and
  the event→builder→project→opportunity loop.
- `gtm-context.md` — ICP, channels, and the live outreach gate.
- `status.md` — **the live current-state export.** Refreshed by
  `/status`. When this CLAUDE.md snapshot and `status.md` disagree, trust
  `status.md` (it is regenerated; this file is hand-maintained).

# GTM

@./gtm-context.md

## Current state (snapshot 2026-06-12 — verify against `status.md`)

**Stage:** deployed · pre-outreach · pre-revenue. The product is built
and live; distribution has not started, so there are zero real users and
no usage metrics. Keep public claims as capabilities, not numbers.

**The binding blocker (corrected 2026-06-14).** The dogfood gate is one
click from open. The page is LIVE:
`buffaloprojects.com/b/jacobrhinehart/json` returns HTTP 200 and
server-renders (account "Jacob Rhinehart", track: builder, GitHub linked).
The public record is empty (`projects: 0`) **only because the founder's
real projects exist but are private** (founder-confirmed 2026-06-14).
Every prior "HTTP 404" in these docs was checking the wrong handle —
`jacob-rhinehart` (hyphen) was never registered; the real handle is
`jacobrhinehart` (no hyphen). Every GTM send is still gated on "builder
#1 live" (a non-empty public page), but the remaining move is one
visibility toggle — flip one real project public — not a `/join`. The
"slipped 19+ days past kill rule" framing tracked a wrong-handle 404, not
real state. Nothing on the board outranks publishing one project.

**Built but not yet in `AGENTS.md`'s route lists** — the live tree is
ahead of the contract doc here:

- `app/(gtm)/targets` + `/api/targets` + `apps/web/src/lib/targets.ts`
  (~746-line matcher) + `apps/web/src/data/buffalo-opportunities.ts` —
  the **opportunity-routing reframe**: a builder's record matches against
  an aggregated public Buffalo opportunity corpus (events, grants,
  programs). Supply is aggregated, never seeded. This moved opportunity
  routing from a loop-tail to a center concern; `structure.md` reflects
  it, `AGENTS.md` does not yet.
- `app/(public)/design` — design-reference route.

**Storage shape.** Convergence is complete: `WorkEntry` is the one
stored shape. Orphaned milestone routes/service/rules are dead code held
for sign-off, not live paths — confirm before extending anything
milestone-named (see `workEntryService.ts` vs `workLogService.ts`).

**Active drift to expect** (from `status.md`):

- Audience reframe fully propagated (2026-06-14): `MISSION`/`POSITIONING`/
  `STRATEGY`/`WORK-SPEC` and the contract docs (`AGENTS`/`README`/`DESIGN`)
  all agree on the ecosystem-wide, artifact-agnostic audience. No "college
  CS" language remains.
- Color reconciled (2026-06-14): neutral ink is the primary accent; blue is
  the single rationed signal (`blue[400] #4C86F4`, from the brand constant
  `#2F73F0`). Source of truth: `color.tokens.json`.
- Landing: a one-screen cut is decided but not yet executed — `DESIGN.md`
  §Landing and `HomeScreen` sections 5–9 are pending.

## Working notes

- For UI work, run a browser check against the actual local route
  (`pnpm dev:emulator`, then sign in with the seeded dev login). Judge a
  surface as sendable by rendering it, not by a code checklist.
- Dynamic pages never return a true HTTP 404 (Next.js streaming keeps the
  status 200); to check whether a builder page is really published, hit
  the JSON twin at `/b/[handle]/json`, not the HTML page.
