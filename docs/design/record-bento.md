# Public record as a bento — direction + box treatments

Status: in progress (2026-06-15). Arc: Refinement → (next) Polish/motion.
Surface: `/b/[handle]` — the public builder record (the page you send).

## The call

The record is no longer a single editorial column; it's a **bento wall of
inspectable tiles**, rendered FROM the builder's real fields (it fills itself —
not a hand-placed canvas). Anchored on **bento.me**: every tile earns its own
internal treatment and takes its color from content, not chrome.

Hierarchy / what leads: identity row → featured work (widest) → the rest as
tiles. The ONE bold object is the **agent-readable tile** (inverted ink/paper) —
the machine-readable record is the page's signature, the thing no portfolio has.
This matches the re-centered mission (craft/how-it-feels is the moat; the
individual showcase must be undeniable; opportunity is demoted downstream — it
stays a quiet band at the very bottom).

## Constraints locked with founder

- **Stay dark by default** — one skin across app + record (no warm-paper pivot).
- **Depth from fill, not warm paper** — tiles sit a step above the canvas with an
  inset top highlight (Linear/Sentry technique); drop shadow is invisible on
  near-black and isn't the mechanism.
- Evolve the primitives, don't relayout the old flat ones. New primitive:
  `src/components/ui-next/Bento.tsx` (`Bento` grid + `BentoTile`, tones
  panel/raised/dark/media/bare, span 1–4, `tall`, `interactive` lift,
  `grid-auto-flow:dense`).

## Enhancement pass (2026-06-15, founder: "too scroll-based / cadence makes no sense / skills empty")

- **Cadence tile CUT** — the velocity heatmap didn't communicate value on a sent
  record (a GitHub-ism; weak/confusing at low data). Removed entirely.
- **Skills folded into the identity row** — a couple of tags never filled a tile;
  now inline chips under the one-liner (first 5 + `+N`), no standalone box.
- **Hierarchy / less scroll** — with the two odd tiles gone the bento packs to a
  clean 3 rows (featured 4 · vouch 2 + agent 2 · links). Clear top-down priority:
  identity → featured work (dominant hero) → proof row (vouch + agent signature)
  → links → demoted opportunity tail.
- **Opportunity band trimmed 5 → 3** (`BuildingToward` MAX_ITEMS) so the demoted
  forward-looking lane never outweighs the showcase.

## Box treatments (the appropriate fixes)

- **Featured work** — cover image fills the tile when present; else a raised
  banner with a large faded project-initial watermark for presence.
- **Cadence** — big numeral hero (`6 active days…`) with the VelocityGraph below
  as supporting texture (the stat-tile move), not a lone small heatmap.
- **Link tiles (GitHub/LinkedIn/X/Website)** — bento.me identity: platform glyph
  top-left + a large faded glyph watermark bottom-right + handle + hover arrow.
- **Skills** — width tracks tag count (`>4 → span 2`, else span 1) so a couple of
  tags don't float in a half-empty box.
- **Agent-readable** — `tone="dark"` inverted signature tile (`bg-foreground
  text-background`, theme-aware), → `/b/[handle]/json`.
- **Project tiles** — cover image fills, else faded initial watermark.

## Mobbin references (each by URL, what it proves)

- bento.me — https://mobbin.com/screens/35db0286-2153-4885-91a2-56e8537df0c2 —
  a link tile wears the destination's identity, never plain text. The anchor.
- Behance (dark) — https://mobbin.com/screens/2191f32c-d5fd-4e71-8f93-2e77de002e73 —
  project tile = cover image OR one bold brand fill; color from content; dark.
- Mixpanel (dark) — https://mobbin.com/screens/911cc944-33c4-47ce-894e-a8504700f1a8 —
  dark depth via lighter fill + big-numeral stat tiles.
- Sentry (dark) — https://mobbin.com/screens/ac81ee7f-550f-4395-aafe-13da3dc10e05 —
  giant-number tiles read premium on near-black with zero ornament.
- Stadium Live — https://mobbin.com/screens/18373ac1-d615-4233-8dbb-3dc12e24c155 —
  icon + big number + label stat-tile grid; one image tile for rhythm.

## Known gaps / next

- **Sparse packing**: a thin record (e.g. dev-builder = 1 project, 2 links) leaves
  a trailing ragged tile — inherent bento remainder, fills as the record grows.
  Decide later: adaptive column count for thin records vs accept ragged edge.
- **Motion (deferred to Polish)**: route to `design-motion-principles` — stagger
  reveal on scroll, cadence cells fill left→right, agent tile streams faint JSON
  lines on hover, cover-image scale-in-tile. Basic hover (arrow nudge, watermark
  scale, tile lift) is in.
- **Opportunity band** (`BuildingToward`) now reads heavier than the record;
  per demoted-opportunity mission, quiet/compress it next.

## Proof of life

Render `/b/dev-builder` in the emulator (done, both themes). Real proof = founder
publishes a real project public and the record reads as forwardable.
