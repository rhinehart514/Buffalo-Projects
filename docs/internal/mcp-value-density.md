# MCP Value Density

Internal ideation memo. This is not a build spec, not launch copy, and not a
commitment to add new surfaces yet.

Date: 2026-05-31

## Decision Frame

Buffalo Projects should make MCP valuable by compressing the work-to-proof loop:

```text
builder activity
-> agent notices what changed
-> agent proposes durable work records
-> builder approves what gets saved
-> public JSON becomes stronger
-> reader gets a clearer Work Velocity Packet
```

The clean distinction is:

- JSON is the artifact: `/b/{handle}/json` is the public, agent-readable Work
  Velocity Packet.
- MCP is the interface: `buffalo-projects-mcp` lets a builder-authorized agent
  inspect local context, draft project/work updates, and save approved work.

The highest-upside version of MCP is not "another integration." It is the
builder's memory and proof assistant. It should make the public page more true,
more current, and more sendable with less dashboard work.

## Current Product Truth

- `apps/mcp` exists as the `buffalo-projects-mcp` stdio package.
- The package already exposes tools for repo scanning, project drafting,
  project density checks, evidence suggestion, work logging, project reads, and
  project writes.
- The package already has prompts for intake, post-hackathon capture,
  recruiter prep, and weekly updates.
- Builder writes require an API key through `BUFFALO_TOKEN` and
  `BUFFALO_BASE_URL`.
- `/b/{handle}/json` now carries a richer Work Velocity Packet with profile,
  agent brief, trust graph, project evidence, public work log, vouches, and
  interface metadata.
- Hosted `/api/mcp` is not the builder-write MCP interface. Keep that
  distinction explicit until the product changes.

## Value Density Principles

Every MCP idea should answer yes to at least one of these:

- Does it reduce dashboard work for the builder?
- Does it make work more sendable to a mentor, recruiter, collaborator, or
  event organizer?
- Does it increase trust by preserving source, timing, evidence, or approval?
- Does it strengthen `/b/{handle}` and `/b/{handle}/json` without creating a
  public browse product?
- Does it work for non-GitHub work: docs, resumes, screenshots, live URLs,
  demos, class projects, and plain descriptions?
- Does it keep the builder in control before anything public changes?

## High-Density MCP Loops

### 1. Work Capture

Goal: turn recent activity into durable work entries before the builder forgets
what happened.

Possible tools:

- `buffalo.capture_recent_work`: inspect repo or supplied context and return
  candidate work entries.
- `buffalo.propose_work_entries`: cluster raw observations into readable work
  entries with source refs and confidence.
- `buffalo.save_work`: already exists; keep it as the approval boundary.

Why it matters:

- The builder gets a compounding work log without manually reconstructing a
  week of activity.
- The public JSON gets fresher, sourced work signals.
- It makes Buffalo Projects feel less like a profile editor and more like a
  living work record.

### 2. Proof Gap Auditor

Goal: tell the builder what makes their current public record weak or
unconvincing.

Possible tools:

- `buffalo.audit_public_packet`: read `/b/{handle}/json` and return the biggest
  missing proof gaps.
- `buffalo.find_unsupported_claims`: flag skills, outcomes, or project claims
  that lack inspectable evidence.
- `buffalo.rank_evidence_gaps`: rank fixes by sendability impact.

Why it matters:

- The product earns trust by naming weak evidence instead of polishing around
  it.
- The builder gets a clear next action: add one link, one screenshot, one
  outcome, or one vouch.
- This can be read-only at first, so it is high value without write risk.

### 3. Sendability Engine

Goal: help a builder decide what to send for a specific audience.

Possible tools:

- `buffalo.prepare_send`: given a recipient context, choose the strongest
  public link and explain why.
- `buffalo.pick_best_project`: rank projects for a mentor, recruiter, grant,
  event organizer, or collaborator.
- `buffalo.preflight_public_link`: check whether the current page is clear,
  current, and evidence-backed enough to send.
- `buffalo.generate_recipient_brief`: create a short note that points to the
  relevant public evidence without exaggerating it.

Why it matters:

- Buffalo Projects becomes useful at the exact moment the builder needs proof.
- It connects the public page to outbound motion without creating a social
  feed or directory.
- It makes JSON valuable to other agents because the packet can explain itself.

### 4. Weekly Work Memory

Goal: make repeat usage feel obvious without adding notifications or social
chrome.

Possible tools:

- `buffalo.weekly_digest`: summarize what changed this week and what should be
  logged.
- `buffalo.detect_stale_projects`: find projects with recent source activity
  but stale public records.
- `buffalo.suggest_next_update`: propose one specific update to approve.

Why it matters:

- The product builds a rhythm around work velocity.
- It helps students who ship unevenly still preserve proof over time.
- It can start as an MCP prompt before becoming a deeper product loop.

### 5. Vouch Intelligence

Goal: make vouches specific to real work instead of generic endorsements.

Possible tools:

- `buffalo.draft_vouch_request`: draft a request tied to one project, one claim,
  and one relationship.
- `buffalo.map_claims_to_vouches`: identify which claims need human validation.
- `buffalo.review_vouch_fit`: check whether a vouch supports a public claim.

Why it matters:

- Vouches become proof of contribution, not social decoration.
- The builder sends better asks because the request references concrete work.
- It preserves the product's trust posture.

### 6. Event Capture

Goal: help builders preserve hackathon, class, club, demo day, and challenge
work while the context is still fresh.

Possible tools:

- `buffalo.capture_event_project`: create an event-context project draft.
- `buffalo.attach_event_context`: record event name, date, teammates, prompt,
  demo, repo, slides, and screenshots.
- `buffalo.request_event_validation`: later, ask an organizer or teammate to
  validate specific claims.

Why it matters:

- Buffalo's college builder wedge has natural event spikes.
- Event work often disappears after the weekend unless captured quickly.
- This can create high-trust records without building an event directory.

## Adjacent Upside

These are bigger opportunities, not current scope.

- Event memory layer: every hackathon or campus event can produce structured
  work records for participants without requiring a public event browse page.
- Course and lab output: students can preserve class projects as work velocity
  without turning Buffalo Projects into an LMS.
- Application prep: agents can turn the Work Velocity Packet into grant,
  fellowship, internship, or accelerator material.
- Mentor OS: a mentor can review the JSON packet and ask better questions
  before a meeting.
- Recruiter evaluation packet: a builder can send a specific, evidence-backed
  readout instead of a generic profile link.
- Builder CRM: the builder can track who they sent proof to and what version of
  the record they saw.
- OSS maintainer packet: contributors can show a sequence of work across repos,
  issues, releases, and docs.
- Ecosystem intelligence: aggregate private/admin understanding of what
  students are actually shipping, without public browse or peer ranking.

## Prioritization

### P0: More Value Without New Surface Area

- Document the Work Velocity Packet shape with one strong example.
- Improve MCP tool descriptions so agents naturally ask for approval before
  writes.
- Add read-only public packet audit behavior before adding more write tools.
- Make `prepare_send` a generated recommendation, not a new UI.
- Tighten README examples around: scan, audit, save approved work, prepare to
  send.

### P1: Builder-Approved Writes

- Add candidate work-entry proposals from repo/source context.
- Add proof gap fixes that can become approved project updates.
- Add vouch request drafting tied to concrete claims.
- Add event capture as a structured draft flow.

### P2: New Distribution And Reader Loops

- Reader-oriented MCP that consumes public JSON packets.
- Opt-in talent or mentor briefs.
- Event organizer validation tools.
- Send history and follow-up memory.

## Not Now

- Public search tools.
- Public directory, feed, follow, reactions, or peer browsing.
- Recruiter browse before the builder-controlled proof loop is strong.
- Auto-publish without explicit builder review.
- Fake validation from event names, schools, orgs, or emails alone.
- New integrations beyond the current product contract.
- A generic "AI portfolio builder" story.

## Strongest Near-Term Bet

The next MCP value layer should be a proof gap and sendability assistant:

```text
read current public packet
-> identify the few gaps that make it weaker
-> suggest the smallest fixes
-> prepare the best link and short recipient note
-> save only builder-approved work updates
```

This keeps MCP high-value now because it improves the thing Buffalo Projects
already owns: a trustworthy, current, sendable record of work velocity.

One-line product truth:

```text
Buffalo MCP turns build activity into sendable proof.
```
