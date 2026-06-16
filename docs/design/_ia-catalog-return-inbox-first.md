# Whole-Product IA — Return / Inbox-First

Approach catalog entry. Organizing axis #9 (Return/inbox) from the research
brief, designed as a complete whole-product information architecture and scored
against the Apple-grade coherence rubric. Design proposal only — no code.

Relation to the "record IS the app" decision (2026-06-15): **EXTENDS.** It keeps
the one-object, edit-in-place inside intact and adds the missing thing that
decision never specified — *what you see the instant you return.* The inbox is
not a second surface; it is the record's own recent-activity stream promoted to
the front door, and every item in it opens the real object in place on the
record.

---

## 0. The one-line idea

**Home is "what your record did while you were away."** A single calm return
stream of real changes to your record — a source filled an entry, a named person
read your work, a vouch landed, an opportunity matched — and every item in it is
a door back into the live record where you edit the real thing in place.

The enemy is invisibility. The inbox is the daily proof that your work is being
seen: the literal answer to "did anyone notice?" rendered as the home screen.

---

## 1. Object model (unchanged — this is the binding constraint)

The axis does **not** re-model anything. Same nouns, same hierarchy, one
vocabulary across human page · JSON twin · MCP · CLI:

`RECORD` (person, home object) **>** `PROJECT` (unit of meaning) **>**
`WORK ENTRY` (atomic; carries `ACTOR` + `SOURCE`). Plus `SOURCE` (provenance,
the self-fill mechanism), `VOUCH` (named witness), `OPPORTUNITY` (downstream
lens), `ACTOR` (who wrote an entry — you, an agent, a source).

The one object the inbox-first axis makes legible that nothing else does: the
**RETURN ITEM** is *not* a new object. It is a rendered view of a real change to
an existing object. There is no "notification" entity in the model — every line
in the stream is "this object changed, here's the actor, here's the source."
That is the discipline that keeps the inbox from becoming an engagement feed.

### What a RETURN ITEM can be (closed set — each maps to a real object change)

| Return item | Underlying change | Opens (in place) |
| --- | --- | --- |
| A source filled an entry | `WORK ENTRY` created by a non-human `ACTOR` | the entry, in the project's work log |
| Needs your eyes | `WORK ENTRY` proposed by an agent, unreviewed | the entry, with keep/edit affordance |
| Someone read your work | a named/anonymous `ACTOR` viewed the record | the viewer line; the read project |
| A vouch landed | `VOUCH` received | the vouch, on its entry/project |
| An opportunity matched | `OPPORTUNITY` matched the record (downstream, earned) | the quiet opportunity lens |

No counts-for-their-own-sake, no streaks, no "you're trending." Each item is a
fact about the record with an actor and a time. That is the whole vocabulary.

---

## 2. Top-level structure (the actual nav)

### 2.1 Authenticated inside — three planes, one object

The inside has exactly **one persistent surface: your record.** The inbox-first
move adds a single home-state of that surface and keeps the jump-rail from the
"record IS the app" decision.

```
┌─ Return rail (left) ──────┬─ The record (center spine) ──────────────────┐
│  ▸ Return         ● 3     │  [ Tend | Preview ]  toggle (the only mode    │
│    ─────────────          │   switch in the whole inside)                 │
│  Jump to a section:       │                                              │
│    Identity               │  When you land: RETURN VIEW                  │
│    Projects               │    the stream of what changed, newest first  │
│    Work                   │    each row opens the real object in place   │
│    Sources                │                                              │
│    Vouches                │  When you jump or open an item: that         │
│    ◦ Opportunities (earned)│   section/object, edited in place           │
│  ─────────────            │                                              │
│  Share                    │                                              │
│  Account ▸                │                                              │
└───────────────────────────┴──────────────────────────────────────────────┘
```

- **Return** is the home state and the first rail item. It is the only thing
  that is "new" relative to the record-IS-the-app decision. It carries a small
  blue dot only when there is genuinely something unseen (a real write or read
  since last visit) — never a vanity count badge that grows for engagement.
- **The rail below Return is the jump-rail of record sections** (Identity ·
  Projects · Work · Sources · Vouches), exactly as decided. These are not
  destinations; they scroll/expand the one record surface.
- **Opportunities** sits last, dimmed, and appears as a lens only when earned —
  mission-correct (downstream, never the pitch).
- **Share** and **Account** are utilities, not record sections.

The home (`/app`) renders the Return view of the record. Jumping to a section or
opening a return item keeps you on the same surface — the record dims the rest
and brings the chosen object forward. There is no second page to "manage" the
record; tend ⇄ Preview is the only mode switch.

### 2.2 Public / stranger-facing — the record is the front door

The public side inverts the current audience-door nav. There are no persona
doors. There is the record, and the two ways in:

| Route | Center (one nameable thing) | Notes |
| --- | --- | --- |
| `/` (landing) | **Start your record** — paste-first composer | The composer is the door; it assembles a record draft and hands to `/join`. No "For builders / developers / agents" split. |
| `/join` | **Your record, forming** — anonymous extraction + keep-gate | Same object as `/app`, pre-account. |
| `/b/[handle]` | **The record** (read-mode of the one object) | The page you send. Owner sees the same surface in Tend mode via OwnerPrivateGate; strangers see Preview-equivalent. |
| `/b/[handle]/[projectId]` | **This project** | Deep link into a project *section* of the record; opens in place when you're already on the record, full-page when arrived cold. Same object either way. |
| `/b/[handle]/json` | **The machine-readable record** | The JSON twin — same object, non-human reader. |

What used to be separate top-level browse destinations are demoted to where they
belong:
- The machine-readable record is **not** a `/agents` + `/developers` pair. It is
  one explainer reached *from the record* ("read this as JSON / connect an
  agent"), because the agent surface is a rendering of the record, not a sibling
  product.
- Opportunity routing (`/targets`, `/events`) is **not** a public browse
  destination. It is the downstream lens inside an authenticated record, and a
  single public explainer at most. The severed `(gtm)` group's browse-corpus
  framing is dropped — it encoded the positioning the mission rejected.

### 2.3 Agent surface — the inbox has a twin

The return stream is itself agent-readable, because an actor reading your record
is exactly the kind of "what changed" event an agent should be able to surface.
The agent surface stays a thin rendering of the same record under one vocabulary
(detailed in §6). The key inbox-first addition on the agent side: a
`list_record_activity` tool — the machine reading of "what changed on this
record," same closed set of return-item types, same nouns.

### 2.4 Settings — shrunk to what it actually is

Settings is **account / privacy / danger only**. Sources moved out to a
first-class record section (they are the self-fill mechanism, not config).
Nothing a builder touches daily lives under Settings.

```
Account
  Identity & handle        (jump to the Identity section of the record instead — link, not a fork)
  Privacy & visibility     (who can see the record; per-project visibility lives on the project)
  Connected agents & keys  (MCP key, CLI token — the credential, not the source list)
  Danger zone              (delete record, export)
```

---

## 3. Where every core object lives and how it opens

| Object | Lives | Opens by | Edit affordance |
| --- | --- | --- | --- |
| **RECORD** | the one inside surface (`/app`) and its read-mode (`/b/[handle]`) | landing on `/app` (Return view) or the sent link | Tend mode, edit in place; Preview toggles to stranger view |
| **PROJECT** | a *section* of the record | jump-rail "Projects", a return item, or `/b/[handle]/[projectId]` deep link | expand-in-place; parent record dims but stays present (Things/Linear pattern); inline title/summary edit |
| **WORK ENTRY** | the Work section + within each project's log | the "Work" jump, a project, or a "source filled an entry" return item | inline edit; agent-proposed entries carry a "needs your eyes" state on the entry itself |
| **SOURCE** | first-class "Sources" record section ("what's feeding this") | the "Sources" jump, or a return item attributing a fill | connect/disconnect in place; each shows what it has written |
| **VOUCH** | "Vouches" section, and attached to the entry/project it witnesses | the "Vouches" jump, a return item, or from the entry it's on | request-a-vouch in place; the act of vouching lives at `/vouch/[token]` and reads back onto the record |
| **OPPORTUNITY** | quiet "Opportunities" lens, earned/downstream | appears in the rail only when earned; a return item when one matches | view/dismiss; never a browse destination |
| **ACTOR** | an attribution chip on every work entry and read | inline on the entry/return item (avatar + name + relative time) | not editable — it is provenance |

**Direct-manipulation guarantee:** every one of these is the real canonical
object. There is no `/edit` twin address. Preview is a read-state of the same
object, not a separate page that can drift. Opening a project from a return item
lands you on the identical project object you'd reach from the jump-rail or the
public deep link — one object, five renderings (card · stream row · in-place
panel · public page · JSON), never re-modeled.

---

## 4. The return stream in detail (the part that's new)

### What it is

A reverse-chronological list of real changes to your record since you last
looked, grouped lightly by day. Each row is: **object · what changed · actor ·
when**, in a plain sentence — "Calendar added a work entry to *Lakeview Sensor*
· 2h ago", "Pablo Barrera (employer) read your work · today", "Maria vouched for
*civic-data-portal* · yesterday". Linear's activity-stream register: actor
avatar, relative time, no badges, no scores.

### What it is NOT

- Not a notifications inbox you clear to zero (no unread-count anxiety; the blue
  dot is presence, not a debt).
- Not a feed of other people's activity (no following, no crowd — the soul is
  *your* record being seen, not a social timeline).
- Not metrics (no charts, no "views up 30%", no streaks — banned register).

### Empty state (the important one — "early = chapter one")

A brand-new record's Return view is **not** empty filler. It is one calm next
action toward being seen: "Nothing's come back yet. Your record is ready to
send." with the Share action inline, and below it a quiet "connect a source so
it keeps filling itself." This is the send-loop pull, owner-facing, on-doctrine
(the no-filler rule governs *public* surfaces; an owner surface may show one
clear next step). It does positioning work at zero state instead of looking
broken — the exact fix for "designed for steady-state, breaks at early-state."

### Maturity reveal (progressive disclosure tied to the record filling)

- **Chapter one** (record just made): Return = the send prompt + "connect a
  source."
- **Filling** (sources writing, first reads): Return = the activity stream of
  fills + reads.
- **Earned** (enough record + activity): the Opportunities lens lights in the
  rail and matches begin appearing as return items.

Structure reveals as the record earns it — never the full mature IA rendered to
a one-project builder.

---

## 5. Continuity map (how surfaces morph, never hard-cut)

- **Landing composer → `/join` → `/app`**: the paste assembles a record draft;
  the draft *is* the record that the account keeps; the kept record *is* what
  `/app` opens to. One object growing across three URLs, shared-element morph
  the whole way.
- **Return item → the object it names**: the row expands in place into the
  entry/project/vouch; the stream dims behind as context, restorable by collapse
  (Things card→fullscreen, parent dimmed-but-present, returns to its row).
- **Tend ⇄ Preview**: one toggle on the one surface; `VT_RECORD` morph already
  wired between `/app` and `/b/[handle]`, so it is a state flip, not a
  navigation.
- **`/b/[handle]` ⇄ `/b/[handle]/json`**: same record, content-negotiated;
  ideally the same canonical URL serving HTML or JSON by `Accept` header, so the
  human page and the agent twin are provably one object, not two documents.
- **Public project deep link ⇄ in-place project**: arriving cold at
  `/b/[handle]/[projectId]` renders the project full-page; arriving from within
  the record expands it in place — same object, the frame differs by entry
  point, never the content.

Back button follows path history (Prater's rule), so a return item → project →
back lands on the Return view, not a static hierarchy root.

---

## 6. Agent surface under the same law

Tool names ARE the nav; schemas ARE the structure; one vocabulary shared with
the human page and JSON keys. Group by the builder's loop, de-emphasize routing.
The inbox-first axis adds the activity-read tool and otherwise enforces the
de-fork the brief flagged.

**Build the record (write):**
- `add_project` — create a project on the record. (was `buffalo_add_projects` /
  `draft_project` — collapse to one create verb + the domain noun)
- `update_project` — edit a project's core content.
- `save_work_entry` — append a work entry to a project, with actor + source.
  (de-forks `save_work` / `log_milestone` / `add` — "milestone" retired; the
  noun is the same WORK ENTRY the UI and JSON use)
- `add_source` — connect a source that fills the record itself.
- `preview_record_writes` — show what an agent is about to write *before* it
  lands, so the human can keep/edit (mirror of the in-record "needs your eyes"
  state).

**Read the record:**
- `get_record` — **the home object as a named tool** (the brief's #1 missing
  thing). Returns the same shape as `/b/[handle]/json`: `record > projects >
  workLog`, with sources and vouches. This is the parity anchor.
- `get_project` — one project.
- `list_work_entries` — work entries for a project or the whole record.
- `list_record_activity` — **the inbox's agent twin**: "what changed on this
  record" (fills, reads, vouches), same closed return-item set, newest first.
  This is the inbox-first axis expressed in the tool layer.
- `request_vouch` — ask a named witness to vouch (the act stays human at
  `/vouch/[token]`; this initiates it).

**Routing (downstream — kept few and de-emphasized):**
- `list_opportunities` — matched opportunities for the record.
- `get_match` — why a given opportunity matched (provenance, not a score).

**Retired / banned in tool form** (they reintroduce killed registers): velocity
counts, evidence-graph confidence/proofGaps, resume-brief, density score. The
record carries the facts; the model reads them — it does not get handed a score
to repeat.

Every tool description passes the predict test and uses the one domain noun.
`get_record` is the door the whole agent IA was missing — with it, the agent's
mental model of the object space starts where the human's does: the record.

---

## 7. Apple-grade coherence — scored

- **Deference — strong.** Every return item is the builder's own work/reads
  carrying the energy; chrome is a thin stream and a jump-rail. Blue appears only
  on a real write or unseen read, then settles. No decorative material on
  content. The inbox shows *facts about your work*, never a dashboard of meters.
- **Clarity — strong.** Each surface has one nameable center: landing =
  start-a-record; Return = what changed; record = the work; project = this
  project; agent = the machine-readable record. "Return," "Projects," "Work,"
  "Sources," "Vouches" all pass the predict test. No coined jargon
  stranger-facing ("work-velocity record" stays internal).
- **Depth — strong.** Return items and projects open *in place*; the record dims
  as context rather than being replaced; no tower of modals, no hard cut to a
  sibling route. The only mode flip is Tend ⇄ Preview on the one surface.
- **Consistency — strong.** One object model and one vocabulary across public
  page, authenticated inside, JSON twin, and MCP. The return stream introduces
  *no new object* — it renders existing changes. `get_record` and
  `list_record_activity` make the agent layer speak the same nouns as the UI.
- **Continuity — strong.** Composer → join → app → sent link → return → object
  is one continuous morph chain with a restorable back path; HTML ⇄ JSON is the
  same content-negotiated object. Nothing teleports.
- **Direct manipulation — strong.** You edit the real canonical record in place;
  Preview is a read-state, not a drift-prone view-twin; agent writes land on the
  same timeline as human edits, attributed by an actor chip, gated by a "needs
  your eyes" state — the agent is a contributor to the record, never a parallel
  surface.

**Restraint:** few primitives (stream row · jump-rail · in-place panel · the one
record surface), blue rationed to live/unseen/done/focus, no decorative
gradient/glass on content.

---

## 8. The risk this axis must survive (kill signal)

An inbox-first home is the closest of all the axes to the **banned engagement
register**. If the return stream ever starts rewarding *opening the app* instead
of *shipping work* — unread badges that grow, a streak, a "people are looking"
nudge that fires on no real event — it has become the thing the mission forbids
(belonging earned by engagement, not by shipped work).

The discipline that prevents this is structural, not cosmetic: **there is no
RETURN-ITEM object.** Every row must resolve to a real change in an existing
object (a write, a read, a vouch, a match). If a row can exist without a
corresponding object change, the axis has failed and should be cut back to the
"record IS the app" baseline with the return stream demoted to a band on the
record (the `primary-flow-send-return.md` "Who read your work" hub band — which
is exactly this axis at minimum viable scope).

**The one observation that proves this wrong:** if, with real builders, the
return stream is opened far more often than the record is *edited or sent* — i.e.
people come to watch the inbox, not to tend and ship — then inbox-first has
inverted the soul (seen-through-shipping became watch-for-dopamine), and the
record-IS-the-app baseline without a promoted inbox is the correct home.

---

## 9. This-week cut (smallest honest test)

Rebuild **the `/app` home as the Return view** first. The backend already exists
(`primary-flow-send-return.md`: view events with named viewers, vouches fetched,
`notifications` collection written but unsubscribed). The test is whether
promoting "what changed / who read your work" from a band to the home state —
with every row opening the real object in place on the record — makes the return
feel like coming back to a living record rather than checking a dashboard. If it
does, extend the stream to source-fills and the `list_record_activity` agent
twin. If it reads as a feed people watch instead of a record people tend, fall
back to the band.
