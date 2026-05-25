# Proof

**Last updated:** 2026-05-24

## Active motion

Founder publishes builder #1 today + UB Hacking carrier outreach + After-the-Hackathon Starter Pack within 48h. From `.founder-core/motion.md`.

Claims to be gated this cycle:
- "A free proof page for builders"
- "One sendable, agent-readable link"
- "Publish in ~3 minutes"
- "After the demo, after the launch, after it caught"
- "Recruiters and mentors search by what you built"
- Implied: "builders use this," "students publish here," "orgs find builders here"

## Proof level

**0 — no proof.**

The product is shipped in code. Tests pass, build passes, deployment is live at buffaloprojects.com. Zero real builders have published. `/example` is fictional (Maya Chen). `/discover` is empty. The "3 minutes" claim is unverified. The "students who ship publish here" claim has no receipts.

## Evidence

- The publish flow exists end-to-end (signup → GitHub OAuth → `/b/[handle]` publish). Code path verified via Vitest + Playwright suites.
- The domain model is real (`DOMAIN.md`, `@buffalo/schema` Zod source of truth).
- The product is deployed (buffaloprojects.com is live).
- GitHub webhook + polling sync exists (`apps/web/src/services/github*`).
- Density scoring algorithm exists (`@buffalo/density`).
- MCP server + CLI exist for agent-readable consumption (`apps/mcp`, `apps/cli`).
- **Zero real /b/[handle] pages exist.** No human has published.
- **Zero real /discover queries have run.** No org has searched.
- **Zero outreach has ever been sent** (per `gtm/velocity-run.md`).

## Proof gaps

To advance from 0 to 1 (anecdote):

- Founder publishes own page today AND time-to-publish is measured (regardless of result).
- One named carrier (UB Hacking org / ACM officer / Devpost team contact) replies, positively or negatively.

To advance from 1 to 2 (directional signal):

- 3 real builders published, each from a different carrier source.
- At least 1 builder's page has been viewed by a named recruiter or org.

To advance from 2 to 3 (repeated signal):

- 10 real builders published, with at least 1 org Contact via /discover.
- ≥1 carrier (UB Hacking, ACM) has pointed participants at Buffalo Projects in writing.

## Allowed language

At proof level 0:

- "I built Buffalo Projects."
- "Dogfooding it now — here's my own proof page."
- "A free proof page for builders, starting with me."
- "Designed for the after-the-hackathon moment."
- "Looking for the next 3 builders."
- "Agent-readable" (this is a code-verified capability, not a usage claim).
- "MCP + CLI surfaces for AI consumption" (capability claim, gated to actual code).
- "Search builders by shipped work" — capability of /discover, true in code.
- "It took me [N] minutes to publish" — once measured.
- "Made in Buffalo" — true, civic.

## Blocked language (with rewrites)

| Blocked | Rewrite |
|---|---|
| "Students publish here" | "I'm publishing here first — looking for the next 3 builders" |
| "Builders are using Buffalo Projects" | "I'm dogfooding Buffalo Projects" |
| "Recruiters search here" | "Recruiters and mentors can search by shipped work" (capability, not usage) |
| "Trusted by builders" | "Built for builders, starting with me" |
| "Proven" / "Trusted" / "Loved by" | "Tested by me" / "Designed for" |
| "Network of builders" | "The proof-page primitive" |
| "Publish in 3 minutes" (before measurement) | "Designed to publish in a few minutes" — until measured, then quote the actual number |
| "Hundreds of projects" / any count without sources | omit numbers OR cite Buffalo regional counts (UB Hacking 530 hackers — that's THEIR number, not ours) |
| Fictional builder testimonials on /example | label /example explicitly: "Reference design — not a real builder" until builder #1 replaces it |
| "Used by UB Hacking" / "Used by ACM" | "Reaching out to UB Hacking and UB ACM" — until they've actually pointed at the product in writing |

## Primary signal

**Founder publishes builder #1 today, 2026-05-24** — and time-to-publish is recorded.

This is binary and immediate. Either it happens today or the kill rule fires (see below).

## Secondary signals

In order of value:

1. UB Hacking org first reply within 72h of #1 going live (yes/no, sentiment)
2. ≥1 UB Hacking 2025 Devpost team publishes a real `/b/[handle]` within 7 days
3. ≥1 UB ACM officer replies positively to the 20-min session offer within 7 days
4. Time-to-publish for builder #2 (when a non-founder publishes) — validates whether the activation flow generalizes
5. Activation bugs found and filed during founder publish (list)
6. Public launch post: replies > likes ratio (replies are signal; likes are not)

## Compound threshold

**Level 0 → 1 (anecdote):** Founder + 1 other real builder published by 2026-05-31 (7 days).

**Level 1 → 2 (directional signal):** 3 real builders published from 3 different carrier sources by 2026-06-14 (3 weeks). At least 1 builder's page has been viewed by a named org account.

**Level 2 → 3 (repeated signal):** 10 real builders published by 2026-07-12 (~7 weeks). At least 1 org has used /discover to find and Contact a real builder.

When a compound threshold is crossed, `/operate` updates `frontier.md` to reopen the next branch (homepage `showcase` slot → org Discover GTM → Hire-by-shipped-work 1-pager).

## Kill / reframe threshold

**HARD KILL RULE — INHERITED FROM `gtm/velocity-run.md` (2026-05-21):**

> If after 72h zero real builders have published (founder included) and zero named carriers have replied, stop all product work and spend the next session entirely on in-person touch — go to a UB CS space and watch one person publish.

The 72-hour window from the 2026-05-21 velocity-run is **already expired as of 2026-05-24**. The intervening 15 polish commits did not advance proof.

**New 72-hour window starts 2026-05-24 (today) at builder-#1 publish time.**

If by 2026-05-27 EOD:
- Founder has not published builder #1, OR
- Zero outreach has been sent

→ **STOP all product work for 7 days.** Go in person to UB CS space (Davis Hall) and watch one human publish. Bring a laptop. If they cannot publish in person, the activation bug is the only thing to fix.

If by 2026-05-31 (7 days):
- 0 real builders besides founder, AND
- 0 carrier replies

→ **Reframe.** Buffalo Projects is not currently a network. It is a single-builder proof page generator. Either commit to that framing (and target single creators, not hackathon networks), or pivot the surface.

## Risk notes

- **TOS:** Do not scrape Devpost. Manual comments only.
- **No auto-DM:** All outreach hand-written, one at a time.
- **Consent:** Do not name specific UB Hacking students publicly until they've published their own page and consented.
- **Fictional proof:** `/example` (Maya Chen) is a credibility risk. Either replace immediately after #1 lives, or label it as "reference design — not a real builder." Inaction is worse than either choice.
- **Email deliverability:** First send to UB Hacking org should be from a personal address, not a no-reply. Resend is wired but use it only for transactional, not first-touch outreach.
- **Privacy:** Builder pages are public by default per existing UX. Re-verify privacy controls work before pushing volume — one bad surfaced PII incident kills the trust premise.

## Next primitive

`/operate` — read `.founder-core/proof.md` for current proof level (0), allowed/blocked language, primary signal (founder #1 today), and the active kill threshold (new 72h window starts today).

## History

- 2026-05-24 — Set proof level 0. Defined allowed/blocked language with rewrites. Primary signal: founder publishes today. Inherited and reset the 72-hour kill rule from `gtm/velocity-run.md` (the prior window expired without movement). New compound thresholds: 1 by 5/31, 3 by 6/14, 10 by 7/12.
