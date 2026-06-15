# Page Craft Ledger

Every page in the product, documented as a working instrument for making
the individual showcase **undeniable** — page by page, by hand.

Started 2026-06-15. Owner: Jacob (taste). This file: the map and the
levers, not the verdict.

**Continuously updated, not hard-scoped.** This is a living document. The
loose surface-by-surface *status tracker* is `TASK.md` §4 (the canonical
walk). This ledger is the **deep per-page instrument** — the craft levers
and the exact Mobbin pulls — and entries are deepened **just-in-time** when
a surface is actually worked, not pre-specced for all 27. The three below
are the proven pattern; the rest start as a row in the inventory and a loose
line in `TASK.md` §4 until their turn comes.

---

## What this is, and what it is not

This is **not** an AI audit. The taste call on each page — is it good, is
it undeniable, ship it or redo it — is the founder's, made by looking at
the rendered page. An AI is not the right judge of that right now.

What this document does instead:

1. **Names every page** and what job it does under the re-centered mission.
2. For each, lists the **craft levers** — the specific axes that could move
   it toward undeniable. A menu to choose from, not a prescription.
3. For each, gives a **concrete Mobbin MCP pull plan** — the exact
   `search_flows` / `search_screens` queries to run and the reference class
   to compare against, so grounding a page in shipped reality is one step,
   not a blank search box.
4. Leaves a **Decision** slot per page for the founder to fill as he walks
   the product.

The loop per page is: read the entry → run the Mobbin pulls → open the
live page next to the references → decide. The AI maintains the map and
the pull plans; the human makes the call.

## The north star this serves (re-centered 2026-06-15)

The enemy is **invisibility**: people build real things daily and the work
isn't seen; events happen and die. The product's job is to make a builder's
work **seen** and to make them feel **part of a visible Buffalo builder
culture** — showcase + belonging, not job-routing. Opportunity is
downstream and optional, never the pitch.

The moat is **craft** — how the product *feels* — not feature count. So
every showcase-spine page is held to one bar: **could a builder screenshot
this and feel proud to send it, and would a stranger believe this person
ships?** Undeniable means a stranger can't dismiss it and the owner can't
wait to share it.

Guardrail: **belonging is earned by shipped work, never by engagement.**
No follower/like/vanity mechanics. Every signal traces to a real artifact.

Method floor for every entry: `~/.agents/global/DESIGN.md` (the
anti-generic gate, the craft + accessibility floors) and the `/design`
Audit verdict in the design skill. This ledger aims those at each page; it
does not restate them.

---

## Per-page template

Each page entry uses exactly these fields:

- **Route / file** — the URL and the source file.
- **Tier** — showcase spine · account/entry · public-info/agent · GTM/internal/utility.
- **Carries the mission?** — does it do showcase/belonging work, or is it plumbing that just has to not break the feeling.
- **Job** — one line: what this page is *for* under the re-centered mission.
- **Current state** — a neutral, code-grounded description of what's there now. Not a verdict.
- **Levers — how it could be different** — the craft axes that could move it toward undeniable. Options, not orders.
- **Mobbin MCP plan** — the exact pulls to run (`search_flows` / `search_screens`, platform, queries) and the reference class to comp against, with what each pull should prove *for this page*.
- **Decision (Jacob)** — left blank; filled by hand after looking.

---

## Full page inventory (27 routes)

Status: ☐ not yet documented · ◑ exemplar written below · ☑ documented + decided.

### Tier 1 — Showcase spine (carries "seen + belong" directly)

| Route | File | Status |
|---|---|---|
| `/` (landing) | `(public)/page.tsx` → `_components/HomeScreen.tsx` | ◑ |
| `/join` (the wow) | `(auth)/join/page.tsx` | ◑ |
| `/design/synthesis` (prototype of `/join`'s reveal) | `(public)/design/synthesis/page.tsx` | ☐ |
| `/b/[handle]` (public record) | `(public)/b/[handle]/page.tsx` | ◑ |
| `/b/[handle]/[project]` (public project) | `(public)/b/[handle]/[project]/page.tsx` | ☐ |
| `/app` (workspace hub) | `(authenticated)/app/page.tsx` | ☐ |
| `/app/[projectId]` (project workspace) | `(authenticated)/app/[projectId]/page.tsx` | ☐ |
| `/app/projects/new` | `(authenticated)/app/projects/new/page.tsx` | ☐ |
| `/app/settings` | `(authenticated)/app/settings/page.tsx` | ☐ |
| `/app/opportunities` (demoted) | `(authenticated)/app/opportunities/page.tsx` | ☐ |

### Tier 2 — Account / entry plumbing

| Route | File | Status |
|---|---|---|
| `/signup` | `(auth)/signup/page.tsx` | ☐ |
| `/signin` | `(auth)/signin/page.tsx` | ☐ |
| `/linkedin-complete` | `(auth)/linkedin-complete/page.tsx` | ☐ |
| `/cli/login` | `cli/login/page.tsx` | ☐ |
| `/unlock` | `unlock/page.tsx` | ☐ |
| `/invite/[token]` | `(public)/invite/[token]/page.tsx` | ☐ |
| `/vouch/[token]` | `(public)/vouch/[token]/page.tsx` | ☐ |

### Tier 3 — Public info / agent-facing

| Route | File | Status |
|---|---|---|
| `/agents` | `(public)/agents/page.tsx` | ☐ |
| `/developers` | `(public)/developers/page.tsx` | ☐ |
| `/mentors` | `(public)/mentors/page.tsx` | ☐ |
| `/legal/privacy` | `(public)/legal/privacy/page.tsx` | ☐ |
| `/legal/terms` | `(public)/legal/terms/page.tsx` | ☐ |

### Tier 4 — GTM / internal / utility

| Route | File | Status |
|---|---|---|
| `/events` | `(gtm)/events/page.tsx` | ☐ |
| `/targets` | `(gtm)/targets/page.tsx` | ☐ |
| `/admin` | `(authenticated)/admin/page.tsx` | ☐ |
| `/design` (design reference) | `(public)/design/page.tsx` | ☐ |
| `/offline` | `offline/page.tsx` | ☐ |

---

## Worked exemplars

These three prove the template. The rest get the same treatment once the
shape is confirmed.

---

### `/b/[handle]` — the public record · **the undeniable surface itself**

- **Route / file:** `/b/[handle]` · `apps/web/app/(public)/b/[handle]/page.tsx` (wall in `components/RecordBento.tsx`)
- **Tier:** Showcase spine
- **Carries the mission?** Yes — maximally. This is the page a builder sends. If any page must be undeniable, it is this one. Everything else exists to fill it and lead to it.
- **Job:** Make a stranger believe, in three seconds, that this person ships real work — and make the owner proud to send the link.
- **Current state:** A curated **bento wall** of data-gated tiles — identity, one featured project, about, cadence, skills, a vouch, the agent-readable twin, links, and the rest of the work. Curation tiers pick the lead tile (`curateProjects`); sparse records render a smaller honest wall (no filler). An `AgentViewShell` toggle swaps in the rendered JSON twin. Below: a `BuildingToward` forward band (only if a live match exists), a `ProofActionBar`, and the `OwnerToolbar`. Missing handle returns a real HTTP 404.
- **Levers — how it could be different:**
  - *Second-3 hierarchy.* What the eye hits first — does identity + best work dominate, or do equal-weight tiles read as a dashboard? Undeniable records lead with the single strongest proof, not a grid of equals.
  - *The featured tile as a hero, not a card.* The lead project could carry real visual weight (scale, image, motion-on-reveal) instead of sitting as one tile among many. This is the page's one rare-frequency moment — a stranger sees it once.
  - *Belonging signal.* Nothing on the page currently says "part of Buffalo's builder culture." A quiet, work-grounded membership marker (not a badge farm) could convert a résumé into a membership card.
  - *Cadence as the alive-proof.* The cadence tile is where "this person is actively shipping" lives — it's the anti-portfolio signal. Worth deciding if it's prominent enough.
  - *Empty/sparse dignity.* A one-project record must still feel intentional, not unfinished. The honest-wall behavior is right; the question is whether sparse reads as *early* (good) or *empty* (fatal).
- **Mobbin MCP plan:**
  - `search_flows` platform Web: `"profile"`, `"developer profile"`, `"portfolio"` — pull how shipped products lead a personal page (what's tile #1, how identity sits above proof). Comp: what leads, and whether work or chrome wins the top.
  - `search_screens` platform Web: `"profile header"`, `"stats"`, `"activity graph"` — for the identity band + cadence tile specifically.
  - Reference class to comp against: GitHub profile (cadence/contribution as proof-of-alive), Linear/Vercel member pages (calm density), and the Mobbin **Motion** sites filter *for the featured-tile hero only* (the one place bold reveal earns its cost — see the motion conversation). Each pull answers: where is *this* record worse than the shipped bar, on this exact element.
- **Decision (Jacob):** _____

---

### `/` — the landing · **the rescue hook**

- **Route / file:** `/` · `apps/web/app/(public)/page.tsx` → `_components/HomeScreen.tsx`
- **Tier:** Showcase spine
- **Carries the mission?** Yes — it's the first impression and the front door. Seen once; allowed to be bold.
- **Job:** In one screen, make a Buffalo builder feel "this is where my work gets seen" and start a record in one move.
- **Current state:** Ambient brand field (`TheField`, low intensity) behind an oversized headline — *"What are you building in Buffalo?"* — with a subhead that already frames the outcome as *"the page you send to get seen by Buffalo's builders, mentors, and the people who can pull you into what's next."* Below: the `LandingComposer` (stack a repo/link/sentence as typed chips, no network), whose "Continue" hands the raw stack to `/join` via a `VT_RECORD` shared-element morph. A real-proof strip shows Buffalo Projects' own shipped work, rendering only when non-empty.
- **Levers — how it could be different:**
  - *The composer's felt payoff.* Right now it stacks chips, then hands off. The moment of "watch it become something" lives at `/join`. Question: does the landing promise enough of that magic, or does it read as just another input box?
  - *Motion budget.* This is a rare-frequency, seen-once surface — the one place the Mobbin-Motion register is justified. `TheField` is ambient; the headline and composer entrance could carry more deliberate motion without violating the calm-on-return law (this page isn't a return surface).
  - *Belonging, present from second one.* The subhead names being seen by Buffalo's builders — could the real-proof strip do more to show a *living scene* (the collective signal), even minimally, so a visitor feels FOMO before they type.
  - *The brand question as identity.* "What are you building in Buffalo?" is strong and ownable. Lever: how hard the type/scale/motion commits to it as the brand moment.
- **Mobbin MCP plan:**
  - `search_flows` platform Web: `"onboarding"`, `"sign up"`, `"get started"` — for the input-to-payoff moment; comp where the best landings put the first felt reward.
  - `search_screens` platform Web: `"landing hero"`, `"hero input"` — for headline scale + the single-input front door.
  - Reference class: the Mobbin **Motion** sites filter (the bold seen-once register we discussed), plus Linear/Vercel landing for restraint-with-weight. Each pull answers: is our hero as committed, and does our one move pay off as fast.
- **Decision (Jacob):** _____

---

### `/join` — the activation surface · **the wow**

- **Route / file:** `/join` · `apps/web/app/(auth)/join/page.tsx`. Its motion/reveal is prototyped at `/design/synthesis` (`(public)/design/synthesis/page.tsx`) — treat that as the lab, `/join` as the shipped surface. _(Verify both on fill — entry written from TASK.md §4 + the committed spec, not yet re-read.)_
- **Tier:** Showcase spine
- **Carries the mission?** Yes — this is the single highest-leverage emotional moment: someone dumps their work and watches it become an identity. Seen once, at the peak. Per TASK.md §4 this is "the wow (paste → synthesize → reveal → curate → claim)" and the highest-value surface after the landing; the parked **mentors** concept folds in here.
- **Job:** Turn a pile of pasted sources into a felt "that's *me*, and it's real" — the moment that earns the signup and seeds belonging.
- **Current state:** _To be grounded on fill_ — the committed direction (TASK.md §4 + REDESIGN-VISUAL / build-synthesis memory) is: paste/dump → watch it synthesize live → through-line + 3 stats that flip to true value (never count up) → identity reveal → curate → claim. Confirm what's actually rendered at `/join` before writing levers.
- **Levers — how it could be different (provisional, pending re-read):**
  - *The reveal as the product's best 5 seconds.* This is where a Mobbin-Motion-tier budget belongs. The assembly and the identity reveal should feel like the best thing in that filter — because here, craft *is* the moat being built.
  - *Stats that mean something.* The flip-to-true-value (not counting up) is the anti-vanity move — it must read as proof, not a number go brrr.
  - *From "my work" to "my place."* The reveal could land not just on identity but on belonging — you're now visibly one of Buffalo's builders.
- **Mobbin MCP plan:**
  - `search_flows` platform Web: `"ai generation"`, `"processing"`, `"results"` — for the live-assembly and reveal beat; comp how AI products stage "watch it think → here's the result."
  - `search_screens` platform Web: `"loading"`, `"generating"`, `"reveal"`.
  - Reference class: the Mobbin **Motion** filter (the reveal as showpiece), plus AI-product reveal moments (e.g. Granola-class). Each pull answers: does our reveal earn a "whoa," and does it feel real rather than decorative.
- **Decision (Jacob):** _____

---

## Next

Once the template is confirmed, fill the remaining 24 entries in tier
order (rest of spine first). Each gets job · current state · levers ·
Mobbin pull plan · decision slot. The founder walks the product page by
page; this ledger is the instrument he carries.
