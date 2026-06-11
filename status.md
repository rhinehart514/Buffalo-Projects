# status.md — Buffalo Projects

Home base export. Reads structure.md. Refreshed 2026-06-11.
Build side auto-derived from repo; market side founder-set.

**Stage:** deployed · pre-outreach · pre-revenue
**Path:** idea → built → **dogfood** → first-builder → outreach → retention → MRR

## The one move

**Publish one real `/b/[handle]` — a 30-minute non-build, not a feature.**
The product is built; the market side is empty. Founder completes `/join`
and publishes one real, non-empty builder page. That flips
`/b/[handle]/json` from **404 → 200**, retires the central-call risk ("does
a real progression record render + send?"), and unblocks every GTM send
(all gated on "builder #1 live"). Slipped 18+ days past the 2026-05-21 kill rule.

## Layer × State

| Layer | Decided | Built | Validated |
|---|---|---|---|
| Product (`/positioning`) | solid | deployed | **drift — 0 users** |
| Structure (`structure.md`) | solid | partial — read-model | empty |
| Features (`/features`) | solid | partial — most ship | empty |
| IA (`/ux`) | solid — WORK-SPEC | partial — threaded | empty |
| UX (`/ux`) | partial — POV set | partial — in churn | empty |

The entire **Validated** column is empty: distribution hasn't started.

## Build side (auto · repo)

- Feature completion: ~85% built / 0% validated
- Codebase health: 7 TODO/FIXME · 481 source files (clean)
- Test coverage: 34.9% lines · 63.7% functions · 118 spec files
- Churn: heavy regeneration in `/join` and `/events` (active redesign, expected)

## Market side (founder-set)

- Validation: 0 real builder pages
- Distribution: 0 channels live · 3 named & ready (UB Hacking Devpost, MOS, ACM)
- Retention: no return data yet

## Drift flags

1. Dogfood gate closed — `/b/jacob-rhinehart/json` = 404; central call has 0 real instances.
2. Storage convergence **functionally COMPLETE** (2026-06-11): the `WorkEntry` is the one stored shape — milestone-grade updates are work entries carrying a `narrative` (+ metric/evidence). Cut over: write path (`createManualWorkEntry`, work-entries POST), github `[ship]` normalizer, hub authoring (dead milestone composer removed), read-model (`getWorkLog` reads work entries only), landing "shipped in public" strip, scoring (`scoring.ts` + `productJudgment.ts` derive the "shipped" signal from narrative entries), MCP discovery. Seed + both backfill scripts converted. **Verified:** 732 unit tests pass, typecheck clean, record page + JSON twin screenshot-verified (dev-builder pixel-identical, buffalo-projects milestone renders as a narrative card). **Remaining = dead-code deletion only** (held for sign-off, ask-before-deletes): orphaned `/api/builder/milestones` + `/api/builder/me/milestones/*` + `/api/builders/[handle]/milestones` routes, `milestoneService`, `domainService.getMilestones`, and the `milestones` Firestore rules/indexes. Nothing reads them now; deleting is cleanup.
3. ~~MCP-handshake step in `/join` fabricated~~ — **RESOLVED 2026-06-11** (verified in code): `/join` is `work → account` only; the agent handshake is introduced honestly via `OnboardingTour` card 3 → real MCP/CLI/GitHub in `settings#sources`.
4. Token drift — live accent is neutral ink (`#171717`); memory still names brand blue `#2F73F0` as north star.
