# Landing — component-register elevation (2026-06-15)

Arc: **Elevation** (a finished, seen-once surface pushed past the bar).
Surface: the public landing composer
(`app/(public)/_components/LandingComposer.tsx`). Follows the prior
elevation pass [`landing-recognition-elevation.md`], which made the
composer a *witness* at the interaction level but left its **static first
frame** generic (its own honest-gap #1).

## The correction that set the frame

First attempt produced layout/placement directions (Buffalo backdrop,
hero swap, where-the-composer-sits). Founder rejected: *"none of these is
about elevating the components."* For this founder, "elevate this surface"
means push the **component register**, not rearrange the page — the arc's
own rule, *"the boldest elevation is a better primitive, not a surface
hack."* (Logged to memory `feedback_evolve_design_system_not_relayout`.)

The diagnosis that followed: the composer is a half-elevated shell full of
flat Tailwind-default controls. The container took the radius + a soft
drop-shadow last pass but **never the `inset top highlight`** that makes
`BentoTile` catch light on dark — and its inner controls (source chips,
the send button, the suggestion pills, the caught row) didn't move at all.
The most important control on the surface — the **send, the heartbeat of
the witness interaction** — was the most generic.

## The ceiling (measured against, researched live via Mobbin)

The undeniable-still pattern: every landing that beats the AI-composer
crowd puts something *real* in the first frame, and renders its controls
as crafted objects, not swatches.

- Peerspace — https://mobbin.com/screens/8517162a-b4e6-41cc-91ff-84d96a9e49cb
  — proves a composer can sit on a real ground as a crafted control.
- GitHub profile — https://mobbin.com/screens/bb2aa69c-ca89-41d4-93f4-3363a498139d
  — the record-as-object ceiling; the still is alive because it shows real
  shipped work as tiles, not an input box.
- Spotify "Here, there, everywhere" — https://mobbin.com/screens/cb0118f5-6b6a-483c-ae12-273d454b86ea
  — real place + real counts as a typographic system.
- Replit / Bolt / Base44 (the trap) —
  https://mobbin.com/screens/ff7983ee-3be4-4a62-81a2-c00d1cbce28e ,
  https://mobbin.com/screens/922109de-3924-43b7-822a-a14a8511f650
  — the empty-composer-over-a-void our still was indistinguishable from.

Internal ceiling = our own `BentoTile` (`ui-next/Bento.tsx`): "tiles are
OBJECTS, not telemetry cards"; depth from inset-top-highlight + layered
shadow (Linear/Sentry technique); the bold inverted tile as signature.
The elevation brings the composer's controls *up to our own primitive*.

## The moves (chosen — founder picked all four)

1. **Material depth (object register).** The container adopts the
   `BentoTile panel` shadow stack — the inset top highlight it was missing,
   over a deep layered base; focus rises it into the `raised` register. The
   action row gains a **recessed foot** (hairline lip + inset top shadow) so
   controls rest on a deck instead of floating on the text plane.
2. **The catch button (signature control).** New `CatchButton` primitive:
   a circular control milled from the same material (inset highlight + base
   shadow), depresses on press, and on each real commit morphs the glyph
   **arrow → check** and blooms **one blue ring (`#4C86F4`) that confirms
   then settles** — never a loop. Disabled is an honest mute.
3. **Caught row → record tile.** The caught-project row takes the `panel`
   material and a **crafted source-mark chip** (rounded-xl, inset highlight)
   in place of a bare icon — the same object vocabulary the published record
   tile uses, so what you catch visibly *is* what you'll publish.
4. **State choreography (motion).** Delivered minimally inline here (catch
   morph + ring, press depress, hover lift). The **full** spring choreography
   across every control is deferred to a dedicated `design-motion-principles`
   pass (the arc forbids chaining arc → specialist in one run).

## Anti-gilding decisions

- **Subtraction, not addition, on the suggestion pills:** quieted from
  bordered chips to ghost hints. Louder here would make them peers of the
  composer; the gate says let the composer be the one primary.
- **No fabricated provenance on the caught tile.** A "github · just now"
  meta line was pitched and cut — it's fake-specific data (DESIGN.md tell)
  until the real parse happens on `/join`. Object-ness comes from the mark
  chip + depth, not invented strings. (Honors the no-filler rule.)
- Each move survives subtraction: strip the inset highlight → back to the
  flat-on-dark shell; strip the catch morph → the heartbeat control is mute
  again. Belief test: the register shift says "the craft is real" — the
  mission's moat made tactile — not just "it looks nicer."

## What changed in code

`LandingComposer.tsx` only:
- Container shadow → `panel`/`raised` register (inset top highlight added).
- New `CatchButton` (framer-motion glyph morph + one-shot blue ring,
  reduced-motion-safe), driven by a `catchKey` commit counter; replaces the
  stock `Button size="icon"` send.
- Action row → recessed foot.
- Caught `CatchItem` row → `panel` material + source-mark chip.
- Suggestion pills → quieted ghost hints.

No new shared primitive extracted yet — `CatchButton` is local to the
composer. If the catch control proves out, promote it into `ui-next` and
log to TASK.md §3 (it would also serve `/join`).

## Verified

Typecheck + lint on the changed file. Rendered at desktop dark via
chrome-devtools: [to confirm — see session]. **Not yet checked:** light
theme (the inset highlight reads softer on light — by design the layered
shadow carries it there), mobile width, the full motion pass (Bet 4).

## Proof of life

Same as the prior pass — an anonymous visitor pastes work, *feels the
catch land*, and completes the morph into `/join`. The added signal here:
the still itself should read as crafted (not a generic composer) in a
cold screenshot — the test is whether the first frame survives the
de-logo glance.
