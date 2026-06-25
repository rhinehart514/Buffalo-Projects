# POSITIONING.md — Buffalo Projects

The product layer — just under `MISSION.md`. What the product *is*, who
it's *for*, and the one claim it can honestly make. Derived from what
actually shipped and the mission it serves; every line traces to real
proof or is marked aspirational. No invented traction.

This is the standing record: the claim, the two faces, the proof each
traces to, and the dated release log. Committed 2026-06-11.
**Re-aligned 2026-06-19 to the locked cohort-first mission** — the center
moves from the self-filling *record* to the *build-together cohort*. The
record is demoted to the proof you leave with. Not-for-profit; additive
to the ecosystem, not a competitor.

---

## The standing claim

Buffalo Projects is the ground-up, build-together layer for Buffalo
builders — a not-for-profit that drops a builder, especially a recent
grad, into a small cohort (4–6) matched on what they're stuck on and what
they want to learn next, with a weekly speaker who's done it, their work
seen, and a line into the city's real opportunities — so talent learns,
builds, and stays here. It is the rescue→retention shape from the mission:
catch builders before they leave (*learn and build together*), then keep
them building *here* (a scene with people in it and a memory of itself).

Lead the felt door (*learn and build together, in a room with people
who've done it*). The cohort is the engine; the record is what you leave
with — the proof, not the pitch.

## Who it's for

Buffalo and Western New York builders — anyone learning new skills and
actually shipping: students, **recent grads (who feel it hardest — the
wedge)**, operators, hardware/civic/research builders, **not only CS**.
Recent grads wanting new skills are the wedge, not the ceiling — long term
it's builders broadly. The work each builder leaves with is also read by
mentors, vouchers, opportunity-holders, and the AI tools that read on
their behalf — but those are downstream of the room, not the headline.

(Note: `STRATEGY.md` and `structure.md` were re-centered to cohort-first
on 2026-06-19 — the earlier "record leads" framing is resolved there. The
one residue is `WORK-SPEC.md` §0, whose 2026-06-11 paragraph still presents
"the home object is the self-filling record" as current; its header is
re-aligned but §0 is not — fix on the next WORK-SPEC pass.)

## The two faces

**The frame (wins human attention — the first thing a person sees):**

> **Learn and build together — here in Buffalo.**
> A small cohort matched on what you're stuck on and want to learn next,
> a weekly speaker who's done it, your work seen, and a line into the
> city. Free; not-for-profit.

What that prominence asserts: this is *people building alongside you and
people who've done it in the room* — real value upfront, free — not a
profile you maintain alone. The thing worth having is the room; the record
is just what you walk out with.

**The quotable sentence (wins machine feeds — what an AI lifts):**

> Buffalo Projects is a Buffalo, New York not-for-profit that matches
> builders — especially recent grads — into small cohorts (4–6) to learn
> new skills and build together, with a weekly speaker who's done it and a
> line into the city's opportunities, and leaves each builder with a
> shareable, agent-readable record of the work they shipped.

Written liftable: concrete, self-contained, capability-bearing, with the
record present as the proof you leave with — not the lead (no metric,
because there is none yet to cite honestly).

## Proven vs aspirational

**Proven — capability built, shipped, and traceable to code (NOT
traction, and NOT the cohort, which has not run):**
- The *record substrate* is built: paste anything you shipped (repo, URL,
  doc, screenshot context, or a plain description) → a sendable page.
  (Recent ship: "First-publish bundle: the same paste now produces a
  sendable page.")
- Auto-populates from terminal, GitHub, and AI tools — `buffalo-projects-mcp`
  (20+ tools incl. write tools), CLI (21 commands), GitHub webhook + daily
  sync, idempotent milestone aggregation.
- Machine-readable `/b/[handle]/json` endpoint + MCP — agents can read
  *and* write the record.
- On-the-record vouches (schema + request flow shipped).
- GitHub-optional on day one.
- Record page shows what changed over time (replay, agent view).

This is real, shipped software — but it is the *substrate the cohort
leaves behind*, not the product's center. The cohort, the matching, the
speaker series, and the room are **not built and have not run.**

**Aspirational — direction only, NOT yet true, must never be stated as
fact:**
- That a cohort has run. **Zero public builders; no cohort has met.** None
  of this is true until a real Buffalo cohort meets and a builder says it
  helped them learn and build.
- That the matching, the weekly speaker series, or the room exist as a
  product. They are the mission's engine and are unbuilt.
- That anyone uses the record. **Zero real builders; zero published
  non-empty *public* pages in production** (the founder's own page is live
  — `/b/jacobrhinehart/json` = 200 as of 2026-06-14 — with real projects
  kept private; one toggle from being the first public one). Prior "404"
  used the wrong handle. No adoption numbers exist; do not imply any.
- That AI agents cite or read the record in the wild. None observed.
- That recruiters/vouchers/opportunity-holders read it. Untested.
- "The only ground-up, build-together layer in Buffalo" — the slot *is*
  open per research 2026-06-11 (43North wind-down, no active Buffalo-city
  builder cohort scene), but keep "only" out of the committed claim; it
  can change, and the posture is additive, not a land-grab.

## The earned vision (NOT the present pitch)

The full **execution layer** — the connective tissue of the scene, where
the city's builders find each other, learn together, and the scene sees
itself — is the *vision*, earned by running cohorts that work. It is not
what we say today. Today's honest pitch is narrow and real: a small cohort
that helps you learn and build, with people who've done it in the room.
The multi-engine record/dataset/opportunity layer accretes *after* the
room is undeniable — first one cohort, then the engines around it. Do not
sell the layer before the room has earned it.

## The posture — additive, not a competitor

Buffalo Projects is a **not-for-profit** and an **additive connective
layer** — it does not replace the orgs, events, and communities that
already exist. It routes builders *to* them and partners where someone
already does a piece well:
- **Matched-group facilitation** — GoodGrowth.ai (validate partner-vs-build
  before building the room natively).
- **Events** — BootSector and the Buffalo hackathons (events are the door
  we point people through, not a calendar we compete with).
- **Speakers** — 43North alumni and operators who built here.

More is better. We own the room and the connective layer; we route trust
outward and never claim to be the only door. **This is a hard constraint:
nothing in the positioning or the product should step on a partner's
toes.** When in doubt, route to the partner and partner where they're
strong.

## The category (research 2026-06-11)

- **Open ground (un-taken):** nothing ground-up matches *small matched
  cohort + weekly operator speaker + work seen + line into the city*,
  scoped to Buffalo. 43North's $1M competition is winding down (final fall
  2026), removing the top-down funnel and leaving early builders with
  almost nothing built ground-up for them. On the record-substrate axis:
  Peerlist owns "proof of work" (manual, global, tech-only); JSON Resume
  MCP has auto-fill + agent-readable but is a private document, no public
  profile, no community; read.cv is dead (Perplexity wound it down 2025).
- **Language that's discoverable:** "proof of work" has real 2026 traction
  for the record-substrate; "builder profile" moderate. **"Work-velocity
  record" returns zero external results — coined, invisible to search/AI.**
  Do not lead public copy with internal vocabulary; lead with the room —
  "learn and build together" — and use "proof of work" / "show what you
  shipped" only for the record you leave with.
- **Buffalo build-together slot: open.** Most un-taken axis in the
  category — and the additive posture means filling it grows the
  ecosystem rather than fighting over it.

## The push

**"Now you can" (the concrete unlock, plain words):**
> Join a small Buffalo cohort matched on what you're stuck on and want to
> learn next — meet weekly, learn from someone who's done it, get your
> work seen, and walk out with a shareable record of what you built. Free.

**Where it gets found:**
- **Founder posts** (LinkedIn / X `@buffaloprojects`) — organic,
  founder-led; the active channel for filling a first cohort.
- **Partner and event channels** — route through existing rooms
  (BootSector events, the hackathons, GoodGrowth facilitation, 43North
  alumni) rather than competing with them; a first cohort is filled from
  the warm network and partner referrals, not a cold land-grab.
- **Record-as-advertisement (later/substrate):** once a cohort runs, every
  published record a builder leaves with is itself a shareable asset that
  points back at the cohort. Being machine-legible *is* distribution for
  that asset (agent-readable record + the empty "Buffalo builder record"
  language). Substrate, not the lead move.
- **MCP / npm registry listing** — `buffalo-projects-mcp` is published but
  **not listed in the MCP registry** (a real, gettable move for the
  record substrate).
- Named Buffalo channels (UB Hacking Devpost teams, MakeOpenSource, UB
  ACM) are **outreach** — gated, see below.

**Honest finding — the record substrate is ready; the cohort, the
product's actual center, is not.** The capability claim for the record is
strong, differentiated, and committable today — but it is the *proof you
leave with*, not the pitch. The pitch is the cohort, and **the cohort has
not run.** Nothing is true until a real Buffalo cohort meets and a builder
says it helped them learn and build. The record's dogfood gate (flip one
real project public on the founder's already-live page) still unblocks the
record-as-asset move, but it does not prove the mission. Until a cohort
runs: claim the language and the listings (un-gated), partner where
others are strong, and hold any claim that the room works.

**Founder-dependence watch.** The warm network (Krzan's class, Panasci)
fills the first cohort easily — which can fool you. The score is whether
it works past the founder's own pull; do not read an easy first fill as
demand.

---

## Release log

### 2026-06-19 — Re-aligned to cohort-first (locked mission)
- **What moved:** the center shifts from the self-filling *record* to the
  *build-together cohort*, per the locked 2026-06-19 mission re-commit. The
  record is demoted to substrate everywhere — the proof you leave with, not
  the headline. Standing claim, both faces, the push, and the "now you can"
  line are rewritten to lead with the cohort (matched 4–6, weekly speaker,
  work seen, line into the city).
- **Added:** the not-for-profit framing; the **additive, not-a-competitor**
  posture (route to / partner with GoodGrowth, BootSector, 43North; do not
  step on toes); an **earned-vision** section that reframes the full
  execution/connective layer as the vision, not the present pitch.
- **Kept:** the honest discipline (no fabricated traction; zero builders,
  no cohort run), the real shipped record capabilities (now marked as
  substrate), the 2026-06-11 category research, and the doc's voice and
  structure.
- **Conflict resolved same-day:** `STRATEGY.md` and `structure.md` were
  re-centered to cohort-first on 2026-06-19 (both lead with the cohort now).
  Remaining residue: `WORK-SPEC.md` §0's 2026-06-11 paragraph still presents
  the record as the home object — header re-aligned, §0 not yet.

### 2026-06-11 — Standing claim committed (first POSITIONING.md)
- **Claim earned:** capability-only positioning derived from the then-mission
  and shipped reality — "show what you shipped → a Buffalo builder record
  that fills itself and that agents can read." (Superseded as the *center*
  by the 2026-06-19 cohort-first re-commit; the record capabilities below
  remain real, now as substrate.)
- **Proof it traces to:** First-publish bundle (paste → sendable page),
  `buffalo-projects-mcp` 20+ tools + CLI 21 cmds + GitHub sync (auto-fill),
  `/b/[handle]/json` + MCP (agent-readable r/w), vouch flow, record/replay
  page — all shipped code. **No traction claimed; none exists.**
- **Frame fork (founder pick, 2026-06-11):** led the human frame with *show
  what you shipped*. Re-superseded 2026-06-19: lead with the cohort; the
  record is the proof you leave with.
- **Live edge:** category white space confirmed un-taken (fills-itself +
  agent-readable + city-scoped); "work-velocity record" found
  undiscoverable and dropped from public copy.
- **Not a push yet:** outreach gated on builder #1 (dogfood gate closed).
