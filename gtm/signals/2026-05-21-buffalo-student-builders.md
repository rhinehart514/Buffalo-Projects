# Signals found — Buffalo college student builders

Date: 2026-05-21
Market: UB student builders who ship (hackathon teams, CS clubs, course shippers) + the
recruiters/mentors who hunt them.
Product served: Buffalo Projects — free agent-readable `/b/[handle]` proof page.
Fanout: 6 researchers — competitors, public datasets, civic/gov, forums, news, adjacent products.

> Ranking filter: this runs against the `gtm/campaigns/ub-hacking-launchroom.md` verdict (FIX-THEN-SHIP)
> and the repo kill rule "no new product surface until 3 real builders." Every signal here
> must become a **distribution artifact or a named channel** — not a feature. Signals that
> pull toward building are pushed to the distraction column.

---

## 1. The UB Hacking project graveyard, made legible    surface: H · reach: H · distraction: L

What it is: Every UB Hacking edition since 2017 has a public, scrapable Devpost gallery.
Fall 2025: 135 projects — top project 12 likes, most at 0–2 likes / 0 comments. Fall 2024:
89 projects, the majority literally "0 0." Devpost's own post-event copy tells builders to
"update your portfolio" and links no tool. Nine years of UB builders, shipped then invisible.

Why it matters: This is the wedge pain, quantified and dated — not claimed. It is the exact
"after the demo day" line the product is built on, with receipts. It is also the n=1 fix the
launch-room demanded: builder #1 and the first 10 outreach targets are *in this gallery*.

Source / proof: https://ub-hacking-fall-2025.devpost.com/project-gallery ·
https://ub-hacking-fall-2024.devpost.com/project-gallery · https://ub-hacking-2021.devpost.com/project-gallery

GTM artifact it becomes: A public "UB Hacking — where the projects went" page. Every project
across every year, each with a decayed/active state (last commit, dead demo link). RatRadar
for hackathon projects: public civic-style data made legible. The published-on-Buffalo ones
get a live `/b/[handle]`; the rest are an empty slot — the dare.

Who it reaches: Every UB Hacking participant (416 in Fall 2025), the UB Hacking org, UB CSE.

48-hour build: Scrape the Devpost galleries (titles, teams, repo links, demo links); render
one read-only page; ping each repo/demo for liveness. No new product surface — a marketing
page fed by a scrape.

Distraction risk: Low. Directly on-thesis; the artifact *is* the outreach list.

---

## 2. GH Archive → Buffalo's most-shipped builders    surface: H · reach: H · distraction: L

What it is: GH Archive on BigQuery (`githubarchive`, free 1 TB/mo) holds every public GitHub
event since 2011. Cross with `bigquery-public-data.github_repos` user `location` (free text)
or `@buffalo.edu` commit emails to rank the most-active Buffalo-area student GitHub accounts.

Why it matters: It names real Buffalo builders *before they've heard of Buffalo Projects* —
a public artifact and a cold-DM target list in one query. This is the canonical RatRadar
move: a public dataset nobody has made legible for this audience.

Source / proof: https://www.gharchive.org/ ·
https://github.com/igrigorik/gharchive.org/blob/master/bigquery/README.md

GTM artifact it becomes: A public "Buffalo Builders Index" — a ranked, refreshing leaderboard
of who shipped most this month in Buffalo. Each named builder is a pre-warmed outreach target;
the page itself is the screenshot-bait.

Who it reaches: Buffalo student builders (named individually) + recruiters who want a
shortlist that doesn't exist anywhere else.

48-hour build: One BigQuery query + a static ranked page. Caveat: `location` is self-reported
free text — coverage is partial, not total. Frame as "builders who shipped publicly," not "all."

Distraction risk: Low. The artifact is a magnet page; building it touches no product surface.

---

## 3. The entry-level collapse — "why now," dated and citable    surface: M · reach: H · distraction: L

What it is: The AI/entry-level-job collapse is now name-brand press, not speculation.
Goldman Sachs: ~25k AI-substituted roles/month, net −16k for under-30 workers (Fortune,
2026-04-06). Three Fortune pieces, one published 6 days ago, plus an MIT economist warning
(2026-05-01). LinkedIn's AI recruiter "Hiring Assistant" went globally available 2025-09-03 —
charter customers reviewed 62% fewer profiles. AI is the first filter now.

Why it matters: This is the timing leverage the launch-room said the launch lacked a "why
this week" for. It makes a proof page non-optional and gives every cold message a hook that
isn't about the product. Directly answers the launch-room's "free, no catch" honesty fix too:
the value is being *found* in a market where being a resume is a death sentence.

Source / proof: https://fortune.com/2026/04/06/ai-tech-displacement-effect-gen-z-16000-jobs-per-month/ ·
https://fortune.com/2026/05/15/ai-entry-level-jobs-higher-education-experience-gap/ ·
https://news.linkedin.com/2025/hiring-assistant-globally-available

GTM artifact it becomes: Not a standalone artifact — it's the outreach hook and the landing
headline. "AI screens you before a human sees you. A proof page is what the screen reads."
Also the opener for a UB career-services partnership conversation (the 2026-05-15 Fortune
op-ed argues colleges must make project work visible — that is the product).

Who it reaches: Every student; every UB career/CSE office; every recruiter.

48-hour build: Rewrite the homepage headline + the three `gtm/outreach-targets.md` openers
around the dated stat. Copy, not code.

Distraction risk: Low. Sharpens existing surfaces; builds nothing.

---

## 4. Devpost open datasets → the UB outreach list    surface: M · reach: H · distraction: L

What it is: Two public scrapes of Devpost — Hugging Face `alvanlii/devpost-hackathon-projects`
(261,940 projects, 6,700+ hackathons, Parquet) and Kaggle `aahuang/devpost-project-data`
(140k+ projects). Both carry team members, descriptions, prizes, links.

Why it matters: Filter for UB / `buffalo.edu` and you have the named, deduplicated outreach
list the launch-room said the campaign needed — without manually trawling galleries. This is
the raw input for `/audience-compressor`.

Source / proof: https://huggingface.co/datasets/alvanlii/devpost-hackathon-projects ·
https://www.kaggle.com/datasets/aahuang/devpost-project-data/data

GTM artifact it becomes: A scored, segmented audience file (feeds `/audience-compressor` →
`/distribution-loop`). Not public-facing — operational fuel.

Who it reaches: Every UB-affiliated hackathon team across all events in the corpus.

48-hour build: Download both, filter UB rows, dedupe against Signal 1's live scrape, score
by "demo link still alive."

Distraction risk: Low. Pure audience prep.

---

## 5. Named Buffalo carriers beyond UB Hacking    surface: M · reach: H · distraction: L–M

What it is: The launch-room flagged the campaign as over-indexed on one carrier (UB Hacking
org). The civic researcher surfaced a full bench of named, on-mission Buffalo channels:
- **TechBuffalo** — grantee of a $12M state Talent Initiative to connect grads to regional
  employers; publishes the stat "50% of WNY tech job postings went unfilled (2022)."
- **43North** — publishes monthly public lists of Buffalo portfolio companies hiring (org-side
  prospects + co-promotion partner).
- **UB CoLab / Blackstone LaunchPad** — 38,000 student engagements, single contact
  `ubcolab@buffalo.edu`.
- **UB CSE Demo Day** — recurring public capstone showcase, no persistent proof artifact.
- **UBLinked** — public registry of 500+ UB clubs, incl. UB ACM, MakeOpenSource, UBNetDef.

Why it matters: Directly fixes launch-room objection #5 (single-carrier coin flip). Each is a
named carrier with a mandate that overlaps the product — warm, not cold.

Source / proof: https://www.techbuffalo.org/state-of-tech/report/ ·
https://43north.org/43north-portfolio-companies-hiring-in-buffalo-april-2026/ ·
https://www.buffalo.edu/entrepreneurship/about.html ·
https://engineering.buffalo.edu/computer-science-engineering/news-and-events/events/cse-demo-days.html ·
https://buffalo.campuslabs.com/engage/organizations

GTM artifact it becomes: An expanded `gtm/outreach-targets.md` — 6+ named carriers with a
specific person and a per-carrier angle, not 1.

Who it reaches: Org/recruiter side (TechBuffalo, 43North) and builder side (CoLab, Demo Day,
UBLinked clubs).

48-hour build: Add the carriers to the outreach plan; find the named contact inside each.

Distraction risk: Low–Medium. Medium only if it sprawls into chasing institutional
partnerships before builder #1 exists — sequence after, per the launch-room.

---

## 6. UB Forge / Atlas — a competitor already on campus    surface: M · reach: M · distraction: M

What it is: UB Forge is a student builder community (weekly "SunSesh" build sessions, Fireside
talks). It runs **Atlas — "a visual gallery of hackathons Forge members have attended."**

Why it matters: Someone at UB is already solving builder visibility — badly. Atlas tracks
*event attendance*, not *shipped proof*: not sendable, not agent-readable, not per-project.
Forge is the thing Atlas is trying to be. It is also a dense, named, on-campus pool of active
builders — the exact ground to recruit builder #1 face-to-face, which the launch-room said is
non-negotiable.

Source / proof: https://www.ubforge.com/

GTM artifact it becomes: Not an artifact — a recruiting ground and a positioning contrast.
Builder #1 candidates are at SunSesh on a known weekday. Positioning line: "Atlas shows where
you went. A proof page shows what you shipped."

Who it reaches: Active UB builders who already self-identify and gather weekly.

48-hour build: Show up to one SunSesh. Recruit builder #1 in person (the launch-room's exact
prescription).

Distraction risk: Medium. Don't spiral into a Forge partnership negotiation or competitive
paranoia — it's a room to walk into, not a deal to close.

---

## 7. MCP registry listing — free surface, but check the agent-readable bet    surface: M · reach: L–M · distraction: M

What it is: The official MCP Registry went live (preview, 2025-09-08); third-party directories
(Glama ~10k servers, MCP.SO, Mastra) aggregate it. No "person/builder/talent" category exists
in any of them. Buffalo's `@buffalo/mcp-server` appears in none.

Why it matters — with a hard caveat: Listing is free and permanent. BUT the adjacent-products
researcher found the agent-readable thesis is **narrower than the product assumes**: llms.txt
is consumed by IDE agents (Cursor, Claude Code) and by people researching a builder *through
Claude* — it is **not** consumed by AI recruiters. Juicebox ($10M ARR) and AmazingHiring
(8,000+ recruiters) read GitHub *natively* and ignore llms.txt entirely. "AI recruiters will
find builders via our llms.txt" is aspirational, not real.

Source / proof: https://blog.modelcontextprotocol.io/posts/2025-09-08-mcp-registry-preview/ ·
https://juicebox.ai/peoplegpt · https://presenc.ai/research/state-of-llms-txt-2026

GTM artifact it becomes: A registry listing (one-time) + an honest re-scoping of the
"agent-readable" homepage claim toward what's true: "a mentor or recruiter researching you
with Claude gets clean structured answers."

Who it reaches: AI/IDE-agent users, Claude-using researchers — a real but small slice.

48-hour build: Submit the MCP server to the official registry + Glama. Rewrite the
agent-readable copy to the honest, narrow claim.

Distraction risk: Medium. The listing is cheap; over-investing in the agent layer as a
*growth engine* is the trap. It is a credibility detail, not a channel.

---

## Distraction column — named, not built

- **Greenhouse MCP server (launched 2026-05-07) / Google A2A `agent-card.json` standard.**
  Real, validating the `.well-known/` direction — but building an ATS or A2A integration now
  is textbook product escapism. 6–12 month watch item. Note the naming-collision risk:
  Buffalo uses `.well-known/buffalo.json`; A2A uses `.well-known/agent-card.json`.
- **Polywork (dead 2025-01) + Read.cv (dead 2025-05) orphaned users.** A real acquisition
  window, but not Buffalo-targetable and not a public artifact. No path — killed.
- **Building a Juicebox / AmazingHiring profile feed.** Possible partnership *later*; building
  a connector now is off-thesis. Distraction.

---

## How these feed the next move

The launch-room verdict (`gtm/campaigns/ub-hacking-launchroom.md`) is FIX-THEN-SHIP. These signals supply
the fixes:
- Signal 1 + 6 → builder #1 is a real UB student, recruited from the Devpost gallery or a
  Forge SunSesh (launch-room objection #1).
- Signal 5 → expands outreach from 1 carrier to 6+ (objection #5).
- Signal 3 → the dated "why now" hook + the honest re-copy of "free" (objections #3, plus
  timing).
- Signal 1 + 2 → the public RatRadar-shaped artifact that gives the launch something that
  *travels*, instead of pure one-to-one cold DMs (objection #5, distributor seat).
- Signal 4 → the scored audience for `/audience-compressor` → `/distribution-loop`.

Recommended next: pick **Signal 1** (UB Hacking graveyard page) as the flagship artifact and
run `/campaign-gate` on the re-sequenced launch. Signal 2 is the V2 artifact once #1 ships.
