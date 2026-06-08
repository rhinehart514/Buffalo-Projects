# GTM Context
<!-- Written by /gtm-context. Read by every gtm-forge skill. Edit via /gtm-context update. -->
project: Buffalo Projects
updated: 2026-06-05

## ICP
- Segment / size / role: College builders shipping in Buffalo, NY — students and recent grads at UB, Buffalo State, Canisius and nearby WNY schools who actually build things (code, demos, docs, projects), not just attend.
- Geography / stage: Buffalo / Western New York. **Live but pre-outreach** — the product is deployed and all core surfaces ship (public page, JSON twin, vouches, MCP, CLI, GitHub OAuth), but founder-led GTM outreach has not started, so there are no real users/usage data yet (founder confirmed 2026-06-05). Builder-led. The launch wedge is the **work-velocity record**, not the broader ecosystem layer.
- Secondary readers of the artifact: mentors, vouchers, and opportunity-holders (people who can validate or hire a builder) — and increasingly **AI agents** reading a builder's machine-readable record.

## Buying signals (signal beats volume in 2026)
<!-- Observable in-market events. /signal-engine triggers on these. Inferred from the events→builders→projects→opportunity model; confirm/extend. -->
1. Shipped something — pushed commits, released a repo, launched a demo, wrote a doc — and has no good place to show it.
2. Attended/participated in a Buffalo hackathon, event, or campus org and wants the work to outlast the event.
3. Entering recruiting/job-hunt season and discovering a resume PDF / LinkedIn doesn't show *what they actually built*.
4. Asked a mentor or peer for a vouch and had nowhere durable to attach it.

## Personas
- **The Buffalo college builder** — wants to *show what they shipped and have it count*; stalls on: portfolio sites go stale, LinkedIn shows claims not evidence, and the work trail goes cold after each project/event.
- **The voucher / mentor** — wants to validate a builder they actually saw work; stalls on: no on-the-record, low-friction way to attest.
- **The opportunity-holder (recruiter / founder)** — wants real proof of velocity and shipped work; stalls on: claims-based profiles that don't show change over time.

## Value props (outcome-first)
- Turn your projects, links, docs, and commits into a **work-velocity record** you can send — for vouches, mentors, and opportunities.
- It **auto-populates** from your terminal, GitHub, and AI tools (via the `buffalo-projects-mcp` package) — connect once, commits and releases aggregate as milestones, idempotent, no duplicates.
- Show **what changed over time** (launch notes → commits), not a static claim.
- Works **without GitHub** on day one — paste a repo, live URL, doc, resume, screenshot context, or plain description of something shipped.
- Carry **on-the-record validation** from people who saw the work.
- An **agent-readable** record (machine-readable `/b/[handle]/json` + MCP) — your AI co-pilot can read and write your shipped work.

## Objections + rebuttals
| Objection | One-line rebuttal |
|-----------|-------------------|
| "I already have a LinkedIn." | LinkedIn shows claims; this shows the shipped work and how it changed over time — with vouches attached. |
| "I'll just build a portfolio site." | Portfolio sites go stale the day you stop hand-editing; this auto-populates from your terminal, GitHub, and AI tools. |
| "I don't have much to show yet." | Start with one project and one source link; the record grows every time you log work — that's the point. |
| "Do I need GitHub?" | No. Day one works with a pasted repo, URL, doc, resume, screenshot, or plain description. |

## Proof points
<!-- Real numbers/logos/artifacts only. Directional honesty; no inflated multipliers. -->
- Live but pre-outreach — **no hard usage numbers to cite yet** because distribution hasn't started, not because the product isn't built (founder confirmed 2026-06-05). Keep all public claims as capability statements, not metrics.
- Real product capabilities that can be cited honestly: auto-population from terminal/GitHub/AI tools via the `buffalo-projects-mcp` package; idempotent milestone aggregation; a machine-readable `/b/[handle]/json` agent endpoint; on-the-record vouches; GitHub-optional day-one flow.

## Voice sample
<!-- ONE real paragraph the founder wrote (verbatim, from COMPANY-THESIS.md "Core Belief"). /free-tool & /signal-engine mimic this so drafts aren't generic-AI-voice. DO NOT rewrite or polish. -->
> Startup ecosystems lose energy because activity is not captured.
> A student attends an event. A founder meets a mentor. A builder joins a hackathon. A team starts a project. A company posts an opportunity. Then the trail goes cold.

## Current GTM stack (tool -> $/mo)
<!-- Feeds /gtm-stack build-vs-buy. Data layer is commodity; the orchestration seat-tax is the markup. -->
| Tool | $/mo | Job |
|------|------|-----|
| TODO | TODO | Founder has not yet listed paid GTM/enrichment/automation tools. Fill via `/gtm-context update` before running `/gtm-stack`. |
| **Total** | **TODO** | |

## Distribution channels in play
- **Founder LinkedIn / X** (`@buffaloprojects` on X) — the active channel today; founder-led organic posting.
- TODO (not yet active, candidates flagged for later): campus orgs / UB-Buff State-Canisius CS clubs, Luma events (`/events` surface exists), student Discord/GroupMe. Earning a **third-party mention** in any of these is cited ~6.5x more than the own domain — higher GEO leverage than on-page polish once live.
