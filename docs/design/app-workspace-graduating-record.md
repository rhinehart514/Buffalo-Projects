# /app workspace — the graduating record (Refinement spec)

Date: 2026-06-15 · Arc: Refinement (Audit + Pipeline) · Surface: `app/(authenticated)/app`

## The decision

The authenticated hub now **leads with the record-as-object and graduates empty → alive**, holding the full ship → route loop instead of just a project list. This implements the direction `DESIGN.md` §`/app` and `structure.md` (adaptive/progressive IA) already committed to but had never built — `RecordHero` did not exist; graduation shipped only on the public page.

Hierarchy decision: the ONE primary thing is **the builder's record as a single object** (identity + at-a-glance counts + the featured project), not a grid of equal projects. What that claims that a competitor can't: *your shipped work is one inspectable, sendable, self-filling record* — and the same surface reveals opportunities (the routing payoff) and cadence as the record earns them.

## What shipped

New primitives (`@/components/ui-next`):
- **`RecordHero`** — record-as-object header: avatar/monogram + name · track · location + one-liner + a 3-tile at-a-glance strip (Projects / Updates / Last shipped) + actions. Keeps the `VT_RECORD` continuity morph and the test-pinned `<h1>Your record</h1>` + public-page link.
- **`AddNextSlot`** — dashed "add the next project" affordance shown when the featured project is the only one, so one record reads as a growing collection, not a finished page.

`HomeScreen.tsx` graduation gating:
- Chapter one (≤ projects/updates): RecordHero + featured project + AddNextSlot.
- Routed (`routing.unlocked`): an inline **Opportunities** band — top 2 qualifying `MatchCard`s + "See all" → `/app/opportunities`; honest empty line when unlocked with no qualifying matches. Recognition no longer surfaces matches/unlock (say each fact once).
- Established (≥5 distinct active days): a **Cadence** band (`VelocityGraph`, calendar register), reusing the public-page ≥5-day gate so a sparse hub never leads with empty squares.

Retired: the stray "See your public record" link in `WorkspaceProjects` (redundant with the header) and the orphan floating "New project" button (→ `AddNextSlot`).

Events: deliberately **not** rendered — no real event-linking feature exists yet; the band architecture leaves room without faking it (honesty rule).

## Audit verdict (before)

FIX, shippable-low. IA 70 / Flow 63. Band-capping problem: the sparse state was never designed on `/app` (the screenshotted failure), post-signup moment trended down. The one change that moved it up a band: build the `RecordHero` graduation — done here.

## Mobbin references (proof it shipped elsewhere)

- [ClickUp Home](https://mobbin.com/screens/b1373381-e68c-4409-8e3d-2b084fcc6e71) — multi-band overview with "See all" per block (the composition).
- [Telescope profile](https://mobbin.com/screens/37b8c4d5-a09d-46f2-ba21-e647e969d58f) — avatar + name + stat counters + featured item (the RecordHero grammar).
- [Vercel Deployments](https://mobbin.com/screens/d9b6bbc9-f373-4a22-91ed-31377e1d3c58) / [Activity](https://mobbin.com/screens/358be6bd-51d0-4c1f-83c6-f51ed316b6f0) — status + source + author + time dense rows (the work-log/cadence grammar).
- [Contra Jobs](https://mobbin.com/screens/f43bc20c-94c6-4842-86a7-06fb2075d39b) — match rows with why-it-fits + apply (the Opportunities band).
- [GoFundMe highlights](https://mobbin.com/screens/de094477-2e24-4a34-928b-618aba3e9c31) — one rich record + dashed add-next slot (AddNextSlot).

Generic-flag avoided: the dismissible setup-checklist-as-hero (Plane/Wrike/Jasper quickstart widgets) — we used progress *framing* (graduation), not a checklist.

## Layer specialists invoked

None — stayed at the /design cross-layer level. Open follow-ups for a future Polish run: motion on band reveal (`design-motion-principles`), RecordHero type scale (`design-colortype-principles`).

## Verification

`pnpm --filter @buffalo/web exec tsc --noEmit` clean · eslint `--max-warnings=0` clean on all touched files · 45 tests pass (incl. the 3 HomeScreen render tests). Not browser-verified in the authed state: the running dev server 307-redirects `/app` to sign-in and may point at prod Firebase; a live authed screenshot needs the emulator + seeded login.

## Fake-door / proof of life

Proof it worked: with a real one-project record, the `/app` first viewport reads as a confident record (identity + counts + featured + add-next) rather than a sparse band over dead space; and Opportunities/Cadence appear only when their real gates clear. Countable signal: return-to-log retention + opportunity-band engagement once routing unlocks for real users.
