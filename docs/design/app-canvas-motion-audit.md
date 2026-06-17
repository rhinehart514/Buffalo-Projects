# /app — motion + interaction audit, and the canvas language

> `/design-motion-principles` Audit, 2026-06-16, branch feat/launch-craft-recordcard.
> Weighting: Emil primary (the anti-slop fix is subtraction — "should this animate
> at all?"), Jakub secondary (the alive, production feel), Jhey selective (the
> canvas — "what could this become", TheField as a living surface). Anti-sycophantic:
> findings below are what's TRUE, not what flatters.

## Verdict: the motion engine is sound — the slop is structural

The founder reads `/app` as "AI slop / a forced tech layout shoved into sections."
The audit's honest finding: **that feeling is the LAYOUT, not the motion.**

- **`animations.ts` is authored, not slop.** A real "Settle" vocabulary: five
  intent tokens (`enter/exit/move/settle/emphasize`) + four gestures
  (CATCH/CONTINUITY/REVEAL/PRESENCE). No pulse, no bounce (one quarantined
  `emphasize` spring for true success only), no loop, every token has a
  reduced-motion path. This clears the anti-slop gate. **Keep it.**
- **Application is restrained.** The only live motions on `/app` are the
  tend↔preview *morph* (`AnimatePresence`, one object turning around — a real
  state change, correct) and `presenceFlash` (one honest blue settle on a REAL
  agent write — correct). No stagger-spam, no hover-scale-on-everything, no
  blur-everywhere. The `workspaceStagger`/`staggerItemInView` variants EXIST and
  are a latent slop risk if applied per-section, but the home isn't abusing them.

**So the real defect is structural.** Counted: every band is a bordered box
(`rounded-card` + `border-border` + `<section>`) — HomeScreen, AnticipatoryHorizon,
RecordSources, WorkspaceProjects all render boxes, stacked vertically. A page that
is *a list of bordered cards* reads as Jira/Asana no matter how good the easing is.
That is the "forced into a section / tech dashboard" the founder named. **Motion
can't fix a boxed layout — only removing the boxes can.**

## The few real motion-application notes (minor)

1. **Latent uniformity risk** — `staggerItemInView` (`y:16` fade-up) + `workspaceStagger`
   are the classic "uniform fade-up on every element" slop IF wired across sections.
   Rule for the rebuild: motion marks a REAL event (work landing = CATCH; a write =
   PRESENCE); it never announces a section mounting. Static content (headline, body)
   appears instantly (Emil: motion-on-mount-for-static-content is a tell).
2. **`enter` token ships `blur(8px)`** — fine on ONE focal; becomes "blur-everywhere"
   if applied to every block. Reserve blur for the single focal arrival.
3. **The field is treated as a backdrop BEHIND boxes** — it sits behind the header
   div only, then boxes stack on an opaque page. That wastes the one thing the
   founder loves. (See the canvas language below — the field should be the surface
   content lives IN, not a strip behind a card.)

## The canvas interaction language (how a personal, full-bleed workspace moves)

The reframe: `/app` is **one living space the builder inhabits**, not a stack of
animated cards. Motion serves *inhabitation + real work landing*, nothing else.

- **The field IS the canvas (Jhey).** Full-bleed `TheField` is the surface; content
  floats in it with generous negative space. Intensity tracks real cadence; it's
  the room reacting to how much you're shipping — the personal, alive part. Not a
  backdrop behind boxes — the boxes go away.
- **Content settles INTO the space, never fades-up-in-a-box (Emil + the Settle lang).**
  The focal arrives once via `settle` (decelerate to rest, small travel, the single
  blur-in allowed). Supporting content is simply *present* — instant, recessed by
  opacity/scale/space, not bordered. Hierarchy from light + scale + air, not from
  card chrome.
- **Real work lands with weight (CATCH/PRESENCE).** A new entry CATCHes into the
  record and settles; the field answers with one blue PRESENCE flash. This is the
  ONLY celebratory motion, tied to real state. Already built — lean on it harder
  now that the boxes are gone and it has room to read.
- **The record turns around in place (CONTINUITY).** Tend↔preview stays the
  one-object morph (keep). Tend edits happen where you are — direct manipulation,
  no teleport. A project opens in place (expand), morphing via the view-transition
  name, never a hard cut.
- **Stillness is the default.** Most of the time nothing moves. The canvas is calm;
  motion is the exception that means "something real happened." (Emil's golden rule:
  the best animation goes unnoticed.)

## What this implies for the rebuild (new components, full-bleed)

The fix is **layout-led, not motion-led** — so this audit hands the structural
rebuild to `design-layout-principles` (full-bleed composition, depth from light not
borders), carrying the motion language above. Concretely:

1. **Delete the bordered-section stack.** No `rounded-card`/`<section>` wrapper per
   band. Content floats in the field, grouped by space + type, full-bleed to the
   viewport (kill the `max-w-[1000px]` boxed column where it forces a card feel).
2. **New focal component** — the current work *lit in the field*, not a RecordCard
   sitting in a Bento box. The RecordCard/Bento atoms are slop-suspect HERE because
   they impose the box; a canvas focal is a different object (the work, big, in the
   light, minimal chrome).
3. **Sources / horizon / projects** become *quiet regions of the canvas* (a line of
   sources, a soft forward list), not three bordered cards. Less chrome, more air.
4. **Keep:** the Settle engine, the four gestures, TheField, tend/preview morph,
   the track-personalization (operator vs coder) from this session.

> The motion didn't fail. The container did. Rebuild the container as a canvas;
> the motion that's already authored will finally have room to feel like a place.
