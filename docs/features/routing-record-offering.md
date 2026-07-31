# The offering — a self-filling record that routes builders to Buffalo opportunities

Status: historical product direction, superseded 2026-07-31. Opportunity
routing, targets, and the self-filling record are inherited capabilities and
research, not the current Open Cohorts offer. Do not execute the phases or
public copy below without a new decision in `STRATEGY.md` and `FORWARD.md`.

Status: brainstormed 2026-06-11 via `/features` (surface altitude, frontier
focus), after a ruthless market-research audit (same session). Constrained
by `MISSION.md`, `POSITIONING.md`, `structure.md` — and it **moves a
deferred leg of those docs to the center** (see "What this changes").
Written to be read by a build agent with no memory of the session.

---

## Why the product was re-centered

A four-scout disconfirmation audit (sources in the session ledger) found
the prior spine sat in a cursed category:
- **Profile-first products die; profile-as-exhaust products live.** Every
  corpse (Polywork, Read.cv, Triplebyte, Stack Overflow Developer Story,
  About.me, Coderwall) asked a user to maintain a record read by an
  audience that never asked for it. Survivors (GitHub, LinkedIn, Devpost)
  make the profile a byproduct, read by someone who already needed it.
- **The proactive reader is a phantom.** Recruiters triage in 7–11s from
  the ATS/LinkedIn, click links builders *push* them, and check
  references off-platform at the very end. A browse-able builder network
  is the exact thing Polywork/Read.cv could not summon.
- **Three of four frontier bets were near-disconfirmed as platform
  bets:** agent-reads-your-record-for-recruiters (their AI reads their own
  pipeline), llms.txt-style agent-readability (failing adoption), and the
  hyperlocal *network* (thin-density death). What survived: single-player
  utility, the *builder's own* agent as reader, and the provenance gather.

**The reframe (founder calls, 2026-06-11):** the product is **single-player
first** — it must be useful to one builder with zero audience and zero
other users on the platform. The record's *job* is to **route the builder
to the Buffalo opportunities, mentors, and events that fit what they are
building.** Matching gives the record the one thing recall/outbound
lacked: a compounding return loop (fuller record → better matches → reason
to keep it filled). B2B (recruiters/opportunity-holders) is the demand
side, layered on later.

**The metric that now governs every surface:** *single-player return via
relevant routing* — does the record surface an event/grant/program (later:
person) the builder didn't know about and acts on, this week, with no
other users present? Concierge-testable by hand.

**The make-or-break that keeps this out of the matching graveyard
(Triplebyte, Pallet):** supply must **not** be seeded liquidity. It comes
from opportunities that **already exist publicly** — the match is
*discovery*, valuable even with no response and no other users. The moment
"mentor/opportunity" means "someone who signed up here," the product
re-enters the liquidity trap. Founder call: **aggregate public supply now,
layer B2B-posted supply on top later.**

---

## The motivation layer — "build toward a target" (committed 2026-06-11)

The reframe that gives the record a reason to be returned to. The record
is not a résumé you maintain (a chore — the graveyard's death) but a
**progress bar toward a target the builder chose.** The funnel gains an
**Aim** step: Find → **Aim** → Fit → Apply. *Aim* — committing to build
toward a dated target — is the act that creates the return loop, and every
time the builder builds toward it, the record fills itself. The motivation
problem and the self-filling problem solve each other.

**Events and opportunities are one noun from the builder's view: a
target** — a thing with a deadline and a bar that you aim at, prepare for,
and show up to with your work. They stay separate *data models/corpora*
(different sourcing: `buffalo-events.ts` vs `buffalo-opportunities.ts`)
but unify on the **surface** as targets.

**The `/events` surface is therefore bidirectional (the chosen durable
shape — founder picked the durable `/events` rail + "building toward an
event is strong", 2026-06-11):**
- **Upcoming target → "build toward it":** pick it; see what it takes and
  the gap from your record; the record tracks readiness as you build.
  Forward, motivating, recurring — the return loop.
- **Past target → "make it count":** you shipped here → the opportunities
  you now qualify for. The rescue moment.

**The event is the record you don't have yet (cold-start fix):** an
event's `ecosystemGroup` already says what kind of builder you are, so the
surface routes to real targets with **zero record** — value at first
touch. The account + record is the upgrade that *sharpens* matches, never
a toll paid before value. The event→opportunity bridge (ecosystemGroup →
opportunity type + stage + tags, ranked local-first) is the zero-record
matcher.

**Discipline:** "your gap toward [target]" is forward help to aim; the bar
is always the target's own, quoted — never our judgment of the builder's
work. Reads as encouragement, not grading.

## The value arc — Find → Fit → Apply (committed 2026-06-11)

The product's value is one funnel, not three features. Founder calls:
lead with **corpus-as-bait, record-as-hook**; the North Star value vector
is **"apply with your record."**

- **Find (corpus — public, get-found):** an always-current public surface
  of Buffalo opportunities (events + grants/programs). The fastest way to
  get found — the survivor property the graveyard rewarded. Useful with
  zero record and zero other users.
- **Fit (gap-to-unlock — the hook, requires a record):** "Do I qualify?
  What would it take?" — answered against the opportunity's *own* stated
  bar (never our judgment of the builder's work; the no-quality-scoring
  rule holds because the bar belongs to the opportunity, quoted). This is
  the conversion mechanic: it cannot be answered without a record, so it
  turns a corpus browser into a record builder, and the gap is closeable
  by *building* — which fills the record (the compounding loop).
- **Apply (apply-with-your-record — the North Star):** the record becomes
  the thing you apply *with*. A ladder, bottom rung is single-player:
  - **v0 — the record assembles your application** (ship-now,
    single-player): point it at an opportunity → strongest
    evidence-backed packet/materials. No opportunity-side adoption needed.
  - **v1 — one-click apply:** pre-fill/generate materials where the
    opportunity has a form. Builder-side.
  - **v2 — opportunities accept the record natively** ("Apply with
    Buffalo Projects"; their reviewer/agent reads the JSON twin). The
    company move + real-payer path + un-copyable position. Adoption is
    *earned* by winning v0, never a precondition.

This arc reconciles get-found with defensibility: the corpus is found and
free; the record is the moat; "apply with your record" is where the moat
pays off.

## What we offer (surfaces), sequenced

### Phase 1 — Prove single-player routing on events + grants/programs

The smallest product that surfaces a real Buffalo opportunity to one real
builder, matched to what they built, and they act on it.

1. **Aggregated Buffalo opportunity corpus** — the enabler. Curate/scrape
   public supply: **events** (Luma, Devpost galleries, UB clubs,
   MakeOpenSource, Open Coffee) and **grants/programs/fellowships**
   (43North, UB, WNY funds, accelerators). No user-seeding. This is the
   gather that makes single-player matching possible. Reuse/repoint the
   existing severed `/events` asset (own headerless route, Luma date-rail)
   as the events slice of this corpus.
2. **"What's next for you"** — the home routing surface on the record:
   given the builder's record, the events/grants/programs that fit. Not a
   generic list — ranked to *this* builder.
3. **Explainable match** — every suggestion shows *why* it fit, anchored
   to provenance ("you shipped a hardware demo → WNY hardware grant"; "you
   used Postgres + shipped an API → this program"). Frontier: AI matching
   over *evidence of real work*, not keyword-over-resume.
4. **Capture-at-ship (fuel, not the point)** — catch the shipped thing at
   the AI-session/terminal/commit moment as a private draft, so the record
   is rich and current enough to route well. Wire the existing half-built
   `buffalo capture` to actually POST to the hosted record (today it only
   edits local `project.md`).

Proof of life (done = proven):
- **Concierge first:** by hand, match one real Buffalo builder's record to
  3 real current Buffalo opportunities they didn't know about; one acts
  (RSVPs / applies / shows up). No code required to run this test.
- Then: the corpus + match surface reproduces that by software for a
  second builder.

### Phase 2 — Deepen single-player + the surviving agent bet

5. **Agent-does-the-routing (MCP, single-player)** — the builder's own
   co-pilot queries "what should I apply to / show up to in Buffalo" and
   the record + corpus answer. The one agent-reader with no graveyard
   (reader = the builder's agent, working for them — not a phantom
   recruiter's AI).
6. **Richer capture** — non-git paths (AI-session logs at
   `~/.claude/projects/**`, batch entry, doc-folder scan) so non-code
   builders' records fill too (artifact-agnostic moat holds), improving
   match quality for them.
7. **Mentor warm-intro suggestions** — "you're building hardware → talk to
   [named person/org]." A *suggestion* drawn from public/known rel
   graph; does **not** require the mentor on-platform (avoids the trap).

### Phase 3 — The B2B demand side (the payer)

8. **Opportunity-holders claim/post into the corpus** — recruiters,
   43North/Foundation, founders, programs place or claim opportunities;
   matched builders are reachable. This is the seeded-supply layer, added
   only once builder activity makes the view worth buying.
9. **Regional builder-visibility B2B/grant sale** — the research named
   TechBuffalo / 43North Foundation / the $12M Talent Initiative as the
   only real payer (and a potential competitor → sell *into*, not
   against). Not $29–99/mo individual SaaS; a regional B2B/grant contract
   to be their builder-visibility + routing layer.

Proof of life: an opportunity-holder posts a real opportunity and reaches
a matched builder who responds; first paid/grant commitment.

### Removals (cutting is a move)

- **Kill the public builder-browse/directory/network-feed** framing — the
  two-sided dream the graveyard punishes. Private-first, single-player.
- **Demote recruiter-facing `/json` from acquisition headline to
  plumbing** — that reader is a phantom; keep the JSON twin as a feature,
  stop selling "agents will read you" as the story.
- Carry the earlier kills (scoring tools: `check_density`, `lint_section`,
  `compare_to_examples`, `suggest_next_proof`) — they grade a builder's
  work, violating the no-quality-scoring rule.

---

## What this changes in the committed docs

This is a real shift, flagged honestly per "name the conflict in one line":
- `structure.md` lists opportunity as the *tail* of the loop
  ("...→ validate → opportunity → back to ship") and says the
  opportunity/validation legs are "not yet exercised." **This reframe
  moves opportunity *routing* to the product's center** as the
  single-player payoff, not the tail.
- The MCP boundary statement explicitly says Buffalo Projects "does not
  yet provide an opportunity marketplace … not an opportunity supply or
  routing system." **The aggregated-corpus model is a routing system over
  *public* supply** — reconcile that statement before shipping the match
  surface; the boundary was written to avoid overclaiming a *seeded
  marketplace*, which this still is not.
- Positioning leads "show what you shipped." The felt door may now be
  "**see what you're building unlock Buffalo opportunities**" — the record
  is the means, routing is the payoff. Re-run `/positioning` before any
  public claim.

---

## The single discipline line

Hold the supply boundary: **aggregate public opportunities; never depend
on seeded supply for day-one value.** A match must be useful as discovery
with zero other users on the platform. The day the product needs
opportunity-holders to have signed up before a builder gets value, it has
become the matching graveyard. Everything in Phase 1 must work against
purely public, already-existing Buffalo supply.
