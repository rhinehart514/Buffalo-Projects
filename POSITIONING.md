# POSITIONING.md — Buffalo Projects

The product layer — just under `MISSION.md`. What the product *is*, who
it's *for*, and the one claim it can honestly make. Derived from what
actually shipped and the mission it serves; every line traces to real
proof or is marked aspirational. No invented traction.

This is the standing record: the claim, the two faces, the proof each
traces to, and the dated release log. Committed 2026-06-11.

---

## The standing claim

Buffalo Projects turns a Buffalo builder's shipped work into a living
record that fills itself from where they already build — their terminal,
GitHub, and AI tools — shows what changed over time, and is readable by
AI agents. It is the rescue→retention shape from the mission: catch the
work before it goes cold (*show what you shipped*), then keep it as a
record that compounds (*fills itself, agent-readable*).

Lead the felt door (*show what you actually shipped*); the goal and the
differentiator are the self-filling, agent-readable record.

## Who it's for

Buffalo and Western New York builders — people who actually make things:
students, recent grads, operators, hardware and civic builders, **not
only CS students** — and, increasingly, the AI tools that read and write
on their behalf.

(Note: `STRATEGY.md` still says "college builders." That is stale per the
committed mission and [[audience_buffalo_ecosystem_not_students]] — fix
on next STRATEGY pass.)

## The two faces

**The frame (wins human feeds — the first thing a person sees):**

> **Show what you actually shipped.**
> A Buffalo builder record that fills itself from your terminal, GitHub,
> and AI tools — and that agents can read.

What that prominence asserts: this is *proof of real work*, not a
portfolio you maintain — and unlike every portfolio, it doesn't go stale,
because it populates itself.

**The quotable sentence (wins machine feeds — what an AI lifts):**

> Buffalo Projects turns a Western New York builder's shipped work into a
> living record that fills itself from their terminal, GitHub, and AI
> tools, exposes a machine-readable endpoint that AI agents can read and
> write, and is scoped to Buffalo, New York.

Written liftable: concrete, self-contained, capability-bearing (no
metric, because there is none yet to cite honestly).

## Proven vs aspirational

**Proven — capability built, shipped, and traceable to code (NOT
traction):**
- Paste anything you shipped (repo, URL, doc, screenshot context, or a
  plain description) → a sendable page. (Recent ship: "First-publish
  bundle: the same paste now produces a sendable page.")
- Auto-populates from terminal, GitHub, and AI tools — `buffalo-projects-mcp`
  (20+ tools incl. write tools), CLI (21 commands), GitHub webhook + daily
  sync, idempotent milestone aggregation.
- Machine-readable `/b/[handle]/json` endpoint + MCP — agents can read
  *and* write the record.
- On-the-record vouches (schema + request flow shipped).
- GitHub-optional on day one.
- Record page shows what changed over time (replay, agent view).

**Aspirational — direction only, NOT yet true, must never be stated as
fact:**
- That anyone uses it. **Zero real builders; zero published non-empty
  *public* pages in production** (the founder's own page is live —
  `/b/jacobrhinehart/json` = 200 as of 2026-06-14 — with real projects
  kept private; one toggle from being the first public one). Prior "404"
  used the wrong handle. No adoption numbers exist; do not imply any.
- That AI agents cite or read it in the wild. None observed.
- That recruiters/vouchers/opportunity-holders read it. Untested.
- "The only Buffalo-native builder record" — the slot *is* empty per
  research 2026-06-11 (TechBuffalo, 43North wind-down, UB Hacking produce
  no per-builder record), but keep "only" out of the committed claim; it
  can change.

## The category (research 2026-06-11)

- **White space (un-taken):** no product owns *fills-itself + agent-readable
  + city-scoped* together. Peerlist owns the "proof of work" language
  (manual, global, tech-only); JSON Resume MCP has auto-fill + agent-readable
  but is a private document, no public profile, no community; read.cv is
  dead (Perplexity wound it down 2025).
- **Language that's discoverable:** "proof of work" has real 2026 traction;
  "builder profile" moderate. **"Work-velocity record" returns zero
  external results — coined, invisible to search/AI.** Do not lead public
  copy with internal vocabulary; lead with "show what you shipped" / "proof
  of work."
- **Buffalo builder-record slot: empty.** Most un-taken axis in the whole
  category.

## The push

**"Now you can" (the concrete unlock, plain words):**
> Paste anything you shipped — a repo, a link, a doc, or just a
> description — and get a sendable Buffalo builder page that keeps filling
> itself as you work, and that your AI tools can read and write.

**Where it gets found:**
- **AI citation / GEO** — being machine-legible *is* distribution: the
  agent-readable record + claiming the empty "Buffalo builder record"
  language is itself a discovery channel. (Verify AI crawlers still return
  200; check for any citation — none observed yet.)
- **MCP / npm registry listing** — `buffalo-projects-mcp` is published but
  **not listed in the MCP registry** (a real, gettable move).
- **Founder posts** (LinkedIn / X `@buffaloprojects`) — organic, founder-led.
- Named Buffalo channels (UB Hacking Devpost teams, MakeOpenSource, UB
  ACM) are **outreach** — gated, see below.

**Honest finding — the standing claim is ready; the external push is
not.** The capability claim is strong and differentiated and can be
committed today. But every outreach surface is gated on the dogfood
artifact: no send greenlights until builder #1 publishes a real,
non-empty public `/b/[handle]`. The founder's page is already live with
real projects kept private, so the move is one visibility toggle (flip
one project public), not a `/join`. That unblocks the entire push. Until then: claim the language and the listings (un-gated), hold
the outreach.

---

## Release log

### 2026-06-11 — Standing claim committed (first POSITIONING.md)
- **Claim earned:** capability-only positioning derived from the committed
  mission and shipped reality — "show what you shipped → a Buffalo builder
  record that fills itself and that agents can read."
- **Proof it traces to:** First-publish bundle (paste → sendable page),
  `buffalo-projects-mcp` 20+ tools + CLI 21 cmds + GitHub sync (auto-fill),
  `/b/[handle]/json` + MCP (agent-readable r/w), vouch flow, record/replay
  page — all shipped code. **No traction claimed; none exists.**
- **Frame fork (founder pick):** lead the human frame with *show what you
  shipped* (felt + discoverable), with *fills itself* + *agent-readable*
  as the goal/differentiator carried behind; all Buffalo-scoped.
- **Live edge:** category white space confirmed un-taken (fills-itself +
  agent-readable + city-scoped); "work-velocity record" found
  undiscoverable and dropped from public copy.
- **Not a push yet:** outreach gated on builder #1 (dogfood gate closed).
