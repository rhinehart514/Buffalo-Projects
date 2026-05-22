# launch-room: UB Hacking GTM run — 3 rounds

Date: 2026-05-21
Launch debated: Founder publishes builder #1 (own `/b/[handle]` proof page), then sends it
to the UB Hacking network (org, 10 Devpost teams, UB ACM) per `gtm/outreach-targets.md`.

## VERDICT: FIX-THEN-SHIP

Four of five seats independently converged on the same structural fault from four different
incentives — the room worked. The founder conceded it.

## Ranked objections

1. **[buyer / distributor / skeptic] The outreach example is the founder's own page.**
   The founder is not the ICP; their page is a product page, not a hackathon build. It
   fails the mirror test ("not for me"), so it does not convert and does not travel.
   → fix: builder #1 is a real UB Hacking 2025 student/team, recruited in person, published
   with consent. The founder still dogfoods the flow — but the page that gets *sent* is a
   student's. This is the objection that decides the verdict.

2. **[operator] The activation flow has never been walked once.** `/signup → GitHub →
   publish` is untested; the plan starts the 72h clock the same day as the first
   walkthrough. Single point of failure: every template hardcodes `[founder proof page URL]`.
   → fix: dry-run the full flow the day before, throwaway pass, permission to find it
   broken. The 72h clock starts only when a live student URL is pasted into the templates.

3. **[skeptic / buyer] "Free, no catch" hides the model.** Revenue is a billable org
   Contact — orgs pay to reach builders. Builders are the inventory. Priya: "just say it,
   that's a feature for me — hiding it makes the catch sound worse."
   → fix: "Free for builders, always. Orgs pay to reach you — you control who contacts you."

4. **[operator / skeptic] No activation events wired — the launch is unobservable.**
   `signed_up` / `first_value_reached` don't exist, so a stalled signup can't be told from
   a slow one and the kill rule can't trigger. Kill rule also ambiguous on whether the
   founder counts as a builder.
   → fix: wire both events before sending; the founder does NOT count toward the builder
   count in the kill rule.

5. **[distributor] No travel mechanism.** Proof page is a one-to-one send artifact; 10 cold
   Devpost DMs dead-end; `/discover` is empty so nothing chains; the homepage showcase is a
   destination nobody is routed to.
   → fix: lead with the UB Hacking org carrier (the one lever with a 530× multiplier);
   reframe the artifact as a peer dare — "your teammate from [hackathon] already did this,
   here's theirs — where's yours?" Accept this is a cold-start; the referral chain is built
   from consenting real first builders, not bolted on later.

6. **[buyer] "Proof page" doesn't communicate in 3 seconds.**
   → fix: "a page recruiters can read instead of your dead Devpost."

## Strongest case for shipping (founder seat)

The product is overbuilt and has never met one real user. This launch costs zero build
time. The dogfood run is itself the test of the unverified "3 minutes" claim — waiting
buries that activation bug, shipping surfaces it. Ship Friday, not into a wall.

## The objection that decides it

The example in every outreach template is the founder's own page, and the founder is not
the ICP. n=1 of the wrong shape is a mirror, not proof. Replace builder #1 with a real
UB-student page — recruited in person — before any message sends.

---

## Transcript

### Round 1

**FOUNDER** — Bet: publish the founder's own real `/b/[handle]` page this week and send it
to UB Hacking; 530 students with rotting Devpost pages become builder #1..N. Ship now —
hackathon pain is fresh and decays weekly. The whole product already exists; zero build
time. The homepage showcase slot renders nothing until one real builder exists — first user
fixes the homepage. Conceded: the 3-minute claim is unverified; dogfooding surfaces the
bug, waiting buries it.

**BUYER (Priya, UB junior CS)** — Reads the cold DM as "another portfolio tool" — already
has GitHub, LinkedIn, Devpost, an abandoned personal site. "Proof page" does no work in 3
seconds. Clicks the example: it's the founder's page — circular, models nothing for a
junior with one messy half-finished hackathon project. Tab closes because "the example
isn't for me."

**SKEPTIC** — Weakest claim that breaks: "free, no catch." Revenue is a billable org
Contact — builders are inventory sold to recruiters. n=1 is the wrong shape: founder isn't
a UB student. "3 minutes" untested, no activation events wired, so failure is unmeasurable.
Kill rule ambiguous — if the founder counts as a builder, 72h/0-builders never triggers.

**OPERATOR** — Breaks at step one: `/signup → connect GitHub → publish` never dogfooded.
If publish breaks mid-flow there is no page to send and every message sits unsent with the
72h clock running. Single point of failure: every template contains `[founder proof page
URL]`. A blank page with a handle and avatar is a profile, not proof. Kill-rule fallback
"go to a UB CS space" names no person, no place, no scheduled visit.

**DISTRIBUTOR** — No travel mechanism. Proof page is a one-to-one send artifact — recruiters
don't forward it. Founder's page fails the mirror test. 10 Devpost DMs = 10 dead-end
conversations; `/discover` empty so nothing chains. The only real distribution lever is the
UB Hacking org dropping a publish link in their post-event email — one cold ask, one
carrier, a coin flip with a 530× multiplier.

### Rounds 2–3

**FOUNDER** — Conceded all three structural hits. (a) Founder's page is the wrong example —
builder #1 should be a real UB Hacking student project, published with consent; founder
dogfoods the flow but sends a student's page. (b) "Free, no catch" is dishonest — name the
org-pays model. (c) Launch breaks if publish fails — dogfood end-to-end first, no message
sends until a real student page renders. Verdict: SHIP WITH FIXES this week. Smallest set:
dogfood publish; publish a real student as builder #1; rewrite the "free" line; wire
`signed_up` + `first_value_reached` (founder doesn't count); lead with the UB Hacking org
ask. Ship Friday.

**BUYER (Priya)** — "First user fixes the homepage" means I do unpaid QA to populate your
showcase — no. Don't care that recruiters pay you; I *want* to be findable. Do care that
"free, no catch" hides it — just say "recruiters pay to contact builders," that's a
feature. Would never forward it cold — but would show it to my three hackathon teammates
the night I publish, IF it reframes "won nothing" into a real shipped thing. One change
flips me: the example link must be a student's page, not the founder's. Also kill "proof
page" → "a page recruiters can read instead of your dead Devpost." Do both and I'll spend 3
minutes.

**SKEPTIC** — Operator's bug is survivable (found in 30 min, fixed before send).
Distributor's single-carrier coin flip is survivable (a lost cold ask is a Tuesday). The
real killer is the buyer's objection — and the founder's "first user fixes the homepage"
line is the tell: the launch's stated benefit is that a builder makes the *product's*
homepage stop lying. Value flows the wrong way. The "wrong example" is NOT fixable in an
afternoon — a real UB student page requires a real UB student to publish, which is the
thing the launch is trying to cause. Binary: if the founder's page is not replaced with a
real UB-student page before sending, do not ship.

**OPERATOR** — "Publish today, time it, log bugs" is the wrong sequence — it puts the launch
clock on the same day as the first walkthrough. Dogfood is a dry run, not the launch; run
it the day before. Skeptic is right: with no events wired the launch is unobservable —
flying with no instruments. Verdict: FIX-THEN-SHIP. Pre-flight checklist (each step a gate):
1. Wire `signed_up` + `first_value_reached`. 2. Founder does the full dry run, timed,
screenshot every step. 3. Confirm `/b/[handle]` renders real projects + milestones, not a
bare profile. 4. Open the URL incognito — public, fast, clean, no auth wall. 5. Fix any
blocker; re-run from 2. 6. Only now paste the live URL into templates; send Target 1 (UB
Hacking org). 7. Name the in-person fallback — specific space, person, calendar slot.
The 72h clock starts at step 6.

**DISTRIBUTOR** — The example IS the unit that travels. A real UB student's page is
forwardable because it's a dare: "you did the same hackathon — where's yours?" Peer
pressure is the only word-of-mouth engine students run on. The homepage showcase fixes
nothing for travel — a showcase is a destination nobody is routed to. The one change: don't
publish the founder — recruit one real UB Hacking 2025 team in person, publish them as
builder #1. Then outreach becomes "your teammate already did this — [real student URL]" and
the Devpost DMs chain. Verdict: FIX-THEN-SHIP. Travel doesn't bolt on — it's designed into
who builder #1 is.

---

## Next step

FIX-THEN-SHIP routes back to the campaign, not forward. Re-sequence `gtm/velocity-run.md`
and `gtm/outreach-targets.md` around objections 1–6, then re-run `/campaign-gate` before
sending.
