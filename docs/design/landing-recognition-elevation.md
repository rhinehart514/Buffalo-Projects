# Landing — recognition over ambience (elevation pass, 2026-06-15)

Arc: **Elevation** (the "enhance" middle ground — a finished, seen-once
surface pushed past the bar with one bold load-bearing move). Surface:
the public landing `/` (`app/(public)/_components/HomeScreen.tsx`,
`LandingComposer.tsx`, `visual/TheField.tsx`).

## The mission constraint this serves

Re-centered MISSION.md (2026-06-15): the enemy is **invisibility**, the
payoff is **being seen + belonging**, and the way it wins is **craft, not
features** — "a record that *feels* undeniable is the product." Honesty
guardrail: every signal traces to a real artifact; no faked ecosystem
activity ("a scoreboard at zero builders reads as an empty room").

## The ceiling (what we measured against, not the floor)

The "composer is the hero" moment, best shipped versions:

- Base44 — https://mobbin.com/screens/82c82260-cb48-4a18-bb4e-fd600abe7a9e
  — proves the generic 2026 pattern: headline + composer + suggestion chips.
- Lovable — https://mobbin.com/screens/fd745851-d8be-4a77-904c-b08f7c83ad04
  — composer floating over a gradient field (the trap we were already in).
- Lindy — https://mobbin.com/screens/c5a0fb5d-d8fe-4cd7-9bf6-237cac96a3aa
  — same pattern, soft gradient.
- Stitch — https://mobbin.com/screens/54bbd0f4-f90c-412d-94fc-165ac2cf7621
  — the "glow behind the composer" immersive ceiling AND its trap.
- ChatGPT/Sora — https://mobbin.com/screens/36f89802-f8e9-49f9-89cd-c97778ee5057
  & OpenAI — https://mobbin.com/screens/a244e066-36da-43ec-83f7-e306c00bf39f
  — the restraint ceiling: near-empty, still premium.
- Linktree "Add a product" (strange-domain import) —
  https://mobbin.com/flows/24fcb659-27ce-4ec5-ad71-6502c9cfe9a0
  — paste a link → it resolves to a real named preview card. Proves
  "witness real content" (not "generate from a prompt") ships and delights.

**Finding:** our landing was indistinguishable from the AI-composer crowd
(de-logo test fails). Adding more field-glow pushes us *toward* the crowd,
not away — the anti-gilding gate kills it.

## The one move (chosen)

**The composer is a witness, not a prompt box.** Every composer in the
ceiling generates from a prompt; ours catches *real work you already
built* and makes you seen. So: each real artifact the visitor gives the
composer is *recognized* — it lands as a caught record object (the CATCH
gesture, with the blue→neutral `TrustMarker`), and `TheField` answers with
**one honest blue settle** (its `flashKey`). The ambient field is quieted
to a near-still whisper (`intensity` 0.12 → 0.05). Immersion = the surface
responding to you, never decoration.

Founder calls (AskUserQuestion, 2026-06-15): "enhance" middle-ground arc ·
centerpiece = **composer carries it alone** (no record-preview on the
landing — honesty, and DESIGN.md's "no oversized card grids") · immersion =
**recognition over ambience**.

Anti-gilding pass: survives subtraction (strip it → reverts to looking
like Lovable, differentiation gone); passes the belief test (shifts the
read from "prompt tool" → "this place registers what I built"); composes
with existing primitives (real parse, `CatchList`/`TrustMarker`,
`TheField.flashKey`) — no special-cased screen.

## What changed in code

- `LandingComposer.tsx` — container lifted into the object register
  (matches `BentoTile` `panel`: `rounded-[1.25rem]`, soft layered shadow,
  near-invisible border, focus elevation). Caught project rows lifted the
  same way (`rounded-2xl` + soft shadow). `onRecognize` callback fires on
  each real artifact (source resolved or described project committed).
  Witness gesture: `CatchList`/`CatchItem` + `TrustMarker` on the glyph.
  Filler fixed: title is full text (CSS truncates, no mid-word JS cut); the
  "Described" placeholder line removed (render nothing when no real
  secondary).
- `HomeScreen.tsx` — owns the honest `recognized` counter; passes it to
  `TheField` as `flashKey` (settles once per real input, never on load);
  field `intensity` 0.05.

No new primitive introduced — the move rides existing ones.

## Verified

Rendered at desktop (1280) via chrome-devtools, drove a real recognition:
caught row lands, witness marker settles, field flashes, Continue
activates. Typecheck + lint clean. **Not yet checked: mobile width; light
theme (the soft shadow reads more on light — on dark the border carries
definition, by design).**

## Honest remaining gaps (next pass)

1. **Static first frame is still a generic composer-hero.** The
   differentiation is in the *interaction*; a still screenshot doesn't show
   it. Accepted tradeoff of "recognition over ambience." If the still
   itself must be undeniable, that's the deferred record-preview
   centerpiece (gated on publishing real project #1).
2. **Dark-theme elevation is subtle** (black shadows invisible on
   near-black; border carries it). The register evolution reads strongest
   on light.
3. DESIGN.md §Landing is stale — still frames the landing around "work
   velocity / shipping cadence / next-push chooser." Supersede it to the
   re-centered mission (seen + belonging) in a docs pass.

## Proof of life

Someone pastes their work and *feels seen* before making an account — the
forward/send signal is an anonymous visitor who completes the morph into
/join, or a builder who says the paste "felt alive." Watch the
landing→/join completion rate once outreach starts.
