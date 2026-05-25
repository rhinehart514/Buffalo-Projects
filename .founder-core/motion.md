# Motion

**Last updated:** 2026-05-24

## Active branch

Build the proof flywheel. From `.founder-core/frontier.md`.

## Recommended artifact

Primary: Founder's `/b/[founder-handle]` proof page.
Secondary (48h follow-up): After-the-Hackathon Starter Pack.
From `.founder-core/artifacts.md`.

## Build slice

**Today, 2026-05-24:**

1. Founder publishes builder #1 — real `/b/[founder-handle]` for Buffalo Projects' own shipped work. Existing publish flow. No new code. **Time the run.**
2. Log every activation friction point hit during publish — these become the next 5 product PRs.
3. Wire two analytics events: `signed_up`, `first_value_reached` (= `/b/[handle]` published with ≥1 project). 10-min change. Without these, every metric below is guessed.

**Within 48 hours:**

4. Write the After-the-Hackathon Starter Pack — one page, 800–1200 words, embed founder's proof page as the live example. Ship as `/after-the-hackathon` route OR a PDF + tweet, whichever is faster.
5. Wire the dormant `HomeScreen` `showcase` slot — pass the latest published builder from `page.tsx`. The slot already exists in code (`apps/web/app/(public)/_components/HomeScreen.tsx`). 2-hour change once builder #1 exists.

## Cut

- All UI polish. The last 15 commits (`164a8146` through `da4cfdfa`) are polish. More polish is escapism per `gtm/velocity-run.md` diagnosis. Pause until proof level ≥ 2.
- /example page improvements. /example is fictional (Maya Chen) — investing more in fictional proof is a credibility leak. Either replace with builder #1 link or label "reference design."
- Org-side product work (Discover features, contact billing, org dashboards). Premature — zero real builders.
- New routes, new top-level surfaces, new AI agents.
- Cohorts, podsi, week-based semantics, BMC canvas, multi-source ingestion, SMS — all per `CLAUDE.md` deletion rule.
- Devpost-rot grader, Buffalo Shipping Index, and every other artifact in `artifacts.md` not named above.
- Wiring `showcase` slot **before** builder #1 exists (would fabricate proof).

## Manual for now

- Founder writes the After-the-Hackathon Starter Pack by hand. No AI-generated boilerplate that smells like AI-generated boilerplate.
- All outreach to UB Hacking org, Devpost teams, UB ACM — hand-written, one at a time. Not automated. Not templated beyond `gtm/outreach-targets.md`.
- Recruiting builder #2 and #3 — direct DMs, not a campaign.
- Reading replies and deciding follow-ups — founder, not automation.

## Market artifact

The published founder proof page at `https://buffaloprojects.com/b/[founder-handle]`. One sendable link. Visible. Inspectable. Real.

Subordinate: the After-the-Hackathon Starter Pack as the explicit handoff doc for UB Hacking carriers.

## Sell motion

In order of priority. Do not start until builder #1 is live (the velocity-run rule still holds — see `gtm/outreach-targets.md`).

1. **UB Hacking organizing team** (Target 1 in `gtm/outreach-targets.md`). Email + LinkedIn DM. Within 72h of builder #1 going live. First message verbatim from `outreach-targets.md`.
2. **10 UB Hacking 2025 Devpost teams** whose project visibly shipped. Devpost comment or DM. Pick from `https://ub-ai-hackathon.devpost.com/` gallery. Within 7 days.
3. **UB ACM officers**. Email. Offer 20-min session. Within 7 days. First message from `outreach-targets.md` Target 3.

The After-the-Hackathon Starter Pack travels with messages 2 and 3.

## Launch motion

One founder-led post, today, after builder #1 is published. Channel: X (primary), LinkedIn (secondary). Copy direction (not the final copy):

> Built Buffalo Projects. Dogfooded it today — here's my proof page: [URL].
> The product: one sendable link that shows what you shipped, agent-readable, in ~3 minutes. Built for the after-the-demo-day moment.
> Looking for the next 3 Buffalo builders to publish theirs.

No paid amplification. No hashtag spam. One post. Reply to every reply.

## Fallback motion

- **If publish flow breaks today:** ship the founder's page with whatever the flow can produce, label visible parts as "v0" in the footer, and turn the activation bug into part of the launch post: "Just published my own page. Took longer than 3 minutes — here's the bug I found." Public bug-finding is the proof artifact.
- **If GitHub OAuth fails for the founder's own account:** publish with manual milestones / work entries entered by hand. Note in page footer: "GitHub sync degraded — fixing." Do not delay launch waiting on integration fix.
- **If UB Hacking org doesn't reply within 5 days:** send Target 2 (Devpost teams) anyway. The carrier-org channel is preferred but not required for proof flywheel start.
- **If 0 Devpost teams publish within 7 days:** reopen "Devpost-rot grader" from `artifacts.md`. The DM channel may be too narrow; a memorable public artifact might widen it.

## Signal to capture

Primary, in order:

1. **Builder #1 published today** — binary, yes/no, today, 2026-05-24.
2. **Time-to-publish for the founder** — minutes from `/signup` start to live `/b/[handle]`. Validates or kills the "3 minutes" claim.
3. **UB Hacking org reply within 72 hours of #1 going live** — yes/no.
4. **≥1 UB Hacking Devpost team publishes within 7 days** — yes/no, name + URL.
5. **≥1 UB ACM officer replies positively within 7 days** — yes/no, name.

Secondary:

- Activation bugs found during founder publish (list)
- Time-to-first-org-Contact-attempt on /discover (likely zero this cycle — track baseline)
- Public post engagement: replies > likes ratio

Signals are buyer behavior. Likes are not signal.

## Do not build

- New product routes
- New AI agents / agent surfaces
- New API namespaces (especially: no `/api/me/*` — see `CLAUDE.md`)
- More UI polish
- /example page upgrades
- Cohort, pod, week, partner, sponsor, BMC, SMS, multi-source ingestion features
- Auto-DM, auto-Devpost-scraping, or any TOS-violating outreach automation
- Pricing pages, billing flows, paid plans
- The homepage `showcase` slot **before** builder #1 exists

## Degradation contract

If any claim in the launch post or Starter Pack exceeds the current proof level (see `.founder-core/proof.md`), DOWNGRADE the language, do not block the launch. Per `rules/motion-over-guardrails.md`.

## Next primitive

`/proof` — read `.founder-core/motion.md` for the claims being made (the launch post copy, the Starter Pack promises, the "3 minutes" claim), set proof level, gate allowed/blocked language, define compound and kill thresholds.

## History

- 2026-05-24 — Build slice: founder publishes builder #1 today + analytics events + After-the-Hackathon Starter Pack within 48h. Cut: all UI polish, /example investment, org-side product. Sell motion: UB Hacking org → 10 Devpost teams → UB ACM. Five primary signals defined.
