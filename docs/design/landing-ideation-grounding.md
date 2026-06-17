# Landing ideation — design grounding (the "hold down")

> Constraint set + reference board for a `/stochastic` ideation pass on the
> landing (`/`). Established 2026-06-16 via `/design` (inspect-first + Mobbin).
> This is grounding, not a redesign — the ideas must ride these.

## The surface today (render-verified)

`apps/web/app/(public)/_components/HomeScreen.tsx`. Structure, top→bottom:
1. **Hero band** — `BUFFALO, NY` mono eyebrow → `What are you building in Buffalo?`
   oversized Geist h1 (`text-[14vw]`/`sm:60`/`lg:80`, leading 0.95) → one-line subhead.
2. **The one move** — `LandingComposer` (#start): paste a repo/link/file or describe;
   sources stack as typed chips, no network; the **CatchButton** send (just extracted
   to ui-next this session); "Continue" hands the raw stack to `/join` and morphs via
   the `VT_RECORD` view-transition. Suggestion row beneath (Paste a GitHub repo / Link a
   live demo / Upload a resume / Describe a research project).
3. **"What you could become"** — a featured `RecordCard` teaser (the new keystone),
   fed by Buffalo Projects' OWN real shipped pushes (`productRecord`). Renders ONLY when
   non-empty (honest by construction — no filler).
- **`TheField`** ambient behind it all, intensity `0.1 → 0.16` on first real recognition
  (the "you've been seen" blue settle). The single sanctioned generative surface.

## External dependencies any redesign MUST respect

| Dependency | The constraint it imposes |
|---|---|
| Public shell (`PublicLayout`) | Fixed `PublicShellNav` (h-14, `pt-14` offset), `PublicShellFooter`, `PublicThemeProvider` light/dark scope. Landing lives inside this; don't fight the nav offset. |
| `LandingComposer` + `CatchButton` | The composer is the activation path to `/join`; CatchButton is now the ONE canonical send control (shared w/ DropField). Reuse, don't fork. |
| `RecordCard` keystone (new) | The shared evidence object the whole product now inherits. The "what you could become" teaser uses it — any landing artifact should be RecordCard, not a bespoke card. |
| `TheField` | The ONLY generative surface allowed (DESIGN.md carve-out). Energy must trace to real input, edge-masked, low-opacity, reduced-motion fallback. Do NOT add a second generative surface. |
| Token system | Semantic tokens only, no hex. Blue is **rationed** (live/active/done/focus) — never a default fill. Source: `color.tokens.json` → `pnpm tokens:build`. |
| Motion runtime | `LazyMotion` strict — `m.*` only, transform+opacity, every motion has a reduced-motion path; motion **settles, never loops**. |
| Continuity | `next-view-transitions`; the composer carries `VT_RECORD` so landing→/join morphs. Preserve the spine. |
| Craft bar (`UXandIA.md`) | ONE monumental focal (not a grid of equals), editorial type as hero, alive/atmospheric, "beautiful enough to come back to." Light AND dark first-class. |
| Mission (`MISSION.md`) | Enemy = invisibility; soul = seen + belonging; opportunity is downstream, never the pitch. Buffalo identity stays. Belonging earned by shipped work, never engagement. |

## Current POV + where it falls short of the bar

POV (Direction B): oversized editorial Geist, light+dark, anti-slop = **structure not glow**,
artifact-agnostic, the builder's work carries the energy.

**The gap (the load-bearing finding):** structurally, the hero — centered headline + a paste
box + suggestion chips — is the **exact template of the AI-builder crowd**. See the Mobbin
"paste-box" board below: Base44, Lindy, Stitch, v0 are all the same shape. A Buffalo builder
landing here pattern-matches "another AI app builder," not "the place my work becomes
undeniable." The differentiation can't live in the composer pattern — it's commoditized.
Two more specifics: the featured RecordCard teaser is **below the fold / second** (the
aspiration arrives late), and `TheField` at `0.1` is honest but barely felt — "alive" is
nearly off.

## Mobbin reference board (what each proves)

**Make the RESULT the hero (the positive anchor — lead with the record, not the box):**
- [Maze — "Research at the pace of change"](https://mobbin.com/screens/a9379daa-7d37-468b-b15e-e95e0a7ed430) — huge editorial headline LEFT, a cluster of real result artifacts (reports, studies) RIGHT. Asymmetric; the output is the proof.
- [Coda — "Your all-in-one collaborative workspace"](https://mobbin.com/screens/b840e398-8b41-4259-917a-1f0d989b54a6) — bold headline over a real product doc bleeding off-bottom. The artifact, not a promise.
- [Lovable — Sarah Chen portfolio](https://mobbin.com/screens/d917d678-8aa2-4ba4-9dff-ce95c700f6e7) — split: build panel left, the actual rendered builder RECORD right ("Crafting digital experiences that resonate", two-tone editorial). Closest analog: a person's record AS the hero.
- [v0 — generate + live preview](https://mobbin.com/screens/a695dc39-aec7-4be2-bf0d-d703ac4d4b4e) — input left, the result rendered right. Build-and-see.

**Editorial statement type (type IS the hero, alive without slop):**
- [Quartz — "Getting there"](https://mobbin.com/screens/b8d50ae3-6bd9-4e1e-ae7a-0d1daeab4512) — massive bold headline under a real-image collage w/ rationed blue accent shapes.
- [Brilliant — "Learn by doing"](https://mobbin.com/screens/f8ff59f5-d476-48ce-9082-06c843aaa39c) — oversized serif with interactive proof woven INTO the type.
- [Visual Electric — "The new creative workflow"](https://mobbin.com/screens/7227285b-1e87-4628-b822-ca1adca474e3) — headline over a scattered real-work moodboard.

**Alive / atmospheric done right (TheField's ceiling — light as composition, not gradient-blob):**
- [Contra — "The Freelance Industry Report 2021"](https://mobbin.com/screens/6354da39-0b40-4986-b2c0-761a91acad2e) — monumental editorial serif + ONE 3D sphere with warm eclipse light. Dark, atmospheric, one object. The bar for "alive + monumental."
- [Contra — "Start your independent journey"](https://mobbin.com/screens/6b706ed7-e61c-4875-8355-864c83623e85) — mixed-weight serif/italic over a soft warm mesh orb. Tasteful living canvas.
- [Partiful — atmospheric wordmark](https://mobbin.com/screens/08d7502f-1b41-4721-940d-5443a26d6d30) — pure brand-presence mesh; the alive canvas as identity.

**The anti-reference (what we currently resemble — differentiate AWAY):**
- [Base44 — "What will you build next?"](https://mobbin.com/screens/82c82260-cb48-4a18-bb4e-fd600abe7a9e) · [Lindy — prompt box](https://mobbin.com/screens/c5a0fb5d-d8fe-4cd7-9bf6-237cac96a3aa) · [Stitch — "Design at the speed of AI"](https://mobbin.com/screens/b1d5a181-1d94-4ed6-a6d7-e72117d3acd3) — centered headline + paste box + chips. Competent, forgettable, indistinguishable. This is the crowd.

## The question the ideation must answer

Given the composer pattern is commoditized: **what is the ONE monumental focal that makes
this landing unmistakably Buffalo Projects** — leading with the record-as-result (Maze/Lovable),
the place (Buffalo), or the alive canvas (Contra) — without abandoning the composer as the
activation path? Fan that, each killable.
