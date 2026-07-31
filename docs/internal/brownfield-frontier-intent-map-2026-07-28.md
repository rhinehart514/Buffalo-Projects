# Buffalo Projects: brownfield frontier intent map

Status: exploratory product strategy, not an implementation decision  
Date: 2026-07-28

This document takes one operating fact as authoritative:

> The makerspace behind 469 Franklin and the Buffalo Projects cohorts are one
> communal product system.

469 is not a separate event funnel, coworking benefit, or pre-cohort waiting
room. It is where a cohort becomes real: members bring live work, use shared
tools, cross project boundaries, pull in bounded outside help, and leave with
new capability, relationships, and changed work.

The frontier opportunity is not to put a conventional cohort app around that
room, nor to turn Buffalo Projects into something a builder can complete inside
an agent. The opportunity is to make the human room unusually prepared,
responsive, and cumulative while keeping the software subordinate.

## Mission and vision boundary

The durable mission remains:

> Help Buffalo and WNY builders—especially recent grads—learn new skills and
> actually build, together.

The clearest version of the vision is:

> Buffalo Projects becomes Buffalo's ground-up middle ground for builders: the
> dependable place between working alone and entering an institution, between
> a loose meetup and a formal accelerator, and between AI assistance and the
> human relationships, judgment, equipment, opportunity, and belonging that
> software cannot provide.

It is a community a builder participates in, not software they merely use.
Its essential product is a recurring working room of real people with a
physical home at 469. The project gives the room something consequential to
act on. The record preserves what the member leaves with.

This creates a hard product test:

> If a builder can receive the complete value alone inside ChatGPT, Codex, or
> another agent, it is not the center of Buffalo Projects.

AI can reduce the tax around community:

- understand an artifact before people meet;
- help the operator prepare a useful room;
- find a likely reciprocal edge for human confirmation;
- check that people, files, materials, and access are ready;
- carry a decision or artifact delta out of the room;
- preserve a method the community already proved.

AI must not replace:

- the experience of building beside other Buffalo builders;
- the obligation and generosity created by repeated participation;
- a person teaching through the member's real work;
- human taste, trust, responsibility, permission, or redirection;
- physical making and access at 469;
- the relationships that give someone a reason to keep building here;
- the community's choice of what it wants to become capable of doing.

### What the Buffalo middle ground is

“Middle ground” is not a softer accelerator or a more organized meetup. It is
the missing layer where a builder can be unfinished, ambitious, and useful to
other people at the same time.

| On one side | Buffalo Projects | On the other side |
| --- | --- | --- |
| building alone, often with AI | repeated human working room | school, bootcamp, or formal instruction |
| loose meetup and chance networking | project-grounded belonging | accelerator, incubator, or selective program |
| generic coworking | reciprocal work on live projects | agency, consultancy, or hired execution |
| online advice and content | local judgment, teaching, tools, and follow-through | institutional appointment or bureaucracy |
| a one-off event | continuity and relationships across weeks | permanent professional association |
| private unfinished work | safe communal participation | public portfolio performance |

Buffalo Projects wins when someone can say:

> “I have people and a place in Buffalo where I can bring unfinished work,
> learn what I need next, help somebody else, and keep going.”

That is the felt product. Faster intake, context preparation, matching,
automation, MCP, and skills only matter if they make that sentence more true.

### Strategy reconciliation this correction requires

The authoritative mission already makes the room the product center. The
current `POSITIONING.md`, `STRATEGY.md`, and `structure.md` also say Project
Drop should lead the product experience and that a cohort is only one possible
intervention. Read too literally, that can pull the product back toward a
self-serve AI workflow.

The coherent interpretation should be:

- **The cohort promise and Buffalo community lead.**
- **Project Drop is project intake, preparation, and immediate care inside
  that communal promise.** It can help one person, but should not become a
  complete standalone AI product with a community upsell.
- **469 is the physical home and operating advantage of the cohorts**, not a
  separate makerspace offer.
- **The record is continuity and proof**, not the reason to join.
- **Skills, MCP, and integrations are backstage leverage or community outputs**,
  not a competing product identity or primary distribution thesis.

The authority files should be reconciled to this interpretation before a
public onboarding or agent release is chosen.

## The product call

Build Buffalo's **communal working middle ground**, with frontier technology
quietly making the community better at acting on live work.

A Buffalo Projects cohort should progressively become able to:

1. welcome a builder into a real Buffalo room where their work matters;
2. help them learn through making beside people who can respond;
3. identify the edges where a person, place, machine, material, decision, or
   opportunity can change the work;
4. compose each 469 session around reciprocal interventions rather than a
   generic agenda;
5. build durable relationships and mutual responsibility across sessions;
6. preserve what changed, who contributed, and what the room learned;
7. let repeated communal methods help the next project without reducing the
   community to a software service.

The shorthand is:

```text
BUILDER brings live work
→ COHORT gives the work people, rhythm, and belonging
→ 469 FRANKLIN concentrates trust, tools, teaching, and action
→ BUILDER learns and the artifact changes
→ RECORD preserves the member's result
→ COMMUNITY carries the relationship and repeated method forward
→ the next cohort begins more capable
```

## What “frontier” means here: invisible leverage

Frontier does not mean adding a chatbot, making the agent the front door, or
generating a better summary.
Multimodal models, low-latency voice, tool-using agents, skills, MCP, durable
tasks, and cross-application connectors make more ambitious behavior possible
today:

- models can inspect text, images, audio, files, PDFs, repositories, and web
  surfaces rather than relying on a builder's self-description;
- agents can help a member prepare inside existing code, design, document,
  calendar, and communication environments before they join the room;
- an MCP server can expose live community resources and actions, request
  structured clarification, and keep sensitive authorization in a separate
  browser flow;
- skills can preserve a repeatable communal method after people have proved it;
- plugins can distribute those community-made methods or a lightweight
  companion, but they are not the Buffalo Projects product itself;
- realtime multimodal interaction can support an opt-in, voice-first physical
  work session without turning the makerspace into a dashboard.

Current enabling references:

- [OpenAI plugins](https://developers.openai.com/plugins/) combine reusable
  skills, MCP-backed services, and optional UI.
- [OpenAI skills](https://learn.chatgpt.com/docs/build-skills) use progressive
  disclosure and can include scripts, references, and assets.
- [MCP elicitation](https://modelcontextprotocol.io/specification/2025-11-25/client/elicitation)
  supports reviewable structured input and separate URL flows for sensitive
  actions.
- [MCP sampling](https://modelcontextprotocol.io/specification/2025-11-25/client/sampling)
  can let a server request model work, including tool use, through the member's
  client with human review.
- [MCP tasks](https://modelcontextprotocol.io/specification/2025-11-25/basic/utilities/tasks)
  can represent deferred work, but remain experimental and should not own core
  product state yet.
- [OpenAI Realtime](https://platform.openai.com/docs/api-reference/realtime)
  supports low-latency speech plus text, image, and audio inputs.

Compatibility is not the moat, and Buffalo Projects should not compete with AI
software on model quality, automation breadth, or agent distribution. The
hard-to-copy asset is a trusted local group whose relationships, current
projects, reciprocal capacity, physical resources, repeated methods, and
confirmed outcomes improve together.

## The more ambitious intent architecture

These are not navigation labels. They are the situations in which a member,
helper, operator, or partner would pull Buffalo Projects into their work.

| Intent | User language | Successful consequence |
| --- | --- | --- |
| 1. Be understood | “See what I am actually making without making me pitch it again.” | The room starts from grounded project truth. |
| 2. Find the live edge | “Tell me what is really preventing the next meaningful change.” | One editable edge replaces a cloud of advice. |
| 3. Belong through work | “Put me with people where both my project and my contribution matter.” | Every member has a credible give and receive edge. |
| 4. Arrive ready | “Make sure I can walk into 469 and start, not orient.” | People, materials, permissions, files, and decisions are ready. |
| 5. Invoke the right intervention | “Get the exact human, tool, place, or opportunity this edge needs.” | The smallest sufficient intervention happens. |
| 6. Help without joining a platform | “Let me contribute once, in bounds, without becoming a mentor.” | A helper can accept, redirect, or decline a scoped action. |
| 7. Change the artifact in the room | “Use our time together to make something materially different.” | A file, object, decision, test, customer response, or stop changes. |
| 8. Keep momentum between sessions | “Carry the work forward without another accountability app.” | The system notices meaningful change and reopens only the next decision. |
| 9. Make the result travel | “Turn what happened into proof and the next real door.” | A permissioned receipt can be believed and acted upon. |
| 10. Make the community learn | “Do not make the next cohort rediscover what we learned.” | Repeated methods become maintained, callable skills. |
| 11. Operate without founder heroics | “Show me where judgment matters and automate the surrounding labor.” | More projects change without weakening trust or exhausting the operator. |
| 12. Open an external door safely | “Let our facility, event, lab, employer, or funding reach the right live work.” | Outside capacity enters a project with consent and an attributable result. |
| 13. Learn through the project | “Help me become capable of doing what this project now demands.” | The work changes and the builder can repeat the method. |
| 14. Build beyond any one project | “Help this cohort create something none of us could make alone.” | Shared infrastructure or a flagship artifact raises community capacity. |

### Not all intents are equal

The human product intents are:

- belong through useful work;
- learn through the project;
- help and be helped in bounds;
- change the artifact together at 469;
- form durable local relationships and mutual obligation;
- open a real Buffalo person, place, or opportunity;
- build shared capability no member could create alone.

The supporting intents are:

- understand the project;
- identify the live edge;
- prepare arrival;
- carry continuity between sessions;
- preserve proof;
- help the operator compose and run the room;
- package a repeated method.

A supporting intent cannot become a standalone product pillar merely because
AI makes it impressive. Its value is derivative. If project readback, matching,
summarization, source watching, or a skill does not produce a better human room
or stronger member relationship, it should be removed.

### The competitive set

Buffalo Projects should not compete with ChatGPT, Codex, Cursor, Claude, Figma,
Notion, GitHub, or any other AI/productivity software. Members should use the
best tools available.

Buffalo Projects competes with:

- building alone indefinitely;
- leaving Buffalo to find a serious peer group;
- generic meetups where nobody touches the work;
- coworking without learning or reciprocal obligation;
- short-lived events whose projects disappear afterward;
- formal programs that are too selective, slow, institutional, or
  company-shaped for an unfinished builder;
- ad hoc direct messages that lack continuity and shared context;
- communities that offer identity and content but no working room.

The strategic asset is not exclusive software. It is the Buffalo group,
rhythm, place, norms, reciprocal history, local pathways, and accumulated
ability to help one another make consequential work.

### Roadmap gate for frontier capabilities

Before an ambitious capability earns product work, ask:

1. What becomes possible because another Buffalo person or the physical room
   exists?
2. Does this increase learning, reciprocal contribution, trust, or continued
   participation—not just task completion?
3. Would the experience still be recognizably valuable if the AI layer were
   temporarily removed and the operator performed it manually?
4. Does the technology reduce the tax around community rather than displacing
   the community?
5. Does it leave the member more capable and more connected, not merely better
   served?
6. Can the software become quiet once people start working?

Reject or subordinate anything that fails those questions.

## Intent 1: “See what I am actually making without making me pitch it again”

The product must earn the right to ask questions by first doing the work of
understanding. A cohort member should not spend the first fifteen minutes of
every session reconstructing project history.

1. **Explain-once project memory.** A member chooses sources from code, design,
   documents, tasks, files, images, video, or a physical object. Buffalo
   Projects maintains a private, source-linked project brief that every
   approved intervention can start from.
2. **Multimodal show-me intake.** The member can point a phone at a prototype,
   sketch, circuit, garment, print, or broken object and narrate what matters.
   The system separates visible fact, member statement, inference, and unknown.
3. **Change-first readback.** Instead of summarizing everything, the system
   explains what changed since the last room, what appears unchanged, and which
   earlier assumption may now be stale.
4. **Cross-tool project stitching.** With permission, the system recognizes
   that a repository, Figma file, Notion brief, Drive document, Linear project,
   calendar block, and photo sequence refer to the same project. It proposes
   the link; the member confirms it.
5. **Selective context membrane.** The member can say “use this to understand
   me, never share it,” “room-safe,” “helper-safe,” or “proof-safe.” The product
   derives smaller packets instead of copying the full source into every
   interaction.
6. **Uncertainty interrogation.** The agent asks only the two or three
   questions whose answers could change the proposed intervention. It shows why
   each question matters.
7. **Competing project narratives.** When the evidence supports multiple
   interpretations, the member sees two concise readings and chooses or edits
   one. The product does not hide ambiguity behind confidence language.
8. **Optional private artifact prep.** A member who already uses an agent can
   prepare a source-grounded handoff locally without sending the entire
   workspace to Buffalo Projects. The normal path remains bringing an artifact
   into the cohort experience.

Brownfield leverage: artifact parsing, image/PDF handling, project framing,
private projects, raw work events, GitHub/Calendar/Linear/RSS/webhook sources,
MCP project reads, and `project.md` already cover much of the substrate.

## Intent 2: “Tell me what is really preventing the next meaningful change”

The output is not “insights.” It is a live edge the member recognizes and can
act on.

1. **Live-edge detector.** Compare stated intent, recent artifact changes,
   unresolved tasks, prior commitments, and the member's own explanation to
   propose the one constraint most likely to matter now.
2. **Evidence-backed blocker challenge.** Distinguish “I need marketing” from
   the observable edge: no target user, no working path, no review, no material,
   no decision, no owner, or no attempt.
3. **Counterfactual move simulator.** Show what would become possible if a
   specific edge moved, and what would remain blocked. This prevents the room
   from optimizing an impressive but irrelevant task.
4. **Stop-or-continue counsel.** Detect projects whose most valuable next move
   may be an explicit stop, archive, handoff, or narrowing. A healthy community
   should reduce zombie work, not maximize activity.
5. **Unknown-owner detector.** Identify when the blocker is not technical but
   an unmade ownership or authority decision. Route the decision to the person
   who can actually make it.
6. **Reality test generator.** Convert a vague edge into the cheapest
   discriminating test: one user observation, one measurement, one material
   sample, one stakeholder answer, one failing example, or one merge.
7. **Room dissent pass.** Before accepting the edge, another member or agent can
   offer one grounded objection. The member chooses whether it changes the
   brief.
8. **Edge freshness watcher.** When source evidence shows the blocker was
   resolved or invalidated, the system retires it and asks for confirmation
   rather than carrying stale cohort context forward.

Brownfield leverage: `Project.currentAsk`, application signals, weekly
check-ins, project framing, work entries, and evidence suggestions can render
this manually before a new `LiveEdge` entity is earned.

## Intent 3: “Put me with people where both my project and my contribution matter”

This is the deepest communal intent. Belonging should emerge from useful mutual
work, not profile similarity or networking theater.

1. **Give/get graph.** Privately infer bounded edges between what each member
   currently needs and what another member has recently demonstrated or offered.
   Never turn it into a public score.
2. **Room compiler.** Before a cohort forms—or before a session—the system
   tests whether every member has at least one credible way to receive and one
   credible way to contribute.
3. **Reciprocity explanations.** An invitation says why this exact room may
   matter: “A can pressure-test B's onboarding; B can help C fabricate the
   enclosure; C can photograph A's field test.”
4. **Missing-edge search.** If one member would only receive, the system
   searches for a smaller contribution they can make or tells the operator not
   to compose that room yet.
5. **Dynamic guest edge.** A cohort remains stable, but one bounded guest can
   join a session when several live edges converge on their experience. They
   do not become a permanent mentor.
6. **Cross-artifact translation match.** Match complementary methods across
   domains—research interviewing to product validation, fabrication sequencing
   to deployment planning—rather than merely matching “designers with
   designers.”
7. **Observed-fit promotion.** Use actual help accepted, redirected, completed,
   and reciprocated at 469 to improve later room composition. Self-reported
   skills remain a starting signal, not truth.
8. **Consentful room preview.** Before joining, each person sees the room's
   purpose, their likely give/get edges, shared norms, and exactly which project
   context will become visible.

Brownfield leverage: `Membership.signals`, manual operator composition,
matcher proposals, cohort membership, check-ins, work entries, invites, and
vouches exist. The missing layer is an explicit private projection over these,
not a public social graph.

## Intent 4: “Make sure I can walk into 469 and start, not orient”

469 should feel like the cohort has already done the invisible work of making
action possible.

1. **Arrival passport.** A compact phone/agent brief contains the current edge,
   accepted move, people involved, files to open, objects to bring, access
   instructions, and the first action on arrival.
2. **Machine and material preflight.** A skill checks file formats, dimensions,
   safety prerequisites, consumables, lead times, and known failure modes for a
   machine or process before the member travels.
3. **Context-aware packing list.** Derive what to bring from the project and
   planned intervention: laptop adapter, source file, test device, material
   sample, credentials, release form, or decision-maker.
4. **Capacity truth.** Expose only current, verified session capacity,
   equipment availability, access constraints, and operator confidence. Never
   present a static facility directory as a promise.
5. **Buddy arrival.** Pair a first-time attendee with one named cohort member
   whose first ten minutes are explicitly reserved to receive them.
6. **One-tap room handoff.** An NFC tag, QR code, or plugin action opens the
   member's private arrival brief on their own device; no public kiosk exposes
   project context.
7. **Remote-to-bench continuation.** Work begun in Codex, ChatGPT, a design
   agent, or a document agent arrives with the exact open state and returns
   photos, measurements, decisions, or changed files to the same project.
8. **Access-needs preflight.** Quietly capture mobility, sensory, schedule,
   communication, and other participation needs only when relevant, share them
   only with the people responsible for the session, and confirm the response.

Brownfield leverage: cohort sessions and check-ins can carry the first manual
arrival brief. Physical location, capacity, equipment, and access needs are not
modeled and should remain an operator run sheet until recurring states are
observed.

## Intent 5: “Get the exact human, tool, place, or opportunity this edge needs”

Buffalo Projects should select intervention intensity, not funnel every problem
into a cohort discussion.

1. **Smallest-intervention router.** Choose among an answer, critique, pair
   session, machine block, material source, introduction, decision, customer
   review, opportunity, or recurring room based on the edge.
2. **Bounded ask compiler.** Convert project context into a request with one
   question, the necessary evidence, expected effort, decision rights, response
   format, and expiry.
3. **Two-sided help handshake.** Buffalo Projects prepares scope, missing
   context, timing, and deliverable for both people. Their own agents may help
   them review it, but the members—not the agents—accept the relationship and
   its boundaries.
4. **Twenty-minute expert cameo.** Invite an outside practitioner into one
   precise segment of a 469 session with the artifact pre-read and an explicit
   stopping point.
5. **Resource chain planner.** When the move needs several dependencies—file
   conversion, material, machine, operator, test—the system orders them and
   blocks scheduling until prerequisites are real.
6. **Warm-path resolver.** Search permissioned community relationships for the
   shortest credible path to a stakeholder without revealing a global network
   or auto-messaging anyone.
7. **Opportunity readiness bridge.** Compare current evidence against a real
   grant, demo, role, customer, or program requirement and propose the one
   missing proof action before asking the member to apply.
8. **Redirect as a first-class success.** A helper can respond “wrong person,
   here is the missing prerequisite” or “ask this narrower question,” and that
   response improves the edge rather than appearing as rejection.

Brownfield leverage: opportunities, match packets, project invites, MCP tools,
project reads, evidence suggestions, and manual operator routing exist. New
automated outreach or integrations require explicit consent and approval.

## Intent 6: “Let me contribute once, in bounds, without becoming a mentor”

The community becomes much larger when useful participation does not imply an
ongoing identity, role, or inbox.

1. **Helper envelope.** Show the edge, relevant artifact excerpt, expected
   effort, confidentiality, requested output, authority boundary, and expiry
   before the helper accepts.
2. **Accept / narrow / redirect / decline.** Give helpers more truthful actions
   than yes or silence. Each response updates the project and protects future
   willingness.
3. **One-use private workspace.** A helper can inspect and respond to the scoped
   packet without seeing the builder's full record or creating a community
   profile.
4. **Agent-prepared response.** A helper's own agent can inspect the packet,
   draft analysis, find references, or run a test while the helper retains
   authorship and approves the response.
5. **Effort and authority budget.** The helper can state “I have 20 minutes,”
   “advice only,” “I can edit,” or “I can decide.” The product must not silently
   broaden the request.
6. **Contribution receipt.** After reality returns, the helper sees what
   changed and can confirm, correct, or decline attribution.
7. **Help-again preference.** A helper can permit future requests only for
   specific edge types, sources, cohort relationships, or effort limits.
8. **No-response expiry.** The system closes stale asks, protects the builder
   from waiting indefinitely, and does not punish or publicly expose the helper.

Brownfield leverage: project invites and vouches offer useful primitives.
They should not be stretched into a mentor marketplace or public helper
directory.

## Intent 7: “Use our time together to make something materially different”

The 469 session is a working room. Software should prepare, punctuate, and
remember it—not dominate it.

1. **Room compiler.** Before the session, produce the shortest sequence of
   interventions that allows several projects to move, including shared
   dependencies and reciprocal pairings.
2. **Live edges wall.** A quiet display or printable sheet shows only each
   project's accepted edge, next intervention, and owner. It contains no feed,
   chat, vanity metric, or private intake detail.
3. **Work-first opening.** Each member opens the artifact or object and performs
   the first action before giving a status update. The system can provide the
   one-sentence context needed by the room.
4. **Intervention pulses.** The session alternates focused making with brief,
   timed cross-project interventions. Software signals transitions but does not
   manufacture urgency or gamify focus.
5. **Opt-in bench copilot.** Voice and camera can answer questions, retrieve the
   cohort's local skills, observe a machine state, or capture a measurement.
   Nothing becomes durable or room-visible until a person confirms it.
6. **Multi-agent breakout.** Member agents can concurrently inspect code,
   designs, research, constraints, or external documentation, then return
   bounded findings to the humans making the decision.
7. **Decision checkpoint.** When work stalls on alternatives, the room records
   the decision, owner, evidence used, reversible threshold, and next reality
   test—not a meeting transcript.
8. **End-on-delta.** Before leaving, each project records a changed artifact,
   changed decision, validated constraint, new owner/action, or honest stop.
   “Attended” is not an outcome.

Brownfield leverage: sessions, check-ins, work entries, images, evidence links,
and project workspace provide the first version. Realtime capture should be
tested with a phone and explicit consent before installing room hardware.

## Intent 8: “Carry the work forward without another accountability app”

Between-session software should reduce re-explanation and forgotten decisions,
not generate more prompts.

1. **Meaningful-change watcher.** Permissioned sources detect an artifact,
   issue, design, document, deployment, or decision change and ask the member
   whether it resolves the active edge.
2. **Commitment-aware silence.** Do not send generic reminders. Reopen only when
   the member's chosen return condition occurs, a dependency responds, or the
   expected evidence is overdue.
3. **Persistent intervention thread.** The brief survives across web, agent,
   room, and helper contexts so a member never has to reconstruct what was
   accepted and what is still waiting.
4. **Asynchronous relay.** A member can leave a scoped question or artifact for
   a roommate whose agent prepares the context; the recipient chooses when and
   whether to engage.
5. **Dependency arrival.** Notify the right person when a prerequisite becomes
   real—material arrives, access is granted, a helper responds, a test passes,
   or another member's work unlocks theirs.
6. **Re-entry brief.** After absence, the member receives only: what changed,
   what the room believes now, what decision is open, and what they previously
   accepted.
7. **Stale-edge retirement.** If reality overtakes the plan, the system asks
   once whether to replace, pause, or close the edge.
8. **Honest-stop ritual.** A member can close work with a short record of the
   evidence, constraint, learning, and reusable residue. No shame state or
   broken streak.

Brownfield leverage: idempotent work ingestion, source trust, check-ins,
sessions, `currentAsk`, notifications, and work entries already support this
direction. The current product should avoid auto-publishing inferred work.

## Intent 9: “Turn what happened into proof and the next real door”

The record is not the communal product's headline, but it is what lets the
result travel beyond the room.

1. **Artifact-delta receipt.** Pair before/after evidence with the accepted
   edge, intervention, and returned reality. A summary alone is insufficient.
2. **Contribution-aware receipt.** Separate who participated, who contributed,
   what they claim, and what can actually be attributed. Let each named person
   confirm their part.
3. **Consent ladder.** Keep the receipt private, share it with named people,
   issue a scoped link, attach it to an opportunity packet, or make it public.
   Each expansion is explicit and reversible.
4. **Portable proof resource.** The member's agent can retrieve a structured
   project delta through MCP or `project.md` and use it in a portfolio,
   application, update, or conversation without scraping a profile page.
5. **Claim stress test.** Before publishing, an agent identifies unsupported
   causation, missing evidence, confidential details, and contribution ambiguity.
6. **Opportunity-shaped packet.** With consent, assemble only the evidence a
   real reviewer needs for a grant, role, demo, customer, or collaborator.
   Never generate claim inflation or automated scoring.
7. **Proof-to-person route.** A recipient can respond with one bounded action:
   request a closer look, offer a resource, invite a demo, or introduce a
   stakeholder.
8. **Community outcome rollup.** Publish aggregate changed-work patterns with
   explicit attribution limits, not attendance, profile count, or generated
   output volume.

Brownfield leverage: work entries, evidence, privacy controls, share links,
public JSON, vouches, project pages, and MCP reads already provide unusually
strong infrastructure.

## Intent 10: “Do not make the next cohort rediscover what we learned”

Skills are not merely a distribution format. They are a way for the community
to preserve successful methods without turning people into permanent service
endpoints.

1. **Intervention pattern miner.** Across permissioned receipts, identify a
   method that repeatedly moved the same kind of edge. Suggest it to an operator;
   do not auto-publish it.
2. **Skill distiller.** Convert confirmed interventions into a draft skill with
   prerequisites, steps, scripts, templates, examples, failure states, safety
   rules, and explicit “call a person” thresholds.
3. **Cohort skill pack.** Each cohort can leave behind a small maintained set of
   methods it actually proved, rather than a library of member-generated tips.
4. **Local machine skills.** Package preparation and failure recovery for tools,
   materials, and processes at 469 while fetching live availability or safety
   state through MCP.
5. **Aftercare skills.** An event, class, lab, or club can distribute one
   workflow that helps unfinished projects decide, prepare, enter a cohort, and
   return an outcome.
6. **Skill eval harness.** Re-run a skill against real past edges in a sandbox
   and measure whether it produces safe, specific, action-ready output.
7. **Maintainer and expiry contract.** Every published skill has a responsible
   maintainer, last verified date, known environment, and a graceful stale state.
8. **Attribution-preserving reuse.** Credit the members who chose to contribute
   the method while making clear that the skill is maintained by Buffalo
   Projects and does not make them on-call.
9. **Human escalation edge.** A skill knows when local judgment, equipment,
   rights, or current community state is required and can offer a scoped route
   back into the cohort.

Brownfield leverage: the existing MCP, `project.md`, repository scripts,
records, and plugin ecosystem make packaging possible. There is no current
plugin manifest or skill system in the repository; publishing one before
dogfood evidence would fossilize guesses.

## Intent 11: “Show me where judgment matters and automate the surrounding labor”

The operator product should be a control surface for scarce judgment, not
generic cohort administration.

1. **Room-composition simulator.** Compare possible 4–6 person rooms by
   reciprocal edges, schedule, active project reality, likely one-way
   extraction, and missing capacities. Show reasons, not a match score.
2. **Session compiler.** Draft the 469 run sheet from current edges,
   prerequisites, helper commitments, equipment needs, and unresolved outcomes.
3. **Intervention queue.** Rank projects by where one operator action can unlock
   real movement: correct an edge, consent a packet, recruit one helper, confirm
   access, or close a stale wait.
4. **Founder-heroics detector.** Show projects whose progress depends on Jacob
   inventing the edge, making every introduction, chasing every response, or
   interpreting every outcome.
5. **Privacy membrane auditor.** Preview what each member, helper, partner,
   public reader, and agent can see. Flag fields that cross the intended
   boundary.
6. **Cohort health through work.** Show give/receive asymmetry, unresolved
   blockers, changed artifacts, repeated no-change, and helper fatigue—not
   engagement or sentiment theater.
7. **Dry-run agents.** Before a session, independent agents challenge the
   proposed room: missing artifact, false dependency, weak reciprocal edge,
   unsafe ask, wrong intervention intensity, or unverified resource.
8. **Human decision ledger.** Preserve why an operator formed, declined,
   redirected, or ended a room so later automation learns from accountable
   decisions rather than reverse-engineering outcomes.
9. **Operating-cost telemetry.** Attribute minutes and failure modes to each
   intervention state so automation targets repeated labor without automating
   trust decisions.

Brownfield leverage: the cohort console, matcher proposals, membership signals,
sessions, check-ins, source attribution, work entries, and analytics cover much
of the input. The current member cohort API leaks private roommate application
context and must be projected to a safe room shape before live cohorts.

## Intent 12: “Let our external capacity reach the right live work safely”

Partners should enter the same builder-owned system. They should not receive a
white-label fork, bulk applicant feed, or custody of member records.

1. **Event-to-cohort continuation.** An event or class gives unfinished
   projects a concrete route into a source-tagged Buffalo Projects cohort.
   Optional prep tooling can reduce repeated intake, but the offer is the room.
2. **Facility readiness endpoint.** A lab, shop, or makerspace exposes verified
   prerequisites, capacity, constraints, and request actions to Buffalo
   Projects without becoming a browsable directory.
3. **Opportunity escrow.** A grant, role, demo slot, reviewer, or customer brief
   remains hidden until a member's project is credibly relevant; the member
   previews the packet before any disclosure.
4. **Bounded project brief intake.** A researcher, civic stakeholder, or company
   can contribute one real problem with ownership, rights, reviewer, response,
   and stop conditions already specified.
5. **Sponsored changed-work unit.** A funder underwrites a cohort, machine block,
   or intervention and receives only the agreed aggregate outcome receipt—not
   surveillance access.
6. **Partner expert cameo.** A partner contributes a real person to one
   pre-read edge and receives the returned outcome, avoiding keynote and mentor
   theater.
7. **Community-authored partner skill.** A repeated local route—procurement,
   permit, lab access, grant readiness, field testing—becomes a maintained skill
   co-owned at the process level while builder work remains private.
8. **Reciprocal partner test.** Buffalo Projects measures whether the external
   door actually responds, changes work, and wants to act again. Logo presence,
   listing volume, and referral promises do not count.

Brownfield leverage: source-tagged membership, opportunity matching, event
routes, invites, aggregate proof, and share controls are usable. Partner
integrations and any new top-level route require an explicit strategy decision.

## Intent 13: “Help me become capable of doing what this project now demands”

AI that completes the task while leaving the member dependent is not enough.
Buffalo Projects should help the builder cross a real capability boundary
through their own work, with the room supplying judgment and correction.

1. **Project-derived learning edge.** Infer the concept, technique, habit, or
   judgment the member needs next from the live artifact and edge—not from a
   generic curriculum or self-selected topic list.
2. **Teach / pair / do control.** Let the member choose whether the agent
   explains, demonstrates, works alongside them, critiques an attempt, or
   withholds an answer until they try.
3. **Artifact-grounded micro-practice.** Generate the smallest exercise inside
   the real project that exposes the missing capability without risking the
   production artifact.
4. **Demonstrated-capability routing.** Find a peer whose recent work shows the
   relevant judgment, even if they never claimed that skill on a profile.
5. **Rehearsal before consequence.** Simulate the code review, customer
   interview, fabrication preflight, stakeholder defense, grant critique, or
   design review before the member performs it for real.
6. **In-room teach-back.** After receiving help, the member explains or applies
   the method while the contributor corrects the model. This is evidence of
   transfer, not a classroom ritual.
7. **Second-context transfer test.** Ask the member to apply the capability to a
   different edge before treating it as learned.
8. **Capability receipt.** Preserve what the member can now do with links to
   changed work and a human confirmation where relevant. Do not issue a badge
   or decontextualized score.
9. **Dependency warning.** Detect when the agent or a peer keeps performing the
   critical reasoning for the member and offer a lower-assistance next attempt.

Brownfield leverage: project framing, evidence, work entries, membership
learning signals, check-ins, vouches, and skills can stage this. The important
new behavior is a teaching contract around the intervention, not a course
catalog.

## Intent 14: “Help this cohort create something none of us could make alone”

Most of the product should protect individual project custody. But a mature
room may discover repeated needs that justify one explicit shared build. This
is a higher-order communal outcome, not a first-week bonding exercise.

1. **Latent-overlap detector.** Notice when several projects require the same
   dataset, test harness, fabrication jig, deployment pattern, customer access,
   policy interpretation, or distribution primitive.
2. **Shared-asset proposal.** Explain the smallest communal artifact that could
   unlock several projects, the expected beneficiaries, and why separate work
   is wasteful. Every member can decline without harming their own project.
3. **Temporary project coalition.** Create a bounded team around one artifact
   with explicit ownership, contribution, merge authority, licensing, privacy,
   and exit conditions.
4. **Composable member-agent work.** Each member's agent receives only its
   permissioned task packet; Buffalo Projects coordinates interfaces and
   returned evidence while humans retain architectural and merge judgment.
5. **Real-stakeholder challenge.** A lab, organization, customer, or civic actor
   can contribute one bounded problem only when a real validator, decision
   path, rights boundary, and deployment consequence exist.
6. **Flagship cohort project.** After reciprocity is proven, the room can choose
   one ambitious build that makes its combined capability visible. It cannot be
   assigned by a sponsor merely for publicity.
7. **Shared infrastructure receipt.** Attribute the communal asset, individual
   contributions, project beneficiaries, and maintenance responsibility without
   collapsing everyone into co-ownership of every downstream project.
8. **Release as community capacity.** The result can become open source, a
   maintained skill, an MCP resource, a reference design, a physical tool, or a
   tested local process that routes new hard cases back to the cohort.
9. **Dissolution and custody.** When the coalition ends, the product makes
   maintenance, access, fork, archive, and deprecation explicit so a “community
   asset” does not become abandoned ambiguity.

Brownfield leverage: project invites, contribution references, work entries,
vouches, and public/project-machine-readable surfaces can support the first
manual coalition. Shared ownership and licensing must be explicit before the
current single-owner project model is extended.

## The twelve strongest “show, do not tell” moments

The ideas above become legible when expressed as product moments:

1. A builder receives a cohort invitation that names why their project belongs,
   what they may learn, and the concrete way they can matter to someone else.
2. A first-time member finds the back entrance, a named person waiting, and a
   table where their actual work is already expected. They do not have to
   perform confidence or break into a conversation.
3. The room begins with artifacts open and hands moving—no pitch circle, résumé
   introductions, or generic status round.
4. A member gets unstuck because somebody from a different kind of project sees
   the problem differently, then returns the favor on that person's work.
5. Someone who would never agree to “be a mentor” spends twenty useful minutes
   on one prepared edge, sees the work change, and wants to help that way again.
6. The weekly outside participant is there because several current projects
   need what they have actually done; they work on the artifacts rather than
   give a generic talk.
7. A member who arrived unable to perform a technique can demonstrate and
   explain it against a second problem before the cohort ends.
8. A physical prototype, design, deployment, research plan, customer decision,
   or project direction is observably different when people leave 469 that
   night.
9. Between sessions, a member reaches out because they remember another
   person's real edge—not because a notification told them to engage.
10. The cohort recognizes that several projects share a missing tool or method
    and builds the common asset together.
11. A member's changed-work receipt opens a real Buffalo door: a reviewer,
    customer, grant, collaborator, machine, lab, or paid opportunity.
12. A later cohort uses a method or shared asset left by an earlier room, and a
    prior member returns for one relevant intervention. The scene can feel its
    own memory without becoming a feed.

## How this brownfields onto the current product

Do not begin with twelve new domain entities. The current model can stage most
of the experience:

| Existing substrate | Frontier role |
| --- | --- |
| `Project` + `currentAsk` | Project identity and current live-edge projection |
| artifact parser + project framing | Grounded explain-once intake |
| `Membership.signals` | Initial give/get and room-composition inputs |
| `Cohort` | Stable trusted room |
| `CohortSession` | One physical or hybrid work session |
| `CohortCheckIn` | Pre-session source correction and accepted intent |
| `WorkEntry` + evidence | Returned artifact delta and private outcome receipt |
| `ProjectInvite` | Candidate primitive for one scoped collaborator, if its current rights fit |
| vouch | Named confirmation after a real contribution |
| opportunity corpus + match packets | Real external action and readiness bridge |
| GitHub, Calendar, Linear, RSS, webhook | Permissioned change sensors |
| current MCP | Private project/read/write/proof infrastructure to curate, not publish wholesale |
| public JSON + `project.md` | Portable builder-owned proof |
| operator cohort console | First room compiler and intervention queue |

The first version can be a projection plus an operating method:

```text
existing project + signals + check-in + recent work
→ assisted session brief
→ operator corrects it
→ member previews it
→ physical session at 469
→ existing work entry records returned reality
→ operator notes repeated intervention patterns
```

Only create new stored concepts after manual use reveals recurring states that
cannot be represented truthfully. Likely future candidates—but not current
authorization—include a scoped intervention/handoff, explicit participant
consent, physical session location/resource requirements, and maintained skill
provenance.

## The skill, MCP, plugin, and room division

| Layer | Owns | Must not own |
| --- | --- | --- |
| Skill | preparation method, critique sequence, preflight, examples, scripts, failure rules | live availability, member identity, private community state |
| MCP | authenticated project state, consentful actions, current capacity, scoped handoffs, returned outcomes | invisible disclosure, irreversible action without preview |
| Plugin | optional distribution of community-made methods or companion actions | the Buffalo Projects experience itself |
| Optional UI | correction, context preview, give/get explanation, scheduling choice, outcome confirmation | a second dashboard inside chat |
| 469 + cohort | trust, judgment, making, equipment, mutual obligation, real-time redirection | performative attendance or passive coworking |
| Record | confirmed changed work, contribution, provenance, visibility choice | AI-authored public claims |

If Buffalo Projects eventually releases a plugin, it should be understood as a
companion or a public artifact of the community—not the membership experience,
not the primary acquisition wedge, and not a way to consume Buffalo Projects
without participating in Buffalo.

The first internal skills worth dogfooding are operational:

1. `prepare-cohort-project` — inspect sources, draft the project readback, and
   ask only discriminating questions;
2. `compile-469-session` — combine member edges, reciprocal offers,
   prerequisites, and interventions into an operator run sheet;
3. `return-room-reality` — compare the plan with changed artifacts and draft
   private receipts for member confirmation;
4. `distill-community-method` — turn repeated confirmed interventions into a
   draft skill plus an eval fixture.

No public release is justified until a real cohort proves the underlying
method, members want the method available outside the room, and its release
strengthens participation or carries community learning forward. Tool usage
alone can never validate Buffalo Projects.

## External capability strategy

External systems should be pulled only when they answer one of five questions:

1. **What exists now?** Code, design, document, object, deployment, research,
   customer feedback, or media.
2. **What changed?** Diffs, revisions, issues, decisions, test results,
   measurements, comments, or releases.
3. **What is waiting?** Dependency, unanswered request, review, access,
   material, schedule, merge, approval, or person.
4. **Who or what can act?** A consented helper, equipment, room, opportunity,
   stakeholder, or local process.
5. **What proves the return?** Changed artifact, confirmed action, measurement,
   decision, response, contribution, or honest stop.

Useful external families include:

- code and deployment: GitHub, GitLab, CI, Vercel, package registries;
- design and artifact: Figma, Drive, Docs, Notion, PDFs, images, video;
- work state: Linear, Jira, Trello, calendars, generic webhooks;
- communication: email, Slack, Teams, Discord only for scoped handoffs and
  response state, never ambient social ingestion;
- physical making: machine instructions, reservation/capacity systems,
  inventory, sensors, photos, measurements, safety checklists;
- opportunities: current grants, demo calls, roles, customers, reviewers,
  facilities, and procurement requirements;
- proof: source diffs, releases, testimonials, vouches, reviewer responses, and
  signed or named confirmations.

The integration strategy should remain:

```text
universal artifact/file input
→ existing generic webhook/MCP path
→ one integration only after repeated manual demand
```

Do not build a wall of “Connect” buttons. Let the intent choose the source and
explain the benefit and disclosure boundary before authorization.

## What not to confuse with ambition

- an AI-generated weekly recap;
- a cohort chat bot;
- automated networking suggestions;
- an open mentor or member directory;
- engagement scoring, streaks, attendance points, or reciprocity rankings;
- a makerspace booking marketplace;
- passive room transcription;
- a digital twin of every person or physical movement;
- auto-messaging experts;
- an autonomous grant or job application agent;
- a skill marketplace full of unproven prompts;
- a public MCP server exposing member capacity or private work;
- a new dashboard for every intent;
- speculative schema that makes the operating model look more proven than it is.

## Sequencing: ambition without platform theater

### Stage 0 — make one cohort legible to its people

- Project every member's current work, edge, give, need, and recent delta from
  existing data.
- Fix the current member-room privacy leak before real cohort use.
- Use one manual 469 run sheet and explicit consent.
- Record returned reality with existing private work entries.
- Measure operator minutes and what the system misunderstood.

### Stage 1 — room compiler

- Dogfood `prepare-cohort-project` and `compile-469-session`.
- Show each member the source-grounded project readback and likely give/get
  edges before the session.
- Make the physical session run from accepted edges.
- Test whether the compiled room changes more work than an ordinary coworking
  block or group critique.

### Stage 2 — bounded help handshake

- Add previewable helper packets and accept/narrow/redirect/decline.
- Route one session-specific outside helper or resource.
- Return the outcome to builder and helper.
- Preserve the action and result through existing project and work records
  before creating new permanent state.

### Stage 3 — between-session continuity

- Watch only permissioned sources tied to the active edge.
- Reopen on meaningful change, response, or return condition.
- Add re-entry and honest-stop behavior.
- Measure whether the cohort carries momentum without notification volume.

### Stage 4 — preserve one communal method

- Distill one repeated, confirmed method.
- Test it against past and new projects.
- Assign a maintainer, scope, safety boundary, and expiry.
- Test whether it helps a member prepare or continue without replacing the
  reason to return to people.

### Stage 5 — release community-made capability

- If useful, curate a small remote MCP around preparation, room readiness,
  scoped help, and outcome return.
- Package only methods the community has already proved and chosen to share.
- Keep the public release visibly connected to its Buffalo maintainers, real
  place, and invitation back into communal work.
- Judge it by whether it helps the community form, teach, contribute, and
  return—not by installs or autonomous completion.

## The first cohort experiment

The strongest first experiment is no longer an open Project Drop block standing
outside the cohort. It is a **frontier-enabled 469 cohort session** with a
small, stable group and manually invited bounded participants.

Before the session:

- each member brings one live artifact through any available source;
- the preparation system helps draft the project readback, live edge,
  contribution offer, and arrival preflight;
- the operator compiles reciprocal edges and rejects weak pairings;
- each member corrects and consents to the room-safe brief.

During the session:

- the accepted edges are the agenda;
- the room begins with work, not introductions or updates;
- one outside participant or 469 capability is invoked only if it is necessary;
- each project ends with returned reality.

After the session:

- members confirm private delta receipts;
- helpers confirm or correct attribution;
- source changes determine whether the next edge is ready;
- the operator identifies one repeated method worth testing as a skill.

Pass if:

- at least four members arrive prepared enough to begin within ten minutes;
- every member gives and receives one credible intervention;
- at least half the accepted edges produce an observable artifact, decision, or
  stakeholder change within seven days;
- members spend less time re-explaining and more time learning and making;
- one bounded outside participant can help without joining the platform;
- the operator can compile the next session with materially less invention;
- one method appears reusable, but no skill is published merely to meet a quota.

Fail or narrow if:

- the generated brief becomes the experience;
- members still spend the room reconstructing context;
- reciprocal edges are aspirational rather than acted on;
- the physical space adds atmosphere but no unique intervention;
- source access creates more trust friction than preparation value;
- Jacob must personally interpret every project and chase every return;
- a normal coworking session plus a group chat creates the same changes.

## Highest-leverage next move

Run one real cohort session at 469 with the **room compiler operated manually
and software-assisted**:

1. recruit the smallest valid room from people with live, inspectable work;
2. prepare each project from existing artifacts and sources;
3. make each member confirm one live edge and one bounded contribution;
4. compile a reciprocal run sheet;
5. use the physical room to change the artifacts;
6. capture the returned reality in existing work entries;
7. inspect which preparation or intervention sequence repeated.

The first software build should then follow the friction exposed by that run.
The leading candidate is the operator room compiler and a simple member
preparation/consent experience in Buffalo Projects. A private
`prepare-cohort-project` skill can help test the method backstage, but it
should not become the product's front door. The next move is not a public MCP
launch, a booking system, or another cohort dashboard.
