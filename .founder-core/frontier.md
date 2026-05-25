# Frontier

**Last updated:** 2026-05-24

## Current frame

Buffalo Projects is the proof-page primitive for builders. One sendable, agent-readable link per builder at `/b/[handle]`. Two surfaces: builders publish, orgs search. The product is **shipped in code** but **unvalidated by humans** — zero real builders exist on the platform. Frame: this is not a feature problem; it is a proof and distribution problem.

## Active branch

**Build the proof flywheel.** Founder becomes builder #1 today, then reach the UB Hacking carrier network with that real page. Every subsequent move is gated on: does this make the next real builder more likely to publish?

This branch was implicitly chosen by `gtm/velocity-run.md` on 2026-05-21 and stalled — 15 polish commits shipped instead. Reactivating with explicit state.

## Parked branches

| Branch | Type | Why it exists | Needed signal | Reopen trigger |
|---|---|---|---|---|
| Wire dormant homepage `showcase` slot | UI / proof surface | The `HomeScreen` `showcase` prop is designed-in but unwired (`apps/web/app/(public)/_components/HomeScreen.tsx`) — proof slot waiting for a real builder | Builder #1 published | Builder #1 live with shipped projects on their page |
| Hackathon-as-channel productization | Distribution | UB Hacking is one of 500+ collegiate hackathons; the wedge could generalize | One UB-Hacking-sourced builder publishes and the activation flow works | First Devpost-team builder publishes |
| Mentor activation loop (Follows) | Retention | Follows mentor→builder fan-out exists in code (`ddc3e9b4`) but has zero participants | Builder #1 has at least one mentor who Follows them | First real mentor follows a real builder |
| Org Discover GTM (the billable SKU) | Revenue | Discover search exists; the intended SKU is billable org Contact | 10+ real builders making /discover non-empty | 10 real builders published |
| After-the-Hackathon Starter Pack (artifact) | Buyer-specific | A 1-page guide that converts a Devpost team into a published proof page | Founder writes it, UB Hacking org sees it | Builder #1 live (the guide can point to a real example) |
| Programs / supply-side feed | Distribution | Agent-readable opportunities feed shipped (`327fe270`) but has zero real participants | Programs sees actual program traffic | 3 builders + 1 program org on platform |
| /example as fictional proof | Credibility leak | `/example` is Maya Chen (fictional). Credibility risk while there's no real builder. | Real builder publishes | Replace /example link target with builder #1, or label /example as "reference design" |
| Additional UI polish | (pruned, not parked) | Last 15 commits are polish. Per `velocity-run.md`, more polish is escapism — proof bottleneck. | none — pruned | Do not reopen until proof level ≥ 2 |

## Today's commitment

Founder publishes builder #1 — a real `/b/[founder-handle]` for Buffalo Projects' own shipped work — today, 2026-05-24. Time the run. Log activation bugs as the publishing happens.

If 30 minutes elapse and publish hasn't completed, the activation claim ("3 minutes") is the bug, not the founder — file it publicly as part of the launch.

## What we are not doing yet

- Wiring the homepage showcase slot (waits on #1 live)
- Sending any outreach (waits on #1 live — the velocity-run rule)
- /example improvements (do not invest more in fictional proof)
- New routes, new agents, new docs (the 38k LOC deletion rule)
- Org-side product (waits on 10+ real builders)
- Cohorts, podsi, partners (deleted; do not resurrect)

## Next primitive

`/forage` — read `.founder-core/frontier.md` for the active branch ("Build the proof flywheel") and surface the artifact frontier that serves it.

## History

- 2026-05-24 — Seeded frontier from `gtm/velocity-run.md` + 15-commit polish pattern. Active branch: proof flywheel. Pruned further UI polish. 7 parked branches with explicit reopen triggers.
