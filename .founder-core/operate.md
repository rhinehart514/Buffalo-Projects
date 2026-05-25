# Operate

**Last updated:** 2026-05-24

## Active project

Buffalo Projects — proof-page primitive for builders. Shipped at buffaloprojects.com. Two surfaces: builders publish at `/b/[handle]`, orgs search at `/discover`.

## Active mode

**explore** — zero real builders, zero outreach sent, signal unknown. Not compound (no signal yet). Not prune (the build is mostly right — the gap is human-side). Defend is partially active (claim language must downgrade — see `proof.md`). Harvest is not active.

## Active branch

Build the proof flywheel. From `.founder-core/frontier.md`.

## Parked branches

From `.founder-core/frontier.md`:

- Wire dormant homepage `showcase` slot — reopen when builder #1 lives
- Hackathon-as-channel productization — reopen when first Devpost-team builder publishes
- Mentor activation loop (Follows) — reopen when builder #1 has a mentor following them
- Org Discover GTM — reopen at 10 real builders
- After-the-Hackathon Starter Pack — promoted to ACTIVE this cycle (within 48h of builder #1)
- Programs / supply-side feed — reopen at 3 builders + 1 program org
- /example as fictional proof — must be addressed this cycle (replace OR label)
- Additional UI polish — pruned (do not reopen until proof level ≥ 2)

## Open loops

| # | Loop | Owner | Deadline | Blocker |
|---|---|---|---|---|
| 1 | Founder publishes builder #1 (`/b/[founder-handle]`) | founder | 2026-05-24 (today) | none — execute |
| 2 | Time-to-publish recorded (start-to-live `/b/[handle]`) | founder | 2026-05-24 | dep on #1 |
| 3 | Wire `signed_up` + `first_value_reached` analytics events | founder | 2026-05-25 | dep on #1 |
| 4 | Send UB Hacking org first message (Target 1 from `gtm/outreach-targets.md`) | founder | 2026-05-24 (within 72h of #1) | dep on #1 live |
| 5 | Comment on 10 UB Hacking 2025 Devpost teams | founder | 2026-05-27 | dep on #1 live |
| 6 | Email UB ACM officers re: 20-min session | founder | 2026-05-26 | dep on #1 live |
| 7 | Write After-the-Hackathon Starter Pack | founder | 2026-05-26 | dep on #1 (page embeds as example) |
| 8 | Decide /example fate (replace target link OR label as "reference design") | founder | 2026-05-25 | dep on #1 |
| 9 | Wire dormant `HomeScreen` `showcase` slot to render latest builder | founder | 2026-05-31 | dep on #1 |
| 10 | Public launch post on X/LinkedIn | founder | 2026-05-24 | dep on #1 |
| 11 | Review .founder-core/* state vs reality (re-run /operate) | founder | 2026-05-27 | timing |
| 12 | Reset kill-rule window: new 72h starts at builder-#1 publish time | founder | 2026-05-27 EOD | none — automatic |
| 13 | Append `## UI Anti-Patterns — Hard Reject` block to `Buffalo-Projects/CLAUDE.md` (verbatim from `~/.claude/reference_2026_frontend_ux.md` banned list) | founder | 2026-05-24 | none |
| 14 | Run `/shipcheck-boris` on buffaloprojects.com — capture craft verdict on current shipped state | founder | 2026-05-25 | none |
| 15 | Run `/impeccable critique` on `apps/web/app/(public)/page.tsx` + `_components/HomeScreen.tsx` before next UI touch | founder | 2026-05-25 | none |
| 16 | Add screenshot-in-commit-body rule to lefthook pre-commit OR commit-msg template | founder | 2026-05-26 | none |
| 17 | Add slop-grep one-liner as `pnpm lint:slop` script in package.json | founder | 2026-05-26 | none |

## What changed since last cycle

This is the first `/operate` run on Buffalo Projects. Diff is computed against `gtm/velocity-run.md` (2026-05-21) and the 15 polish commits since.

- **2026-05-21 → 2026-05-24:** velocity-run.md diagnosed proof + distribution bottleneck. Identified UB Hacking as carrier. Said "publish builder #1 today."
- **Actual since 2026-05-21:** 15 polish commits shipped. Zero builders published. Zero outreach sent.
- **The 72h decision window from velocity-run.md expired without movement.**
- The gap between diagnosed move and executed move is itself the primary learning of the last 3 days.

## What was learned

- High build velocity is real and verified by commit log.
- Market velocity is zero — has been zero since launch.
- When the velocity-run's diagnosis was "stop building, start publishing + sending," the response was 15 more polish commits. This is the failure mode.
- The polish work is craftsmanship-grade — none of it is bad work. But it is the wrong work given the proof level.
- The product surface is ahead of the user base by an order of magnitude. Per `velocity-run.md`: ~5,000 LOC of new surface in four commits before this cycle, with zero real builders.
- The activation flow has never been timed against a human. "3 minutes" is a claim, not a measurement.

## What to compound

Nothing yet. There is no signal to compound. Compounding without signal is the failure mode being escaped this cycle.

After cycle 2 (post builder #1 + first outreach replies), candidate compound moves:

- If activation flow worked smoothly: repackage as the After-the-Hackathon Starter Pack hero
- If a Devpost team publishes: feature them in the homepage showcase slot AND use their permission-granted story as the proof memo
- If a UB Hacking org replied positively: deepen the carrier-org partnership before scaling to other hackathons

## What to prune

- Ungated UI polish — REPLACED with the craft gate below (revision after /stochastic 2026-05-24)
- /example as fictional builder (replace or relabel — see open loop #8)
- Any work on org-side product (Discover features, contact billing, org dashboards) until 10 real builders
- Any new product routes, agents, or top-level surfaces until proof level ≥ 2
- Multi-source ingestion fantasies (Instagram, Substack, GBP, Square) — `CLAUDE.md` deletion rule
- Cohort / pod / week / partner semantics — already deleted, do not resurrect

## Craft gate (added 2026-05-24 after /stochastic n=10)

Revision: the prior version pruned UI polish on commit-log signal alone. The /stochastic poll exposed a blind spot — AI agents cannot perceive UI/UX craft. The 15 "Polish X" commits may have been good or trash; commit-log can't tell. Gate, do not prune.

Gate (active immediately, before any UI commit):
1. **Banned-patterns block** appended to `/Users/laneyfraass/Buffalo-Projects/CLAUDE.md` — verbatim from `~/.claude/reference_2026_frontend_ux.md`. Agents read on every session.
2. **Screenshot in commit body** — required for every UI commit. Plus a one-sentence diff naming a reference. "Polished" is not a valid commit verb.
3. **Named reference rule** — every UI prompt names a shipped product surface (Linear issue list, Vercel deploy screen, Rauno.me). "Clean / modern / minimal" is banned. If no reference, do not start.
4. **Existing skills underused** — `/shipcheck-boris` and `/impeccable` use Playwright to take real screenshots and ridicule craft with named examples. They exist in the toolkit and have not been run. Run before next push.
5. **Slop grep** — `grep -rn "Sparkles\|bg-gradient\|grid-cols-3.*hero\|AI-powered" apps/web/src/ --include="*.tsx"`. Hits = candidates for deletion, not further polish.

The gate is not in tension with the proof bottleneck. Builder #1 still ships today using the existing flow. The gate fires on *new UI commits*, not on the founder's own page publish.

## What to reopen

None this cycle. All parked branches stay parked until their reopen trigger fires (see `frontier.md`). The discipline of NOT reopening branches without signal is itself the move.

## Today's product push

1. **Founder publishes builder #1** — real `/b/[founder-handle]` for Buffalo Projects' own shipped work. Time it. Log every friction point.

That is the entire product push for today. No PRs. No new files in `apps/web`. The publish flow already exists; use it.

## Today's market push

1. Send Target 1 (UB Hacking organizing team) — first message from `gtm/outreach-targets.md`, channel: email + LinkedIn DM, within 72h of builder #1 going live (= today).
2. Public launch post on X (primary) + LinkedIn (secondary) once #1 is live.

No other channels. No paid amplification. No hashtag spam.

## Next launch

- **After-the-Hackathon Starter Pack** as `/after-the-hackathon` (or PDF) — within 48h of builder #1.
- **Homepage `showcase` slot wired** — within 7 days of builder #1.

## Next primitive

`/frontier` — read `.founder-core/operate.md` to update the branch frontier based on what happens in the next 72 hours. Specifically: did builder #1 publish? Did UB Hacking org reply? Did any Devpost team publish? Based on those signals, promote or park branches and reset the active branch for cycle 2.

## History

- 2026-05-24 — First `/operate` on Buffalo Projects. Mode: explore. Active branch: proof flywheel. 12 open loops with owners + deadlines. Diff against `gtm/velocity-run.md` (2026-05-21) shows the prior 72h decision window expired without movement and was used for 15 polish commits instead. New 72h window resets at builder-#1 publish time today. Pruned: all UI polish, /example fictional pattern, org-side work.
- 2026-05-24 — Revision after /stochastic n=10 on "AI can't see UI craft." Pruning UI polish was wrong; gate it instead. Added 5-clause craft gate (banned-patterns block in CLAUDE.md, screenshot in commit body, named reference required, run /shipcheck-boris + /impeccable, slop grep). Underused existing skills surfaced: /shipcheck-boris and /impeccable both use Playwright and can perceive rendered output.
