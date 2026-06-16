# Whole-Product IA — WILDCARD: "The Witness Stream"

Status: design proposal only (no code). One of several competing whole-product
IA approaches. Grounded in `_ia-research-brief.md`, the decided heads
(MISSION re-centered 2026-06-15, POSITIONING, structure.md,
inside-ia-record-is-the-app.md), and a Mobbin scan (2026-06-15).

---

## 0. The wildcard principle (and why it is not on the standard list)

**Organizing principle: THE WITNESS STREAM.** The product is organized around
the *moment a write lands and is witnessed* — not around the stored object tree,
not around time, not around an inbox of unread changes. Every surface is a
different **vantage** on one continuously-attended record. The spine has two
axes held at once:

- **what was made** (the work — RECORD > PROJECT > WORK ENTRY), and
- **who is attending it right now** (the witness — you tending it, a voucher
  confirming it, an agent reading the twin, a recruiter's bot fetching it).

The home object is still the RECORD. What changes is the *organizing verb*: not
"store and arrange," but **"attend."** A work entry is not interesting because it
exists in a list; it is interesting at the instant it *lands and someone sees it*.
The whole product is a stream of those instants, rendered for whoever is present.

**Why this is genuinely outside the brief's 10 axes.** It is not Object-first
(#1) — the object tree is the *content*, not the spine. It is not Time/
progression (#3) — chronology is one lens, but the axis is *attention*, not
sequence (a 2-year-old entry being witnessed *right now* by a recruiter's agent
is live; a just-written private note nobody will read is quiet). It is not
Return/inbox (#9) — there is no unread queue you clear; witnessing is continuous
and ambient, not a backlog. It is not presence-as-a-feature bolted onto a feed —
presence IS the organizing axis, and (critically) it is **de-vanitized**: you
never see counts, only the *fact and kind* of attention.

**The enabling capability, < 2 quarters old.** This only became designable in
2026 because of **agent-writable identity over MCP plus content-negotiated
machine reads**: the record now fills itself from an actor (your CLI, your
GitHub, your AI co-pilot) AND is read by other actors' agents (a recruiter's
assistant fetching `/b/[handle]/json`, an AI search crawler). Before agent
read+write, "attention to a record" meant page-view analytics — a vanity meter.
Now attention is a *typed, attributable event* (this actor wrote this entry from
this source; this agent read the twin). The Witness Stream is the IA that takes
that newly-typed event and makes it the product's organizing unit instead of
hiding it in a log. The brief's own deepest finding — "the agent is an ACTOR on
the record, not a parallel surface" (§5.3) — is the seed; this approach makes it
the *whole structure*.

**Relation to "the record IS the app": it EXTENDS it.** Tend-mode and read-mode
still collapse into one edit-in-place surface. The Witness Stream adds the second
axis the inside decision left implicit: *who else is present at the record.* The
inside decision answered "where do I edit" (in place, on the real object). This
answers "why does editing in place feel alive" — because the record is attended,
and the product shows you, calmly, that the work is being seen. That is the
literal expression of the mission's soul (**being SEEN**) as an IA spine, not a
slogan.

**The one law that keeps it wholesome.** Attention is shown as **fact and kind,
never as a count or a rank.** "An agent read your record" / "Dana confirmed this"
/ "GitHub filled this in" — never "47 views," never "trending," never a presence
bar chart. The Mobbin scan found that nearly every shipped presence/activity
surface (ClickUp Pulse bar charts, Circle "LIVE" badges, X Spaces speaker grids)
is a scoreboard. **The Witness Stream is the de-scoreboarded version of ambient
presence** — and that restraint is exactly what makes it killable and exactly
what makes it ours.

---

## 1. Object model (unchanged — this is a spine, not a remodel)

The decided model is preserved verbatim; the Witness Stream re-spines it, it does
not re-noun it.

`RECORD` (person, home object) **>** `PROJECT` (unit of meaning) **>**
`WORK ENTRY` (atomic; carries `ACTOR` + `SOURCE`). Plus `SOURCE`, `VOUCH`,
`OPPORTUNITY`, `ACTOR`.

One new *relationship* (not a new object) is promoted to first-class because it
is the spine: **ATTENTION** — a typed, attributable event that some ACTOR
witnessed some object. It is not stored as a builder-authored thing; it is
emitted by the system (an agent fetched the twin; a voucher opened the link; a
source wrote an entry). It renders as a quiet plain sentence, never a metric. It
is the connective tissue, modeled like Linear's activity line, not like a
view-counter.

### Object cards (every field filled)

**RECORD** (the home object; the page you send; the surface you live in)
- Core content: the builder's name, one-line identity (quiet text), and the work
  itself (projects). Identity is *above* the work and *smaller* than it.
- Metadata: handle, track (builder/operator/civic/research — artifact-agnostic),
  visibility (public/private), arrangement + theme (owner-curated, never
  claim-authored), created date.
- CTAs: Tend (edit in place), Preview (flip read-only), Send (copy the link),
  Arrange (reorder/hide sections), Set visibility.
- Nested objects: PROJECT (many), SOURCE (many), VOUCH (many, attached down at
  entry/project), and the live ATTENTION line.
- Witness vantage: the RECORD is the *stage*; everything else is what's on it and
  who's watching.

**PROJECT** (unit of meaning; opens in place, never a sibling page)
- Core content: project name, what it is (one line), the work entries under it,
  its sources, its visual artifact (screenshot/demo/repo — artifact-agnostic).
- Metadata: status (active/shipped/archived — a state, not a score), track,
  visibility, primary source link, last-filled timestamp.
- CTAs: Open-in-place (expand), Tend, Attach source, Request vouch, Set
  visibility, Feature/reorder.
- Nested objects: WORK ENTRY (many), SOURCE (many), VOUCH (many).
- Witness vantage: a project glows (rationed blue) for a beat when a source just
  filled an entry into it, then settles.

**WORK ENTRY** (atomic; the unit a write lands as; the smallest witnessed thing)
- Core content: what happened, in one plain sentence ("Shipped the auth flow",
  "Pushed 4 commits to the parser", "Wrote the grant narrative").
- Metadata: `ACTOR` (who/what made it — you, GitHub, your CLI, your AI co-pilot),
  `SOURCE` (where it came from — provenance), timestamp, provenance marker
  (auto-pulled vs you-wrote-it — **binary, never numeric confidence**), review
  state (`live` / `needs your eyes`).
- CTAs: Confirm ("needs your eyes" → live), Edit in place, Attach to a different
  project, Hide, Request vouch on this.
- Nested objects: VOUCH (a witness to *this specific* entry).
- Witness vantage: the entry is the atom of the stream — it *lands*, carries its
  actor chip + source, and either settles as `live` or waits as `needs your eyes`.

**SOURCE** (first-class — the literal "fills itself" mechanism; brief §4.6)
- Core content: source name (GitHub, terminal/CLI, your AI co-pilot via MCP,
  Calendar, RSS, pasted link), connection state.
- Metadata: connected/disconnected, last write time, scope (which projects it
  feeds), actor identity it writes as.
- CTAs: Connect, Disconnect, Re-scope, Preview what it would write.
- Nested objects: the WORK ENTRYs it has authored.
- Witness vantage: sources are the *non-human witnesses that also write* — they
  are why the stream moves while you sleep.

**VOUCH** (provenance for non-code work; a named witness, not an endorsement)
- Core content: the voucher's name + relationship, the specific work witnessed,
  how they saw it (one sentence).
- Metadata: voucher standing, scope (entry or project), date, state
  (requested/confirmed).
- CTAs: Request, Confirm (voucher side), View, Revoke.
- Nested objects: the WORK ENTRY or PROJECT it is attached to.
- Witness vantage: a vouch IS a witness made durable — the human counterpart to
  an agent read. It is the strongest, slowest, most trusted attention event.

**OPPORTUNITY** (downstream; a quiet earned lens — never the pitch)
- Core content: aggregated public Buffalo opportunity (event, grant, program),
  why it matches this record.
- Metadata: source (always public/aggregated, never seeded), deadline,
  lastVerified stamp, match basis.
- CTAs: View, Dismiss, Pursue.
- Nested objects: the PROJECTs/ENTRIES that triggered the match.
- Witness vantage: opportunities are *the world starting to attend you back* —
  which is exactly why they stay downstream and only light once the showcase is
  undeniable (sequencing law).

**ACTOR** (who made the write — human or agent; the witness's twin)
- Core content: display name + kind (you / a connected source / an agent).
- Metadata: identity, the sources it authors through.
- CTAs: none directly — actors are referenced, not managed (except via Sources).
- Witness vantage: ACTOR is the answer to "who is attending" on the *write* side;
  the ATTENTION line is the answer on the *read* side. Same currency.

---

## 2. The top-level structure (one shape, every surface)

There is exactly **one frame** across the whole product, reused at every
permission level. Borrowed from the brief's "reusable composition" (§6): a stable
three-zone frame where only the center swaps.

```
┌──────────────┬───────────────────────────────┬──────────────────┐
│  JUMP RAIL   │        THE STAGE (center)      │  WITNESS RAIL    │
│  (sections,  │   the record / project / entry │  (who's attending│
│  not pages)  │   — edited in place            │   right now +    │
│              │                                 │   provenance)    │
└──────────────┴───────────────────────────────┴──────────────────┘
                          ▲
              the ATTENTION line runs along the
              bottom of the stage as a quiet spine
```

- **JUMP RAIL (left, `<nav>`):** jumps *within* the one record — not
  destinations. Sections: **Work** (projects + the live self-fill log),
  **Sources**, **Vouches**, **Opportunities** (the quiet earned lens, appears
  only when earned). This is the brief's "left rail becomes a jump-rail of
  sections, not destinations."
- **THE STAGE (center, `<main>`):** the record, a project, or an entry — the same
  canonical object, edited in place. Deference lives here: the work carries the
  energy, chrome recedes. This is "the record IS the app."
- **WITNESS RAIL (right, `<aside>`):** the second axis. Who is attending the
  record *right now* and the provenance of what's on the stage. Models Sana AI's
  doc-plus-sources rail (brief §6). On public read it shows the source/vouch
  provenance; on owner tend it also shows live attention ("an agent read your
  record 2m ago", "Dana is viewing"). **Always fact + kind, never a count.**
- **THE ATTENTION LINE (spine):** a single quiet plain-sentence stream along the
  bottom of the stage — every write and every read as one Linear-style activity
  line ("GitHub filled in 3 entries", "You confirmed 'shipped auth'", "An agent
  read your record"). This is the literal Witness Stream made visible. It settles;
  it never auto-scrolls demanding attention; blue flickers once per real event.

The same frame renders at four permission levels — **the only thing that changes
is which affordances and which witnesses are shown**, never the structure:

1. **Public read** (`/b/[handle]`, stranger): stage = read-only record; witness
   rail = provenance + vouches; attention line = the record's public history.
2. **Owner tend** (same URL, owner signed in via OwnerPrivateGate): stage gains
   inline edit; witness rail gains live attention; attention line gains
   `needs your eyes`.
3. **Agent read** (`/b/[handle]/json`, content-negotiated): the *same record*
   serialized; witness/attention become typed fields, not pixels.
4. **Agent write** (MCP/CLI): the same record mutated; every write emits an
   ATTENTION event into the same line a human sees.

---

## 3. Where every surface lives (whole-product map)

### Public landing (`/`)
- **One nameable center: start-a-record.** Headline "What are you building in
  Buffalo?" + paste box → assembles a record → hands draft to `/join`
  (unchanged from `landing_hero_is_record_starter`).
- **The wildcard move on the landing:** below the composer, a *live, anonymized,
  de-vanitized Witness Stream of the ecosystem* — not a feed, not counts. Three
  to five plain sentences, slow: "A builder's record just filled itself from
  GitHub." "An agent read a Buffalo builder's record." This is the *only* place
  a hint of the collective shows pre-undeniable-showcase — and it shows the
  *mechanism* (records fill and get witnessed), not a scoreboard of people. It
  proves the product is alive without lighting an empty room. If it ever reads as
  a vanity feed, it is cut — that is part of the kill signal.
- **Audience doors collapse.** The persona-door nav (`/developers`, `/agents`,
  `/mentors`) is **retired as nav**. There is one product. "Agents read+write
  your record" and "mentors vouch" become *sections of the one explainer*, reached
  by anchor-scroll, not sibling routes. This directly fixes brief defect #3
  (audience-door IA) and #4 (one concept as 2-3 sibling pages).
- Footer carries: the one explainer, `/events` (severed GTM asset, unchanged),
  legal. No persona doors.

### The record (`/b/[handle]`) — the home object, finally with a front door
- This is the **stage** at public-read or owner-tend permission. Same URL for
  both; OwnerPrivateGate layers owner affordances (direct manipulation — no
  `/edit` twin).
- **Front door fix (brief defect #1):** the record gets information scent from
  three places it had none — (a) the landing's live Witness Stream links to real
  public records, (b) the JSON twin is content-negotiated from this same URL so
  agents/AI-search reach it directly, (c) the founder's own record is the seed.
  No builder *directory/index* is built yet — the sequencing law forbids a
  collective surface before the individual showcase is undeniable.
- Sections (the jump rail): Work · Sources · Vouches · Opportunities(earned).
- Opens: projects open **in place** (expand-and-morph, Things/Moonlitt pattern
  from brief §6); entries expand in place; nothing teleports.

### Project pages (`/b/[handle]/[project]` or expand-in-place)
- A project is **not a sibling page you jump to** — it is the stage, zoomed to one
  project, reached by expand-in-place from the record. A deep link
  (`/b/[handle]/[project]`) exists for sharing one project, and it renders the
  *same* stage frame scoped to that project (consistency + continuity: the
  shared-element morph means the project that grew from a card returns to its row).
- Witness rail here shows that project's sources + vouches; attention line shows
  that project's fills.

### Authenticated workspace (`/app`)
- **Challenge-with-extend:** the brief's inside decision says `/app` and
  `/b/[handle]` collapse into one surface. The Witness Stream agrees the *stage*
  is identical — but keeps `/app` as the **owner's entry vantage**, not a second
  product. `/app` redirects to `/b/[handle]` in owner-tend permission with the
  witness rail expanded to "live attention" by default. Practically: signing in
  and going to `/app` lands you on your own record, already in tend mode, with the
  Witness Rail showing who/what has attended since you left. This is the
  *re-grounding* the brief's Return/inbox axis (#9) wanted — **without** an inbox:
  no queue to clear, just your record, alive, showing what filled itself and what
  needs your eyes. Tend and read are one surface; the only delta is default rail
  state.
- `/app/projects/new` (a 307-to-modal today) is retired: new projects are created
  **inline in their final home** on the stage (Linear sub-issue pattern, brief
  §6) — direct manipulation, no redirect.

### Settings (`/settings`)
- **Sources leave Settings** (already decided) — they are a first-class jump-rail
  section. Settings shrinks to genuinely rarely-touched config: account, handle,
  visibility defaults, theme, danger zone, and **Connections** (the MCP key / CLI
  / GitHub OAuth — the *plumbing* of sources, distinct from the Sources section
  which shows the *writes*). Settings is never in the daily loop (gotcha: don't
  nest daily objects under config).

### The agent / MCP surface — the second IA under the same law
- **JSON twin (`/b/[handle]/json`):** the same RECORD, serialized; the one place
  the model is already whole (`record > projects > workEntries`). Witness and
  attention become typed fields (`attention: [{actor, kind, at}]`,
  `provenance: "auto-pulled" | "authored"`). Served under **content negotiation**
  from `/b/[handle]` (JSON-LD Person/CreativeWork, `Accept: text/markdown`) so an
  agent reading the canonical record IS reading the home object — the anti-
  invisibility win (brief §5.5).
- **MCP tools:** re-named and re-grouped so tool names ARE the nav and they share
  ONE vocabulary with the UI and JSON. See §4.
- **CLI:** mirrors the MCP verbs/nouns exactly; `buffalo record` is *retired as a
  throwaway scan* and re-bound to mean the home object (`buffalo record show` /
  `buffalo record open`), matching the UI noun.

---

## 4. The agent surface, re-spined (controlled vocabulary)

The brief's highest-leverage near-term win (§5.2) is de-forking the vocabulary
across UI / JSON / MCP. The Witness Stream forces it, because attention is a
typed event the agent both emits and reads. Grouped by the builder's loop, not by
table. Banned registers (scoring, velocity-counts, resume-reflex) removed.

**Read the record (the home object is finally a named tool):**
- `get_record` — the missing front door. Returns the whole record (the same shape
  as the JSON twin). The home object becomes the first tool an agent reaches.
- `get_project` — one project with its entries, sources, vouches.
- `list_work` — work entries for a record/project (replaces velocity-counting
  `get_velocity`; returns the *entries*, not a number).
- `get_attention` — *new, wildcard-native*: who/what has attended this record
  (typed events: an agent read it, a voucher confirmed, a source filled it).
  Fact + kind, no counts. This is the agent-readable Witness Stream.

**Build the record (writes flow into the same edit-in-place stream a human sees):**
- `add_work_entry` — one verb for "a write landed" (collapses
  `save_`/`log_`/`add_` forks; `milestone` noun retired).
- `update_project` / `add_project`.
- `connect_source` / `preview_source_writes` — the agent mirror of the human
  approve surface (was `buffalo_preview_project_writes`); writes the agent
  proposes that the builder hasn't seen enter `needs your eyes` ON the entry,
  never a separate inbox (brief §5.4).
- `request_vouch`.

**Routing (downstream, de-emphasized, BETA-labeled):**
- `list_opportunities` / `get_match` — the only routing tools, kept quiet; one
  corpus, two tools (collapses the four-tools-three-nouns fracture). No
  `match_targets`/`aim`/`submit_matches` verb-soup.

Retired entirely (reintroduced banned registers): `build_evidence_graph`
(confidence/proofGaps), `get_velocity` (vanity counts), `build_resume_brief` +
`export profile-draft` (resume reflex), `scoreProject` / density score. Stale
`"student"` audience copy stripped from every description.

Result: ~10–12 tools (the optimal band per the cookbook), `verb_noun`
throughout, one verb per operation, and the **same nouns the human reads** —
`record`, `project`, `work entry`, `source`, `vouch`, `opportunity`, `attention`.

---

## 5. Score against the Apple-grade rubric (six principles)

- **Deference (strong).** The stage carries the work; the witness rail and
  attention line are quiet text, not chrome. Blue flickers once per real event,
  then settles. No presence bar charts, no count walls — the de-scoreboarded
  ambient is *more* deferential than the shipped precedents, not less.
- **Clarity (strong).** Every surface has one center: landing = start-a-record;
  record = the work; project = this project; agent = the machine-readable record.
  The second axis (attention) is consistently *the rail*, never the center, so it
  never competes for "what is this surface about." Labels are domain nouns that
  predict contents.
- **Depth (strong).** Projects and entries open in place (expand-and-morph); the
  parent record dims as context, never gets replaced. No modal towers, no
  sibling-page jumps. The four permission levels are *the same surface at depth*,
  not four products.
- **Consistency (strongest — this is the approach's spine).** ONE object model
  and ONE vocabulary across public / auth / agent. `record`/`project`/
  `work entry`/`source`/`vouch`/`opportunity`/`attention` are identical words in
  the UI label, the JSON key, the MCP tool noun, and the CLI command. The
  Witness Stream *cannot work* unless attention is one currency everywhere — so it
  pays down the brief's single largest debt as a precondition.
- **Continuity (strong).** One frame everywhere; only the center swaps. The
  shared-element morph carries a card into a project page and back to its row.
  `/app` and `/b/[handle]` are one surface differing only by default rail state —
  no teleport between "the page I live in" and "the page I send."
- **Direct manipulation (strong).** You edit the real canonical record in place;
  no `/edit` twin that can drift. Agent writes mutate the same object and appear
  in the same attention line, attributed by actor chip + source — the agent is an
  actor on the record, never a parallel dashboard.

**Restraint check:** few primitives (one frame, three zones, one activity line),
accent rationed to real live/active/done/focus + the single per-event attention
flicker, zero decorative material on content.

---

## 6. What this approach claims that no other can

A record that is **demonstrably attended** — the work is not just shown, it is
*being seen, and the product shows you that, calmly, as fact not as a number.*
Object-first IA can show the work. Time-first IA can show how it changed. Only an
attention-spined IA can make the mission's soul (**being SEEN**) the literal
structure of the product — and do it without a single follower, like, or view
count, because the witnesses are *typed actors* (an agent, a voucher, a source),
not an anonymous crowd. That is the agent-era capability cashed out as identity:
your record is alive because real actors attend it, and you can feel that the
moment you open it.

---

## 7. The kill signal (how we'd know this is wrong)

**If the ATTENTION axis reads as either (a) a vanity feed or (b) ambient noise
nobody looks at, the wildcard is dead.** Concretely: if, on a real builder's
record with real sources connected, the witness rail and attention line either
tempt us toward counts/ranks (sliding back into the scoreboard the mission bans)
OR sit ignored while the builder only ever looks at the center stage — then
"attention as the spine" was a designer's idea, not a builder's need, and the
product should fall back to the plain **Object-first** axis (#1), keeping
attention demoted to a quiet provenance line under each entry (where the brief
already had it) rather than as a co-equal organizing axis. The Arc "Novelty Tax"
warning applies directly: if the Witness Stream is a saxophone nobody asked to
learn, cut it to a piano.

A cheaper early tell: build the founder's own record with GitHub + CLI connected,
open it cold after a week away, and ask one honest question — *did seeing what
filled itself and who attended it make the record feel alive, or did I scroll
straight past the rails to the work?* If the rails are dead weight at n=1, they
will be dead weight at n=100.

---

## 8. This-week cut (the one surface to rebuild first to test it)

**Rebuild `/b/[handle]` in owner-tend permission as the three-zone stage with the
Witness Rail + Attention Line live — on the founder's real record.** This is the
single surface where all four claims collide: it is the home object (front-door
fix), it is the collapsed tend/read surface (record-is-the-app), it carries the
new attention axis (the wildcard), and it is what gets sent (the showcase that
must be undeniable first). If the founder opens his own attended record and it
feels alive without feeling like a scoreboard, the principle earns the rest of the
product. If it doesn't, we learned it cheaply on one page. Pair it with `get_record`
+ `get_attention` on the JSON twin so the same surface proves itself to an agent
in the same week.
