# GTM Context
<!-- Written by /gtm-context. Read by every gtm-forge skill. Edit via /gtm-context update. -->
project: Buffalo Projects
updated: 2026-06-12

## ICP
- Segment / size / role: Buffalo / WNY builders who actually ship — anyone producing real work in the region: code, hardware, docs, demos, civic/operator projects, research, and community work. Not limited to students or CS. (Updated 2026-06-12; was "College builders… UB/Buffalo State/Canisius CS." Audience drift resolved per committed MISSION.md / POSITIONING.md.) The outreach wedge is still UB hackathon/campus builders because that's where the named contacts and pre-qualified lists are — but the product and its copy are artifact-agnostic and ecosystem-wide.
- Geography / stage: Buffalo / Western New York. **Live but pre-outreach** — the product is deployed and all core surfaces ship (public page, JSON twin, vouches, MCP, CLI, GitHub OAuth), but founder-led GTM outreach has not started, so there are no real users/usage data yet (founder confirmed 2026-06-05). Builder-led. The launch wedge is the **self-filling work record**, not the broader ecosystem layer. (Note: "work-velocity record" retired from public copy — undiscoverable; stays as internal vocabulary only.)
- **Binding constraint (re-verified 2026-06-14): the dogfood gate is one click from open — not a 404, not a creation task.** The page is LIVE: `buffaloprojects.com/b/jacobrhinehart/json` returns HTTP 200 and server-renders (account "Jacob Rhinehart", track: builder, GitHub `rhinehart514` linked). The public record is empty (`projects: 0`) **only because the founder's real projects exist but are set private** (founder-confirmed 2026-06-14). The prior "HTTP 404" reading in every GTM doc was measuring the wrong handle — `jacob-rhinehart` (hyphen) was never registered, so it could only ever 404. Outreach stays gated on "builder #1 live" (a non-empty public page). **The remaining move is one visibility toggle — flip one real project public — not a 30-minute `/join`.** The "slipped 18 days past the 2026-05-21 kill rule" framing was tracking a wrong-handle 404, not real product state.
- Secondary readers of the artifact: mentors, vouchers, and opportunity-holders (people who can validate or hire a builder) — and increasingly **AI agents** reading a builder's machine-readable record.

## Buying signals (signal beats volume in 2026)
<!-- Observable in-market events. /signal-engine triggers on these. Inferred from the events→builders→projects→opportunity model; confirm/extend. -->
1. Shipped something — pushed commits, released a repo, launched a demo, wrote a doc — and has no good place to show it.
2. Attended/participated in a Buffalo hackathon, event, or campus org and wants the work to outlast the event.
3. Entering recruiting/job-hunt season and discovering a resume PDF / LinkedIn doesn't show *what they actually built*.
4. Asked a mentor or peer for a vouch and had nowhere durable to attach it.

## Personas
- **The Buffalo builder** — wants to *show what they shipped and have it count*; stalls on: portfolio sites go stale, LinkedIn shows claims not evidence, and the work trail goes cold after each project/event. Artifact-agnostic: code, hardware, civic/operator, docs — any real shipped work. (Updated 2026-06-12; was "The Buffalo college builder.")
- **The voucher / mentor** — wants to validate a builder they actually saw work; stalls on: no on-the-record, low-friction way to attest.
- **The opportunity-holder (recruiter / founder)** — wants real proof of velocity and shipped work; stalls on: claims-based profiles that don't show change over time.

## Value props (outcome-first)
<!-- Routing reframe (2026-06-12): the record's job is not just to be sent — it routes the builder to matching Buffalo opportunities (events, grants, programs) from aggregated public supply. Single-player-first; B2B demand side is deferred. -->
- Turn your projects, links, docs, and commits into a **self-filling record** you can send — and that surfaces matching Buffalo opportunities as you ship more.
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
- **Verified named Buffalo channels (researched 2026-06-08, ranked by cost-to-first-real-builder):**
  1. **UB Hacking Fall 2025 Devpost teams** — 416 named, pre-qualified ICP teams; gallery live now at `ub-hacking-fall-2025.devpost.com/project-gallery`. Lowest-friction move: DM/email ~10 teams whose project actually deployed. **No Fall 2026 wait — reachable this week.**
  2. **MakeOpenSource (MOS)** — UB open-source club, Wednesdays 4pm O'Brian Hall Rm 5 (Fall/Spring); Discord at `makeopensource.org/discord` is the always-on bridge between semesters. President Alan Soto, VP Alex McHugh. Exact ICP (builders with repos + AI tools).
  3. **UB ACM Hack Nights** — semester-long build program, `ubacm.org@gmail.com`; dense cohort (~52) that ships over weeks. Target 3 in outreach doc.
- **Highest-leverage contacts:** UB Hacking faculty advisors **Matthew Hertz (mhertz@buffalo.edu), Alan Hunt (ahunt@buffalo.edu), Christian Miller (cwmiller@buffalo.edu)** — one yes unlocks a mention in the post-event email to 400+ participants. Organizer contact: `contact@ubhacking.com`.
- **Secondary / later:** UB Forge (Amaan Sheikh, `contactubforge@gmail.com`), UB CSE Demo Day (Fall 2026 / December, capstone seniors), WNY48, Buffalo Open Coffee Club (Tuesdays, Seneca One — voucher/mentor channel, not student acquisition). Buffalo State / Canisius / Daemen have no comparable digital builder surface — wait until UB proof pages validate the model. Sourced channel/event data: `gtm/local-events-directory.csv` (compiled into `src/data/buffalo-events.ts`).
- Earning a **third-party mention** in any of these is cited ~6.5x more than the own domain — higher GEO leverage than on-page polish once live.
