# Landing composer (2026-06-15)

Refinement of the public landing hero. Replaces the two-column "tool + record
preview" with a single, centered ChatGPT-style composer. Founder-directed.

## The problem it fixes

The old landing (`LandingRecordStarter`) had a right-hand `RecordPreview` panel
that assembled parsed items into a "Your record · Private · N items" card. That
card **misrepresented the product**: the real `/join` flow is DROP → BECOME
(synthesis into projects + identity) → KEEP, not a flat list of rows. The
landing pre-empted and flattened the real reveal.

The fix is subtraction: delete the faux record, promote the composer to the one
hero object, and let the real record materialize in `/join` where synthesis
actually lives.

## Decisions (founder picks, 2026-06-15)

- **Composer aliveness — auto-detect to chips, zero network.** A pasted URL
  lifts instantly into a typed chip via client-side `detectSource()`; nothing is
  fetched on the landing. The real parse + synthesis stays the `/join` reveal.
  (Rejected: parse-on-add, which re-creates a mini-record on the landing.)
- **The door — soften, one funnel.** Present-tense framing ("what are you
  building"), the describe-it path is first-class, everyone flows through the
  same composer into `/join`. Evidence-first thesis stays intact. (Rejected: a
  separate artifact-free "community join" path — risked diluting the
  show-what-you-shipped soul.)

## Hierarchy

The ONE primary thing is the composer. Its prominence claims: *adding what you
built is effortless and immediate — this is a place you DO something, not a
pitch you read.* The quotable sentence: "What are you building in Buffalo?"

## What was built

- `app/(public)/_components/LandingComposer.tsx` — new. Centered composer frame
  (mirrors `DropField` chrome + carries `VT_RECORD` continuity). Typed source
  chips (`detectSource` → icon + label), paste auto-lift for recognizable
  links, prose stays in the box. `+GitHub / +A link / +Describe it` are **guide
  affordances** (focus + swap placeholder) — they inject no content, so nothing
  canned can reach a real record. Honest live "X detected — press ↵ to add"
  marker (client detection only). "Continue" seeds the raw stack and routes to
  `/join`.
- `app/(public)/_components/HomeScreen.tsx` — single column; softened hero
  sub-copy welcoming "just getting started"; updated doc comment.
- `app/(public)/_components/LandingRecordStarter.tsx` — **deleted** (and its
  `RecordPreview`).
- `src/lib/joinSeed.ts` — extended from a single-string seed to a **raw-input
  list** channel (`seedJoinInputs` / `consumeJoinInputs`), consume-once,
  visitor-provided only.
- `app/(auth)/join/JoinDropStep.tsx` — extracted a guard-free `parseInput`
  core; consumes the seed list on mount and parses each sequentially, so each
  item lands in the record as its read resolves. (Was: single `consumeJoinPaste`.)

## Reference anchor

The named reference was the ChatGPT / Claude message composer (founder's words:
"a common ChatGPT like composer that is able to easily add GitHub a site or
describing it"). No Mobbin pull this round — the direction was founder-specified
and the composer chrome is reused from the in-repo `DropField` primitive. If a
later polish pass wants outside comparables, pull composer/attachment patterns
then.

## Browser-verified (localhost:3000, 2026-06-15)

- Empty state: Add + Continue correctly disabled; three guide chips render.
- Type a GitHub URL → "GitHub detected — press ↵ to add" (rationed blue), Add
  goes primary, Continue enables.
- Click Add → typed chip lifts ("GitHub · github.com/…", URL truncated, label
  full), textarea clears, guides return.
- Continue → `/join` (VT morph) → seed consumed → **real parse** lands
  "rhinehart514/buffalo-projects-tools" in the record as "1 item · Private",
  Build my record enabled. Zero console errors. Zero network on the landing.
- **Not yet browser-verified:** the paste auto-lift path (same `addChip` logic
  as the proven Add path; logic-verified only — `fill()` can't emit a paste
  event).

## Two bugs caught by rendering (fixed)

1. `addChip` read its return flag inside the `setChips` updater (deferred), so
   the box never cleared on Add. Fixed: dedup against current render's `chips`,
   return synchronously, updater re-guards the race.
2. Chip's short label truncated to "Gi…" — both label and raw carried
   `truncate`. Fixed: label `shrink-0`, only the raw value truncates.

## IA / sitemap reconciliation (2026-06-15, same session)

The composer made `/join`'s DROP step a **second front door** doing the same job
(two composers back to back, voice even flipping "building" → "shipped"). Founder
picked the **coherent / one-door** scope (kept `/join` as a route with a cold
fallback; did not collapse it into the landing).

Decided model: **the landing composer is the one advertised front door; `/join`
is the continuation, adaptive on arrival.**

- `JoinDropStep` now branches on `seeded` (did it consume landing seeds on
  mount, one-shot via a ref):
  - **Seeded** (came from the landing): headline "Here's what we read.", the
    **record leads**, the composer demotes to a quiet "Add another source"
    below it, then "Build my record". No second "start here" hero.
  - **Cold** (direct, nav, event `?ref`, returning builder): the composer
    leads as the entry, record fills in beneath.
- **Voice reconciled:** the `/join` headline is now "What are you building in
  Buffalo?" (cold) — the divergent "What have you shipped?" is gone.
- **Nav CTA:** the public "Show your work" CTA in `PublicShellNav` and
  `AdaptiveNav` (both desktop + mobile, logged-out branch only) now points at
  `/#start` (the landing composer), not `/join`. `HomeScreen`'s composer wrapper
  carries `id="start"` + `scroll-mt-24`.

Sitemap after:
```
/  landing composer (#start)  ──Continue (seeds)──▶  /join
nav "Show your work" (logged-out) ────────────────▶  /#start
/join  ├ seeded → record + "add another" → build → become → claim
       └ cold (direct / ?ref / authed) → composer → become → claim
```

Browser-verified both states (dark mode): cold `/join` leads with the composer
and the reconciled headline; seeded `/join` leads with "Here's what we read." +
the populated record + "Add another source". Nav CTA resolves to `/#start`.

## Open follow-ups (optional, not blocking)

- Route the composer's full state matrix (focus, loading, error, mobile, reduced
  motion) to `design-engineering-emil` if a deeper craft pass is wanted.
- Route the welcome/empty copy to `design-uxwriting-principles` for a tone pass.
- The landing renders in light mode in the test browser; brand default is dark —
  confirm both registers when the founder reviews.
