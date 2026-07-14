# FORWARD.md — what we push forward with

Exported 2026-07-07 from a full orchestrated review (product state, strategy,
"seen" audit, value-prop ideation — nine agents, findings verified in code).
This is the decision record and the ordered next-move list. When an item
ships or a decision lands, update this file; when it drifts from reality,
regenerate it rather than patch around it.

---

## 1. Where the product actually stands (corrects status.md)

The cohort front door is **merged to `main` and code-complete** — status.md's
"no UI front door yet" line is stale. On main today: cohort-intent-first
`/join`, member room + applicant band on `/app`, operator console with
matcher-proposed groups (deterministic, proposes only — a human confirms),
the full API loop (`/api/cohort-apply`, `/api/cohort/me`,
`/api/admin/cohort/*`), and a live cohort waitlist on the landing page.

What stands between this codebase and the first cohort is **not code**:
real applicants (distribution has not started), and one
deploy-and-render-verify pass to confirm the merged front door actually
works in production.

The binding gate is unchanged: **the first cohort runs** — a real Buffalo
cohort of 4–6 meets weekly with a speaker, and a builder says it helped.

## 2. The "seen" audit — the one-paragraph conclusion

The product's visibility problem is not missing features. The plumbing for
being seen is largely built and then **defaulted off, never rendered, or
thrown away**: projects and work entries are born private with no publish
prompt anywhere (the builder page itself is public — so day one is a live,
indexed, *empty* page); a public-builders endpoint and a recruiter search
exist in code but are unrendered/paused; vouchers — real named humans who
just engaged — are captured as free-text and given nothing back (and the
done-screen falsely tells them their vouch is visible when the project is
private); the cohort room shows roommates as name chips and drops their
work; photos uploaded as proof are read for text and discarded; the sparse
record's only monument is a GitHub commit wall, which breaks the
artifact-agnostic promise for every non-code builder.

## 3. The offer and the voice (decided 2026-07-07)

**Offer architecture:** the cohort leads every pitch; the true-today record
capabilities (self-filling via MCP, paste-to-page synthesis, per-source
provenance labels, agent-readable twin) are the **evidence under the lead**
— they make an unrun cohort credible. They are never the headline.

**Flagship sentence (locked):**

> Buffalo Projects puts you in a small cohort of Buffalo builders — matched
> so someone in the room just solved what you're stuck on — with someone
> who's already built it showing up every week. Everything you ship lands
> on a record that fills itself from your tools. Free. Apply.

**Voice rules:** YC form, Buffalo voice. Verbs first, short declaratives,
concrete numbers (4–6, weekly), anti-credentialism ("paste what you built"
is the application), "apply" as the selection word. **Never say
"nonprofit" in product or pitch copy** — "free" carries the value; the tax
status lives on the about page and in funder conversations. Never "the YC
of Buffalo," never Valley vocabulary. Selective about **commitment, not
credentials**. The SF counter-position line ("the room people move to San
Francisco to find — in Buffalo, because the point is that you stay") is a
targeted outreach opener for the leave-or-stay grad, never the site
identity.

**Per-receiver leads:** builder = the flagship sentence. Witness/mentor =
"matter to a Buffalo builder in one afternoon — one thing you saw, attested
in minutes, no account, no recurring call." Civic funder = "as 43North
winds down, fund the ground-up room that catches builders before they
leave." Event/club partner = "your event is credited on everything a
builder ships next" (true today via `/join?ref=`).

## 4. The ordered push-forward list

### Now — before any outreach (small, and safe precisely because there are zero users)
1. **Deploy + render-verify the cohort front door.** Run `/app` as a
   matched member and as the operator against production; founder-gated
   deploy. Everything else assumes this.
2. **The publish moment at claim.** A prompted publish step (not an
   auto-public default — the join flow promises "going public is always
   your call") so what the BECOME reveal just showed is live the second the
   builder claims. Includes flipping the work-entry visibility default or
   prompting for it. This is the floor for "seen."
3. **Voucher copy honesty.** `VouchDoneState` must stop claiming "your
   vouch is on their page" when it isn't. Minutes of work; do it regardless
   of everything else.
4. **Non-code parity.** Sparse-state focal beyond the GitHub wall; join-flow
   photos kept as covers (route through the existing `parseImageArtifact`
   shape); substantive descriptions count as evidence. This is what makes
   "ground-up" true.
5. **Cohort room shows work.** Roommate chips link to records; each
   member's latest public work appears in the room; speaker gets a one-time
   pre-read. Needed for cohort #1 regardless of messaging.
6. **The voice pass.** Apply the locked voice to the five surfaces:
   landing hero (cohort-first order, composer as the application), waitlist
   band, `/join` intent step framed as the application, BECOME→claim ending
   on the offer, applicant band specificity. Strings drafted on request;
   lands together with item 2.

### This week — founder-only, no build dependency
7. **DM the ~10 deployed UB Hacking Devpost teams** (personal, throttled —
   the honest stranger-test of cohort pull past the warm network).
8. **One email to the UB faculty advisors** (Hertz, Hunt, Miller — one yes
   reaches 400+ named ICP students).
9. **Open the organizer-partnership conversation** (UB Hacking / BootSector:
   Buffalo Projects as the persistence layer after their events) so Fall
   compounds.

### Gated on cohort #1 / first public records (do NOT build early — they read as a ghost town at n≈0)
- The "Buffalo is building" public page (endpoint `/api/builders/public`
  already built; rendering it is a founder judgment call — it brushes the
  no-directory ban; chronological presence, never a ranked roster).
- Voucher next-step loop ("you saw their work — leave your own record") and
  the witness judgment-track-record view ("I was early, dated to prove it")
  — the one genuinely new product concept from this cycle.
- A public cohort artifact (member-public facts only, once a real cohort
  has met).
- Cohort pointers on public records/JSON twin (the strategy line "every
  published record advertises the cohort" is currently false in code).

### Open decisions (founder queue)
- **Firewall vs robots.txt contradiction:** robots.txt invites AI crawlers
  to a sitemap of all public builders; infra memory says the firewall 403s
  those crawlers. One is wrong; agent-readability is the only working
  discovery path today. Check the Vercel dashboard.
- Whether the per-receiver leads above become the outreach scripts for
  items 7–8.
- Reactivating discovery search in any form (AGENTS.md treats this as a
  strategy change, not an implementation detail).

### Doc reconciliation (housekeeping)
- Regenerate `status.md` (`/status`) — its "one move" section and
  drift-flag on the cohort front door are stale.
- Fold the voice rules and flagship sentence into `gtm-context.md` /
  `POSITIONING.md` when the voice pass ships, so pitch and product copy
  come from one source.
- Context-file hygiene (flagged by the standing hook): `AGENTS.md` is 408
  lines against a ~150 cap for always-loaded files, and the repo carries
  both a real `CLAUDE.md` and a real `AGENTS.md`. The fix the hook wants:
  make `AGENTS.md` canonical and lean, collapse `CLAUDE.md` to an
  `@AGENTS.md` pointer, and move derivable detail into the topic docs.
  A real restructure of the repo contract — schedule it deliberately, not
  as a side effect of another task.
