# UXandIA.md — the standard every surface is held to

> Canonical bar for the surface-by-surface redesign (`TASK.md` is the walk-list;
> this is the standard it walks *to*). Committed 2026-06-15 after the founder's
> diagnosis: the product was a competent **log** — it works, it shows projects /
> state / sources, and it means nothing. *Competent is the enemy of beautiful.*
> The moat is craft (`MISSION.md`). So a surface is not "done" when it functions —
> it is done when it is **beautiful enough to come back to**.
>
> Relationship to the other docs: `DESIGN.md` owns visual rules + tokens,
> `PRIMITIVES.md` owns the component contract — both are **inputs**. This file
> owns the **bar**. Where `DESIGN.md`'s older "flat / calm telemetry" POV fights
> the craft soul below, **this wins for the felt layer** (that POV is under
> revision); the token, a11y, and anti-slop floors in `DESIGN.md` still bind.

---

## Part 1 — The IA floor (structure; every surface, non-negotiable)

From the whole-product IA research (`docs/design/whole-product-ia-2026-options.md`)
and the committed inside-IA call (`docs/design/inside-ia-record-is-the-app.md`):

1. **One object.** `record › project › work-entry` (each entry carries an
   *actor* + a *source*), plus *source*, *vouch*, *opportunity*. Every surface is
   a lens on that one object.
2. **One vocabulary, humans and agents.** The JSON twin (`/b/[handle]/json`), the
   MCP tools, and the UI say the *same* thing in the *same* words. The machine
   front door is co-equal, never a second product.
3. **Edit in place; tend = preview.** The surface you tend is the page you send,
   flipped by a mode, not a separate address and not a separate edit route.
4. **Depth opens in place.** A project / entry opens as a panel or expansion —
   never a teleport to a sibling page.
5. **Projects + the state of where the work is at** is the spine of the inside.
   Not a profile, not a past-tense activity log.
6. **Opportunity is an earned lens, never a top-level door. Sources are
   first-class** (self-filling is the promise; don't bury it in settings).
7. **Apple-grade coherence:** deference (work over chrome) · clarity (one
   nameable center) · depth (in place) · consistency (one model everywhere) ·
   continuity (surfaces morph, never hard-cut) · direct manipulation.

---

## Part 2 — The craft soul (the felt bar: "beautiful enough to come back to")

The references that define the bar are real and shipped — **none of them is a
grid of equal cards** (see Part 6). Every surface must do these, or it fails:

- **One monumental focal — not a grid of equals.** Each surface has ONE thing at
  scale that the eye hits and the chest reacts to. A flat grid of same-weight
  cards is the *banned default* — it is the look of "logging that means nothing."
- **Editorial typographic conviction.** Type is the hero: oversized, confident,
  a *statement*, not a data label. Hierarchy from size/weight/space before color.
- **Alive & atmospheric.** Depth, light, a sense of place. Real activity creates
  the motion/light (TheField, agent presence) — never faked. Flat is failure.
  Motion **settles, never loops**; every motion has a reduced-motion path.
- **The builder's real work made to feel monumental and theirs.** Pride on open.
  The honest version of Spotify-Wrapped energy — *celebratory about real shipped
  work*, never vanity (no follower/like/streak-for-its-own-sake mechanics; every
  signal traces to a real artifact).
- **Restraint everywhere else.** The focal earns its scale *because* the rest is
  quiet. Negative space is structure. Buffalo blue stays rationed (live / active
  / done / focus) — it is the one accent, often the one light source.

---

## Part 3 — The bar (the gate every surface must pass)

A surface is **done** only when both answers are yes, judged on the **rendered
surface by the founder's eye** — never by lint, typecheck, or a checklist:

1. **Floor —** is the object model coherent, edit-in-place, one vocabulary?
2. **Soul —** would a builder come back to this *for the feeling*, and be proud
   to send/show it? **Undeniable** = a stranger can't dismiss it and the owner
   can't wait to share it.

Sequence (from `MISSION.md`): nail the **individual** showcase first; the
collective "what Buffalo is building" view lights up only once the number of real
builders isn't embarrassing.

---

## Part 4 — Anti-patterns (any hit = not done)

- A **flat grid of equal cards** — the competent-log look; the thing we are
  leaving. (This is what every prior `/app` render failed on.)
- A **competent dashboard** with no focal, no atmosphere, no statement.
- **Counts as the headline** / data without meaning; vanity or engagement metrics.
- **Generic-dark-AI hero:** glow, gradient orbs, hero + input + three cards.
- **Placeholder polish:** shadows/blur/bevels that don't improve comprehension.
- **Hardcoded color**, un-rationed blue, mono used as page personality.

---

## Part 5 — Per-surface: the ONE thing each must make monumental

The single focal/feeling each surface owns (the rest stays quiet beneath it):

| Surface | The one monumental thing / the feeling |
| --- | --- |
| `/` Landing | What you could become — a record made aspirational at a glance. |
| `/join` (the wow) | The **synthesis reveal** — scattered work becomes a coherent identity, live. The single most important moment in the product. |
| `/b/[handle]` (the record you send) | The builder's strongest work, monumental — a stranger believes "this person ships" in 3 seconds. |
| `/b/[handle]/[project]` | The project's state + arc as a story you can inspect. |
| `/app` (the inside) | **Your current work, looming** — "where your work is at," alive. You open to your studio, not a task list. |
| `/app/[projectId]` | The one project at full depth — its state, its beats, what's next. |
| Sources (in `/app`) | The record visibly **filling itself** — proof it's alive. |
| `/app/opportunities` | One real, earned match made to feel like a door — never a list at zero. |
| `/agents` · `/developers` | The machine reading your record, made legible and confident — the agent-readable record as a strength, shown not told. |
| JSON twin · MCP · CLI | The same record, same words, for a non-human reader — coherence is the craft here (tool names are the IA). |
| `/app/settings` · auth · legal | Restraint anchors — calm, clear, fast; they don't compete, but they're never sloppy. |

---

## Part 6 — Reference board (the beauty anchors, captured 2026-06-15)

The bar, by example (Mobbin) — monumental, editorial, alive, celebratory:

- [Not Boring Timer — a giant, lit "57"](https://mobbin.com/screens/8e428615-a7e4-4d3f-a151-e60692e4230d) — one element, monumental, tactile light.
- [Hyundai Card — architectural "15"](https://mobbin.com/screens/c7dad235-9b80-4a24-a66a-4f8c56c743e2) — a single number as composition.
- [pliability — editorial statement type](https://mobbin.com/screens/f7f0ec2e-89bf-4361-a9f3-ee19a8cd43bc) — conviction, two-tone emphasis, black canvas.
- [Spotify Wrapped — your year, monumental + shareable](https://mobbin.com/screens/3b6df3e3-a7f7-4a23-b89f-b9eb7f8716c0) — real activity made proud.
- [Gentler Streak — activity recap](https://mobbin.com/screens/dac0bbfa-bb1c-46d7-b7dc-99566f474c5c) — your effort made celebratory, honestly.
- [Tolan — a living, atmospheric place](https://mobbin.com/screens/cf127573-a166-4993-b8c4-9dc2491ddc91) — depth, light, something alive that's yours.

The anti-reference: any flat workspace home that is a grid of equal cards
(Jira/Asana "your work"). Functional, forgettable — what we are leaving.

---

## Part 7 — How to use this with TASK.md

`TASK.md` §4 lists **every** surface as a walk-list. Each surface is "done" only
against this file's bar (Part 3). The previous "to the register" checks mark a
*lower* bar (structure/light-dark) — they do **not** mean a surface clears the
craft soul. Re-judge every surface against Part 2/3 on its craft pass.
