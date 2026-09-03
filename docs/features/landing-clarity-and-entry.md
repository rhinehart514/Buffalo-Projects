# Landing: easier to understand, easier to get in

Status: historical feature decision, superseded 2026-07-31. Do not implement
the proof-record hero or paste-first product promise from this brief. The
current landing job is to describe Buffalo Projects Incubator interest intake
honestly, including that no dates are announced and no incubator is active. See
`POSITIONING.md` and `DESIGN.md`.

Picked 2026-06-10. Founder's reason: the landing's job right now is comprehension
and entry speed — not a new hero concept. Big hero bets (live founder record as
hero, human/agent split-screen, root-as-ecosystem-directory) were explicitly NOT
picked this round.

## Requirement, in independent language

A first-time visitor — a Buffalo college student who just shipped something —
must (a) understand what Buffalo Projects is within the first viewport, and
(b) be able to start with one action from the landing page itself. Two tests:

1. **3-second test:** someone who has never heard of the product reads only the
   first viewport and can say "it turns what I shipped into a page I can send."
2. **One-action entry:** pasting a repo URL / live URL / doc link / plain
   description on the landing leads into the real join flow with that paste
   preserved — no retyping, no dead-end preview.

## Current state (observed 2026-06-10)

- `apps/web/app/(public)/page.tsx` + `apps/web/app/(public)/_components/`.
- Hero: "Claim what you shipped." + `LandingWorkDemo`, a playable terminal demo.
  The visitor CAN type what they shipped and see a parsed preview — but the
  preview is throwaway: it never saves and never hands off to `/join`. The CTA
  ("Start with one project") routes to `/join` empty-handed. That's the friction
  to kill: the visitor does the work twice.
- Below the hero: mission section, profile-anatomy list, how-it-works
  (Claude/Cursor · GitHub · CLI), agent-readability section, Buffalo closer.
  Five sections of capability claims before any proof. Candidates for
  compression — the repo rule "compress the human surface; the JSON twin
  carries completeness" applies to the landing too.

## Shape of the work

- Feature type: this is funnel/comprehension work, not a new defensible feature
  (the defensible additions are the two sibling specs:
  `landing-velocity-strip.md`, `agent-front-door.md`).
- Interaction shape: the existing paste-first join flow
  (anonymous extraction → include-rail preview → account as keep-gate) is the
  entry; the landing demo becomes its true first step rather than a simulation.
- Mechanism (suggested, not mandated): carry the hero paste into `/join` —
  either route with the paste as state/param into the existing anonymous
  extraction, or run the same extraction inline and make the demo's preview
  panel the real include-rail with a "keep this" CTA. Reuse the join flow's
  extraction path; do not build a second parser.
- Copy: keep "Claim what you shipped." (strategy-mandated hero line,
  STRATEGY.md). Simplification means fewer competing sections and a shorter
  path to the paste box, not new positioning language.

## Constraints (repo doctrine)

- Never fabricate evidence in previews: milestones/sources only render for the
  scripted example, never for visitor input (existing `isExample` discipline in
  `LandingWorkDemo` — preserve it).
- No filler on public surfaces; missing content renders as nothing.
- Signup must not present a public link (handle = account identifier).
- Visual system: `buffalo-design` skill before any UI work; flat OSS-telemetry
  POV, glass on floating chrome only.

## Proof plan (done = proven)

- Browser walkthrough recorded/screenshotted: paste a real repo URL on the
  landing → arrive in join with that work already extracted → reach the
  keep-gate. No step repeats input.
- 3-second test run on at least one person who hasn't seen the product (or an
  adversarial fresh-context agent given only a first-viewport screenshot):
  they can state what the product does.
- Existing landing/join tests pass; no regression in the demo's
  never-fabricate behavior.

## Research this stands on (2026-06-10 sweep)

- Evil Martians' study of 100 dev-tool landing pages (2025-07): centered hero,
  two CTAs (one specific action + one docs), trust block immediately after
  hero, problem-narrative copy beats feature lists.
- Live/interactive in-page demos are replacing static screenshot heroes across
  the category; the high-craft version is the real product inline, not a
  sandboxed tour.
- Category context: claims-based profile products died 2025–26 (Read.cv,
  Polywork, Bento); the landing must read as "a record that updates itself,"
  which argues for showing the real flow over describing it.
