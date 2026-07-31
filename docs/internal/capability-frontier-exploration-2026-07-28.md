# Buffalo Projects: capability frontier exploration

Status: exploratory product strategy, not implementation authority  
Date: 2026-07-28  
Companions:
[`outcome-delivery-capability-directions-2026-07-28.md`](./outcome-delivery-capability-directions-2026-07-28.md)
and
[`bts-frontier-capability-architecture-2026-07-28.md`](./bts-frontier-capability-architecture-2026-07-28.md)

Selected-direction deep dive:
[`prepared-room-capability-deep-dive-2026-07-28.md`](./prepared-room-capability-deep-dive-2026-07-28.md)

## Fixed intent

Buffalo Projects is Buffalo's communal middle ground: recurring working cohorts
where builders—especially recent graduates—learn and change real work together,
with a physical home at 469 Franklin.

The visible product remains coherent:

> **Bring what you are working on. We will make the right room ready around
> it.**

The frontier question is how much more responsibility Buffalo Projects can
assume behind that promise. It should understand the work, prepare the
environment, compose the people, coordinate external reality, preserve
continuity, and improve from outcomes—without becoming an AI product a builder
can complete alone.

The system may become technically complex. The member should still experience:

```text
my work
→ a prepared reason to show up
→ the right people and place
→ changed work and new capability
→ a clear place to resume
```

## Frontier map

### User opportunity

The largest removable burdens are not clicks. They are:

- reconstructing unfinished work for every new person;
- diagnosing whether the next constraint is technical, human, physical,
  institutional, or educational;
- finding and recruiting relevant help;
- translating an informal need into a responsible request;
- coordinating schedules, access, tools, materials, and fallback;
- preparing an artifact so another person can act on it;
- sourcing a real user, test, authority, place, or resource;
- knowing how much help preserves learning rather than replacing it;
- carrying decisions and work state across weeks and institutions;
- documenting what happened and returning it to every relevant source;
- making the next cohort rediscover methods the community already proved.

The frontier opportunity is for Buffalo Projects to accept responsibility for
these burdens and return prepared human reality rather than advice, plans, or
administrative surfaces.

### Intelligence opportunity

Buffalo Projects could become meaningfully smarter at:

1. **Grounded project understanding.** Read heterogeneous artifacts while
   preserving fact, statement, inference, conflict, and unknown.
2. **Temporal understanding.** Know what materially changed, became stale,
   reopened, or reached a threshold—not merely what activity occurred.
3. **Action-worthiness judgment.** Determine whether the next useful move is
   solitary work, a peer, an expert, equipment, a real-world test, or silence.
4. **Reciprocal composition.** Understand why several people can be useful to
   one another now without reducing them to similarity scores.
5. **Learning diagnosis.** Separate work the member needs completed from a
   capability they need to acquire.
6. **External-capacity truth.** Know whether a person, tool, place, opportunity,
   authority, or resource is current, willing, and actually available.
7. **Permission reasoning.** Decide which facts and authority are necessary for
   each action and when fresh consent is required.
8. **Outcome evaluation.** Compare proposed and returned reality without
   mistaking activity, provenance, or model confidence for value.
9. **Self-calibration.** Learn which inferences, interventions, and room
   compositions survive correction and change work.
10. **Restraint.** Recognize when another question, notification, model call,
    integration, or human interruption would make the experience worse.

This intelligence depends on memory, provenance, corrections, negative
outcomes, source freshness, and explicit human decisions—not simply a stronger
model.

### Competency opportunity

The durable competencies worth developing are:

| Competency | Reliable product ability | User burden removed |
| --- | --- | --- |
| acquire | obtain context from the work's existing environment | repeated explanation |
| ground | construct a source-backed current project state | manual project reconstruction |
| diagnose | identify the smallest live edge and learning edge | self-triage |
| compose | create a viable reciprocal room | networking and program choice |
| stage | prepare files, materials, access, equipment, and first action | setup and orientation |
| invoke | obtain one bounded human contribution | directories and cold outreach |
| acquire reality | secure a user, test, authority, place, or resource | external coordination |
| orchestrate | carry commitments through waits, changes, and failures | chasing and status management |
| verify | distinguish proposed, attempted, changed, learned, and stopped | progress theater |
| restore | resume digital and physical state across sessions | context reconstruction |
| govern | enforce purpose, audience, authority, expiry, and revocation | privacy guesswork |
| learn | improve from corrections and returned outcomes | repeated operator mistakes |
| distill | preserve repeated human methods as maintained capability | community rediscovery |

Capabilities that only generate summaries, recommendations, matching scores,
content, or chat are technically interesting but do not materially expand the
product unless they serve one of these competencies.

## External capability primitives

These references are not product recommendations. They show capabilities that
can be transferred, combined, or deliberately rejected.

### Durable state that can wait for people

[Temporal Workflows](https://docs.temporal.io/workflows) can preserve an
ordered execution history and resume after infrastructure failure, while
[workflow message passing](https://docs.temporal.io/develop/typescript/workflows/message-passing)
supports queries, asynchronous signals, validated updates, and long waits.

- **Actually enables:** Processes that survive crashes and wait for humans or
  external events without losing state.
- **Generalizable primitive:** A durable action lifecycle, not a queue of
  reminders.
- **Burden removed:** Founder chasing, status reconstruction, duplicate actions,
  and lost follow-up.
- **Buffalo Projects move:** Adopt the pattern after manually proving one
  intervention lifecycle; use current Firestore jobs for the first proof, then
  adopt or recreate durable execution only when human wait states recur.
- **Intent impact:** The community feels reliable across weeks without becoming
  an accountability app.

### A work environment prepared before the person arrives

[GitHub Codespaces prebuilds](https://docs.github.com/en/codespaces/prebuilding-your-codespaces/about-github-codespaces-prebuilds)
prepare code, extensions, dependencies, commands, and configuration ahead of
use. [Vercel Sandbox](https://vercel.com/sandbox) runs untrusted work in
isolated microVMs, and
[snapshots](https://vercel.com/docs/vercel-sandbox/concepts/snapshots) preserve
filesystems and installed packages for fast restoration.

- **Actually enables:** Safe inspection, runnable previews, reproducible
  starting states, and near-instant environment restoration.
- **Generalizable primitive:** Precompute and snapshot the expensive setup so
  human time begins at the meaningful edge.
- **Burden removed:** Dependency installation, environment debugging, unsafe
  execution, and repeated setup.
- **Buffalo Projects move:** Adopt for permissioned code projects; recreate the
  same preparation contract for design files, documents, physical objects, and
  equipment instead of making code the product model.
- **Intent impact:** Members spend cohort time building and teaching rather
  than bootstrapping.

### Local-first room state

[Automerge](https://automerge.org/docs/hello/) treats a local copy as primary,
supports offline changes and later synchronization, and preserves change
history. Its repository layer separates storage and network adapters.

- **Actually enables:** A room that continues working without network
  dependency and merges later changes from several devices.
- **Generalizable primitive:** Local authority with asynchronous reconciliation.
- **Burden removed:** Fragile check-in, capture, and restoration when
  connectivity fails.
- **Buffalo Projects move:** Extend the principle to ephemeral room and project
  scratch state; do not rewrite the current web product until offline failure
  is observed.
- **Intent impact:** 469 behaves like dependable physical infrastructure rather
  than a cloud app installed in a room.

### Purpose-specific authorization

[Cedar](https://docs.cedarpolicy.com/auth/authorization.html) evaluates whether
a principal may take an action on a resource in a specific context.
[OAuth Rich Authorization Requests](https://datatracker.ietf.org/doc/html/rfc9396)
express fine-grained actions, locations, data types, and other details rather
than relying only on coarse scopes.

- **Actually enables:** Policy decisions and consent tied to the exact actor,
  resource, action, and circumstance.
- **Generalizable primitive:** “May this person do this with this project now?”
  instead of a global public/private switch.
- **Burden removed:** Repeated broad consent, unsafe data sharing, and custom
  permission logic scattered through the product.
- **Buffalo Projects move:** Recreate a small domain-specific access contract
  first; consider policy machinery only when audience and action combinations
  exceed explicit serializers.
- **Intent impact:** Members can safely bring unfinished work into a communal
  system without giving the community custody of everything.

### Observable and correctable agent work

[OpenTelemetry](https://opentelemetry.io/docs/) correlates traces, metrics, and
logs across distributed execution. The
[OpenAI Agents SDK](https://openai.github.io/openai-agents-js/guides/multi-agent/)
supports manager/specialist orchestration, while
[tool guardrails](https://openai.github.io/openai-agents-js/guides/guardrails/)
can validate or block tool actions before and after execution.

- **Actually enables:** Reconstructable execution paths, specialist reasoning,
  action-level controls, and failure diagnosis.
- **Generalizable primitive:** Every consequential system proposal and action
  carries a trace, policy decision, evidence, and return.
- **Burden removed:** Debugging opaque automation and manually reviewing every
  healthy preparation step.
- **Buffalo Projects move:** Combine specialist critics behind one operator
  result; avoid visible agent teams or model theater.
- **Intent impact:** The operator can trust backstage preparation while members
  experience fewer errors and questions.

### Evaluation from fixtures rather than model confidence

[OpenAI's eval guidance](https://developers.openai.com/api/docs/guides/evals)
formalizes representative test data and explicit graders for desired behavior.
The vendor-specific eval platform is scheduled for deprecation in late 2026,
but the evaluation primitive is stable.

- **Actually enables:** Repeatable comparison of system behavior against
  expected outcomes.
- **Generalizable primitive:** Turn corrected real cases and safe-refusal cases
  into regression fixtures.
- **Burden removed:** Prompt intuition, demo-driven confidence, and repeating
  known mistakes.
- **Buffalo Projects move:** Build project-readback, privacy, room-composition,
  and intervention fixtures independent of any model vendor.
- **Intent impact:** Increasing model capability translates into reliably
  better rooms rather than unpredictable novelty.

### Bounded expert access with conflict controls

[GLG's compliance framework](https://www.glginsights.com/compliance/) shows
that expert access requires screening, conflict management, confidentiality,
employer restrictions, pre-approval, and the right to terminate—not just
matching.

- **Actually enables:** High-value, time-bounded expert participation with
  explicit boundaries.
- **Generalizable primitive:** The help envelope includes conflicts, authority,
  permitted topics, effort, and stop conditions.
- **Burden removed:** Introductory calls, vague mentorship, surprise
  confidentiality risk, and scope creep.
- **Buffalo Projects move:** Recreate a lightweight community version; do not
  copy an expert marketplace or compliance bureaucracy.
- **Intent impact:** More Buffalo experience can enter live cohort work without
  turning contributors into permanent mentors.

### Physical invocation without app adoption

[Apple App Clips](https://developer.apple.com/documentation/appclip/configuring-the-launch-experience-of-your-app-clip)
can launch a contextual task from a QR code, NFC tag, link, or physical
location without requiring full-app installation.
[Wallet passes](https://developer.apple.com/wallet/get-started/) can appear and
update based on time and place. Browser
[Web NFC remains limited](https://developer.mozilla.org/en-US/docs/Web/API/Web_NFC_API).

- **Actually enables:** The right temporary context at the physical moment it
  is needed.
- **Generalizable primitive:** A signed invocation URL restores one bounded
  task or state at one place.
- **Burden removed:** App installation, navigation, manual check-in, and
  searching for the relevant project or station.
- **Buffalo Projects move:** Use universal QR and plain web first; treat native
  invocation as optional leverage, not a dependency.
- **Intent impact:** The physical threshold becomes the interface while
  technology recedes once work starts.

### Portable proof with explicit trust limits

[W3C Verifiable Credentials 2.0](https://www.w3.org/TR/vc-data-model/) provides
issuer/holder/verifier roles and tamper-evident portable claims.
[C2PA Content Credentials](https://spec.c2pa.org/specifications/specifications/2.2/specs/_attachments/C2PA_Specification.pdf)
bind provenance assertions to media.

- **Actually enables:** Portable claims whose issuer and integrity can be
  verified independently.
- **Generalizable primitive:** The builder holds proof and presents only what a
  verifier needs.
- **Burden removed:** Institution-bound records and unverifiable copied claims.
- **Buffalo Projects move:** Extend only after ordinary permissioned proof is
  pulled by employers, programs, or partners. Never imply that cryptographic
  provenance proves quality, truth, learning, or authorship.
- **Intent impact:** Builders can carry what they did and learned beyond the
  cohort without Buffalo Projects owning their identity.

### Agent interoperability without making the agent the product

[MCP tasks](https://modelcontextprotocol.io/specification/2025-11-25/basic/utilities/tasks)
represent deferred requests with durable state and result retrieval, though the
feature remains experimental. [Agent Skills](https://agentskills.io/specification)
package reusable methods, while
[OpenAI plugins](https://developers.openai.com/plugins) combine skills,
connections, and optional interfaces.

- **Actually enables:** Existing agents can invoke a product capability,
  retrieve deferred results, and reuse a maintained method.
- **Generalizable primitive:** Separate method, authenticated action, and
  user-facing product.
- **Burden removed:** Re-entering project context and learning another
  interface.
- **Buffalo Projects move:** Expose member-owned preparation and return
  contracts later; never expose “complete the cohort” or make installs the
  success metric.
- **Intent impact:** Buffalo Projects remains present in builders' existing
  tools while the irreplaceable outcome still occurs among people.

### A warning from human–AI research

A 2024 preregistered
[meta-analysis of 106 human-participant studies](https://www.nature.com/articles/s41562-024-02024-1)
found that human–AI combinations performed worse on average than the better of
humans or AI alone, with gains more evident in content creation than decision
tasks.

- **Actually enables:** Better product judgment about task allocation, not a
  technical capability.
- **Generalizable primitive:** Assign preparation and synthesis to machines;
  retain consequential judgment, responsibility, and social action with the
  right humans.
- **Burden removed:** None directly; it prevents false confidence in hybrid
  systems.
- **Buffalo Projects move:** Differentiate by testing whether the combined room
  beats ordinary human and AI alternatives, not assuming “human plus AI” is
  synergistic.
- **Intent impact:** Protects the mission from turning backstage AI into an
  unearned participant or authority.

## Project situation awareness

### Core thesis

Buffalo Projects can maintain a living, grounded interpretation of unfinished
work so that a builder explains it once and later corrects only what materially
changed or was misunderstood.

This is not a summary, profile, or chat memory. It is project situation
awareness: current artifact state, recent meaningful changes, open decisions,
failed attempts, dependencies, live edge, learning edge, source freshness,
privacy boundaries, and unknowns.

### Intent alignment

The capability is aligned only when it produces a more specific human room and
less re-explanation. It lets code, hardware, design, research, civic, creative,
and operator work enter the same cohort substrate.

If it stops at an intelligent project report, it competes with AI software and
misses the mission.

### Immediate user value

A builder shares a messy artifact or combination of artifacts and receives:

- a concise source-backed read of what exists;
- what changed recently;
- the likely consequential edge;
- what Buffalo Projects does not know;
- at most two questions capable of changing the next action;
- a privacy preview for any proposed room context;
- one useful private move even if no room is available.

They avoid a project pitch, application rewrite, status update, and repeated
orientation.

### Product competency

Buffalo Projects must reliably:

- recognize that several sources and physical objects belong to one project;
- normalize heterogeneous evidence without forcing category selection;
- distinguish source fact, builder statement, inference, conflict, and unknown;
- identify semantic changes rather than activity volume;
- retire stale interpretations;
- find the live project and learning edge;
- create minimal member, operator, room, helper, partner, and proof packets;
- preserve builder corrections without rewriting source truth;
- know when context is insufficient and remain silent.

A frontier competency is **counterfactual context acquisition**: determine
which unknown answer could change who should be involved or what the room
should prepare, then request only that information.

### Intelligence required

- Multimodal understanding across code, text, diagrams, images, screenshots,
  audio, video, measurements, and physical-object narration.
- Temporal comparison and semantic delta detection.
- Entity stitching across sources and collaborators.
- Contradiction and staleness detection.
- Uncertainty calibration.
- Context minimization by purpose and recipient.
- Learning-edge diagnosis.
- A hard “do not infer” boundary for authorship, ownership, intent, quality,
  capability, consent, and safety.
- Memory of corrected misunderstandings without converting them into permanent
  labels about the member.

### Enabling machinery

- A source graph joining artifacts through proposed and member-confirmed links.
- A provenance event log with stable source references, actor, timestamp,
  visibility, and freshness.
- A claim ledger that represents fact, statement, inference, conflict, and
  unknown separately.
- Temporal snapshots or source positions sufficient to answer “what changed?”
- Multimodal extractors followed by deterministic validators.
- A correction ledger with dependency propagation.
- Purpose-specific context projection.
- Background change listeners opened only under explicit project-level
  permission.
- Representative artifact and safe-refusal fixtures for regression testing.
- Cost and latency budgets that decide when to reuse, refresh, or abandon an
  interpretation.

The current artifact parsing, image/PDF extraction, projects, raw work events,
GitHub/Linear/Calendar/RSS/webhook sources, and WorkEntries provide substantial
leverage. A new vector database is not required for the first cohort.

### Resulting experience

The member sees:

> “This is what we think exists, this is what changed, and this is the decision
> now blocking a meaningful next move. We are uncertain about these two
> things.”

They correct one sentence. The accepted interpretation prepares the invitation,
room, peer context, artifact, and later outcome return. The project—not a
Buffalo Projects dashboard—carries the relationship.

### User coherence

The member understands only “my work.” They never manage sources, memories,
embeddings, integrations, summaries, or AI sessions.

The same project identity enters the room, anchors the intervention, produces
the return, and resumes next time.

### What becomes possible

- No-form entry from almost any work type.
- Cohorts composed around current reality rather than intake claims.
- Equal-quality preparation for physical and non-code work.
- Minimal safe context for outside contributors.
- Return after weeks or months without reconstructing history.
- Honest recognition that a prior blocker is already resolved.
- Later comparison of proposed intervention with actual project change.
- A foundation for every other frontier direction.

### Proof

Use four real artifacts: a repository, design/document, physical object, and
research/community project.

- Each builder approves or corrects the situation read.
- No interpretation requires more than two discriminating questions.
- All important claims retain provenance and type.
- One correction updates dependent preparation without restarting.
- Operator project-reconstruction time falls by at least half.
- No private source detail enters a room packet without explicit approval.
- Newly understood project reality changes at least one real preparation or
  composition decision.

### Hard problems

Artifact freshness, source identity, ownership, arbitrary format failure,
privacy of derived packets, faithful physical-work interpretation,
contradictory accounts, effortless correction, cost, latency, secret handling,
third-party material, bias toward legible digital activity, and the risk that
the system's framing narrows how the builder understands their own work.

## Reciprocal room compilation

### Core thesis

Buffalo Projects can assemble a temporary human system in which every
participant has a credible reason to be present, can both give and receive, and
can begin consequential work immediately.

This goes beyond matching. The product composes projects, people, learning
edges, time, intervention sequence, access, equipment, attention, and fallback
into one viable room.

### Intent alignment

The room is the center of the mission. Reciprocal composition makes belonging
and learning emerge from real contribution rather than networking,
similarity, prestige, or engagement.

The system prepares the human conditions. It never replaces the human acts of
showing up, teaching, deciding, making, redirecting, and vouching.

### Immediate user value

The builder receives one invitation explaining:

- why this exact room may change their work;
- what Buffalo Projects believes the room can help with;
- where their experience may matter to another project;
- what context will be shared;
- what will be ready;
- what remains theirs to bring or decide;
- what happens if the proposed fit changes.

The operator receives a ready-to-correct composition and exception set, not a
pile of applications.

### Product competency

Buffalo Projects must reliably:

- infer demonstrated capability from work rather than titles;
- find bounded give/get relationships across different domains;
- allocate scarce human attention;
- ensure no one attends only to extract;
- distinguish a stable cohort member from a one-time outside contributor;
- sequence interventions whose outputs unlock other work;
- protect productive solitude;
- repair the room after cancellation, no-show, changed project, or failed
  prerequisite;
- decline to form a room when no credible reciprocal composition exists.

Two frontier competencies matter:

1. **Room counterfactual simulation:** determine what becomes impossible if a
   person, capability, machine, or decision is missing.
2. **Recovery-first composition:** prepare viable substitutions and degraded
   modes before the most likely failure occurs.

### Intelligence required

- Demonstrated-capability and current-need inference.
- Cross-domain method translation.
- Reciprocal graph and multi-party composition reasoning.
- Constraint satisfaction across schedule, equipment, privacy, safety,
  accessibility, effort, and room size.
- Learning-edge and intervention-intensity selection.
- One-way extraction and helper-fatigue detection.
- Social risk and isolation reasoning without personality scoring.
- Scenario generation and adversarial critique.
- Calibrated refusal when plausible semantic fit lacks operational truth.

### Enabling machinery

- A private, session-specific give/get projection over project evidence,
  explicit offers, learning edges, availability, and prior returns.
- A constraint search layer that generates several viable room candidates.
- Independent specialist passes for reciprocity, readiness, privacy,
  accessibility, safety, learning, and missing capacity.
- An operator decision ledger recording why a proposal was accepted or
  rejected.
- Purpose-specific room previews and consent.
- A compiled run sheet with preparation, intervention order, fallback, and
  closeout.
- Cancellation and substitution logic.
- Ephemeral room state that expires with the session.
- Outcome joins that test whether a proposed edge became a real act and change.

The current cohort, session, membership signals, check-ins, work history,
operator console, invites, and vouches can support a manual first compiler.
The current exposure of full membership/application context to roommates must
be replaced with an explicit room-safe projection first.

### Resulting experience

The builder sees:

> “You are in Tuesday's room because Eli can test the deployment edge you
> identified, and your interview experience can help Nia run the field test she
> has been avoiding.”

At 469, work begins. Nobody browses participants, reads match scores, or
performs a project-status round.

### User coherence

The member experiences one prepared room—not a matcher, planner, recommendation
engine, helper marketplace, or social graph.

Their control remains predictable: approve the project edge, preview
disclosure, accept the room, choose availability in the moment, and confirm
what happened.

### What becomes possible

- Heterogeneous rooms outperform topic-matched groups.
- Novices contribute meaningfully beside experienced builders.
- Stable cohorts invoke one-time outside capacity without becoming events.
- The room adapts to changing projects rather than forcing a curriculum.
- The operator can run more rooms without inventing every relationship.
- Repeated reciprocal work forms durable Buffalo relationships.
- A distinct facilitation quality can later be taught to additional hosts.

### Proof

Use six to eight builders to generate three possible four-to-six-person rooms.

- The operator chooses one and records why.
- Every member accepts a credible give and receive reason.
- A real or simulated cancellation triggers a viable repair.
- Every member gives and receives one bounded intervention.
- At least two interventions materially change work.
- No participant says the stated contribution or need was fabricated.
- The room beats an ordinary coworking block with manual introductions.

### Hard problems

Cold-start capability truth, sparse availability, prestige and domain bias,
social safety, overusing generous participants, explaining fit without leaking
private context, bad-match recovery, no-shows, fairness, avoiding private
ranking psychology, preserving spontaneity, and keeping operator judgment
without recreating operator administration.

## Restorable workbench

### Core thesis

Buffalo Projects can make digital and physical work resume as one prepared
state. A builder walks into 469 and the relevant artifact, environment,
material, machine condition, storage, access, and first action are ready.

The new power is not a makerspace booking system. It is treating setup,
preflight, restoration, and failure recovery as product responsibilities.

### Intent alignment

This makes physical place and repeated participation irreplaceable. It values
code, fabrication, research, design, craft, media, and mixed projects equally.

The system prepares the bench; the builder and peers perform the meaningful
work and learn how it works.

### Immediate user value

- A first-time builder reaches a safe work state within two minutes.
- A returning builder resumes within five.
- Files open, dependencies work, materials are located, and required
  prerequisites are visible before the session.
- A confidential project can remain on-device while a builder-approved context
  packet prepares the room.
- If the ideal setup fails, a known manual or substitute path already exists.

### Product competency

Buffalo Projects must reliably:

- preflight heterogeneous artifacts;
- run untrusted code without production credentials;
- validate files, formats, dimensions, and dependencies;
- snapshot and restore digital environments;
- associate physical objects, files, settings, materials, and storage;
- maintain current equipment and consumable truth;
- enforce human safety authorization;
- operate critical room functions offline;
- capture selected before/after evidence without ambient recording;
- preserve a precise next starting condition;
- recover gracefully when recognition, network, source, or equipment fails.

### Intelligence required

- Artifact and environment diagnosis.
- Relevant prerequisite discovery.
- Safe command and transformation selection.
- Physical-object and digital-state association.
- Semantic before/after comparison.
- Distinguishing visible difference from meaningful progress.
- Knowing which hard setup step is itself the learning and must not be removed.
- Equipment, material, access, and safety uncertainty.
- Failure-mode prediction and substitute selection.

### Enabling machinery

- Expiring isolated microVMs with default-deny secrets and outbound writes.
- Reproducible environment definitions and snapshots.
- File-format validators and project-specific preflight adapters.
- A local-first room scratch state with eventual synchronization.
- Signed QR handoffs for projects, stations, and capture moments.
- An operator-maintained readiness source before any automated inventory.
- Deliberately armed photo, measurement, file, or voice capture.
- A visible recording indicator and raw-capture deletion policy.
- Print and host-operated fallback for every critical function.
- A return adapter that attaches confirmed files, photos, measurements, and
  settings to the existing project.

### Resulting experience

The builder arrives carrying a laptop or object. A human expects them. The
bench, source, materials, and first action are ready. Their phone can remain in
a bag while work proceeds.

At departure, they confirm what mattered and where the project should restart.
Returning feels like reopening a paused studio rather than beginning again.

### User coherence

The builder understands “my work has a place here.” They never manage sandbox
snapshots, equipment records, object IDs, sync state, or captured telemetry.

The workbench is the physical expression of the same promise, not a second
makerspace product.

### What becomes possible

- Cohort time begins at the meaningful edge.
- Physical work becomes as legible and continuous as digital work.
- Sensitive work can use local or derived context rather than central upload.
- Mixed digital/physical projects resume across weeks.
- Members share reproducible starting states.
- The room can support increasingly specialized project types without
  becoming a reservation interface.
- A future 469 room can feel responsive without ambient surveillance.

### Proof

Use one code project, one design/file project, and one physical prototype.

- Each reaches a prepared state before the member arrives.
- All three begin useful work within ten minutes.
- One intentionally broken dependency triggers a viable fallback.
- No production credential or private context leaks.
- The physical project captures a member-confirmed before/after and restart
  state.
- Network loss does not block core arrival or closeout.
- Members prefer the preparation to ordinary setup without feeling that the
  system did the learning for them.

### Hard problems

Security of untrusted artifacts, secret detection, cost, snapshot freshness,
unsupported formats, on-device versus cloud boundaries, physical identity
without tracking, storage and loss, equipment maintenance, safety liability,
offline conflict resolution, accessibility, explicit capture, manual fallback,
and preventing 469 from becoming a technology showroom.

## Bounded human capability mesh

### Core thesis

Buffalo Projects can turn one live project edge into one accepted, prepared,
time-bounded human contribution—without making the builder search, the helper
join a platform, or either person accept an ambiguous mentorship relationship.

The new power is not “find an expert.” It is safely invoking human capability:
identifying the real human-sized edge, minimizing context, finding a credible
route, obtaining mutual consent, protecting effort, and closing the result.

### Intent alignment

This lets Buffalo's latent experience enter real cohort work and lets
contribution create belonging. It makes the community larger than the people
present without replacing the matched cohort with a marketplace.

An agent may prepare the request, but the value is accountable human judgment,
lived experience, demonstration, trust, and follow-through.

### Immediate user value

The builder receives:

> “Morgan accepted a fifteen-minute intervention at 469 Wednesday at 7:20.
> They have the board layout and exact decision. Bring the prototype.”

Or they receive a truthful decline, redirect, missing prerequisite, or
no-capacity result by a known deadline.

The helper receives one understandable request with effort, authority,
confidentiality, expected return, and stop point already defined.

### Product competency

Buffalo Projects must reliably:

- identify what specifically requires human judgment or demonstration;
- construct one answerable, bounded request;
- infer relevance from demonstrated work without inferring willingness;
- find a warm path without exposing a social graph;
- screen conflicts, confidentiality, employer restrictions, and authority;
- support accept, narrow, redirect, decline, expire, cancel, and no-show;
- place the person into the exact useful intervention window;
- protect helpers from repeated burden and scope creep;
- return the contribution and project change to both people;
- learn future help boundaries without creating public availability.

### Intelligence required

- Human-sized edge and prerequisite detection.
- Demonstrated capability inference.
- Relationship-path and social-cost reasoning.
- Effort, authority, confidentiality, and conflict analysis.
- Helper burden and reciprocity reasoning.
- Request-quality evaluation.
- Intervention timing.
- Recognition that a method, artifact, another solo attempt, or no action is
  preferable to summoning a person.
- Causal humility about whether the contribution changed the work.

### Enabling machinery

- A private capability-and-willingness graph with explicit freshness.
- A **help envelope** containing one edge, artifact excerpt, requested
  intervention, effort, place, expected return, permission, and expiry.
- Separate builder, operator, and helper approvals.
- Short-lived helper-safe access.
- A durable lifecycle:

  ```text
  proposed
  → builder approved
  → operator routed
  → accepted | narrowed | redirected | declined | expired
  → attempted
  → returned
  → both sides confirmed
  → closed
  ```

- Calendar free/busy only when separately granted; availability never implies
  willingness.
- Conflict and confidential-topic screening.
- One-use helper response without an account.
- Contribution and attribution return.
- Burden telemetry visible only to the operator.

Existing project invites, contribution requests, membership signals, work
evidence, vouches, tokens, and WorkEntries can support a manual first version.

### Resulting experience

The builder signals “another person would matter.” They approve the exact
context to share and then stop coordinating.

The next meaningful update is an accepted intervention or an honest reason it
cannot happen. The helper arrives already oriented, contributes within bounds,
and leaves without becoming the room's support desk.

### User coherence

To the builder, this is simply the prepared room containing the missing
person. To the helper, it is one worthwhile Buffalo project request.

Neither sees a directory, marketplace, relationship graph, match score, or
mentor product.

### What becomes possible

- Alumni and practitioners contribute without recurring programs.
- Small cohorts access capability not present in the room.
- Experts remain builders rather than permanent helpers.
- Redirects teach Buffalo Projects where capability actually resides.
- Warm introductions become repeatable without becoming transactional.
- Community relationships form through consequential work.
- A later cohort can invoke proven human judgment at the exact moment needed.

### Proof

Operate ten help envelopes within and just beyond one cohort.

- At least six yield accept, narrow, or useful redirect.
- Helpers understand the request without another project call.
- At least three interventions happen and two change work.
- No helper receives unapproved context or exceeds the effort boundary.
- One redirect preserves the request without builder restart.
- One helper opts into another bounded request.
- The process outperforms ordinary direct messages after counting operator
  labor.

### Hard problems

Trusted supply, warm-path discovery, social equity, conflict screening,
confidentiality, compensation, response guarantees, burden limits, cancellation,
scope creep, attribution, disputed advice, founder relationship dependence,
and preventing demonstrated capability from becoming a prestige score.

## Reality acquisition and physical-social actuation

### Core thesis

Buffalo Projects can cause an external prerequisite for useful work to become
real: recruit the user, obtain the stakeholder answer, reserve the machine,
acquire the material, prepare the test, secure the place, or verify the
opportunity—then bring that reality into 469.

The product accepts responsibility for a bounded result by a date rather than
returning a checklist, recommendation, or plan.

### Intent alignment

This makes 469 a place where Buffalo's people, institutions, tools, materials,
and real conditions enter unfinished work. Builders learn through consequence,
not only advice.

The system handles coordination. The builder and cohort retain judgment,
performance, interpretation, and responsibility.

### Immediate user value

A member names one uncertainty or missing prerequisite and later receives:

- confirmed target users rather than “talk to users”;
- a material sample and qualified machine block rather than a facility list;
- an authority's answer rather than a research path;
- a prepared deployment environment rather than setup instructions;
- an accepted local pilot or reviewer rather than an opportunity dashboard;
- a truthful failure and viable substitute before traveling to 469.

### Product competency

Buffalo Projects must reliably:

- convert a project edge into the smallest consequential external action;
- define what evidence would change the decision;
- identify the actual person, resource, authority, or environment required;
- verify current capacity, terms, readiness, and dependencies;
- perform low-judgment preparation and transformation;
- obtain approvals at spending, disclosure, safety, and irreversible-action
  boundaries;
- coordinate people, objects, time, access, and response;
- detect and repair failure before the member arrives;
- return evidence, terms, and attribution;
- know what it can and cannot responsibly promise.

Exception management—not happy-path automation—is the differentiating
competency.

### Intelligence required

- Discriminating experiment and intervention design.
- Dependency decomposition and critical-path reasoning.
- Resource, authority, readiness, and trust identification.
- External-source freshness.
- Cost, safety, accessibility, legal, ownership, and reputational reasoning.
- Structured response interpretation.
- Substitute and degraded-mode selection.
- Evidence evaluation against a pre-agreed threshold.
- Recognition that another night of making is better than premature exposure.

### Enabling machinery

- A bounded outcome contract: result, deadline, evidence, authority, cost
  ceiling, disclosure, and stop conditions.
- Durable workflows with waits, retries, idempotency, deadlines, cancellation,
  and explicit compensation behavior.
- Verified-capacity records with source, owner, prerequisites, and expiry.
- Approval gates for outreach, reservation, spending, source writes,
  publication, and external disclosure.
- Purpose-specific partner and participant packets.
- Scheduling, notification, response, and substitution adapters.
- Safe artifact conversion or execution environments.
- An exception-only operator queue.
- Action receipts, two-sided outcome returns, and operating-cost telemetry.
- Manual fallback and relationship ownership for every external dependency.

The existing queue, email, notifications, Calendar, opportunities, project
invites, webhooks, idempotent external writes, and WorkEntries can support
manual proofs. A true durable workflow system is earned when several real
actions wait across days and external failures.

### Resulting experience

The member asks:

> “I need to know whether this enclosure can be fabricated before Tuesday.”

The next update is:

> “The file passed preflight. The material, machine, and operator are confirmed
> for Tuesday. Bring the fastening hardware.”

Or:

> “The material cannot arrive. We held the session and prepared this substitute
> fit test. Approve or release it.”

There is no project-management dashboard between request and result.

### User coherence

This is the prepared room fulfilling the same promise at greater depth. The
member sees the outcome Buffalo Projects accepted, the truthful readiness
state, the few decisions only they can make, and the returned reality.

They never browse experts, machines, institutions, programs, events, or
opportunities.

### What becomes possible

- Cohorts begin with evidence rather than speculation.
- Builders without institutional knowledge gain practical access.
- Physical, civic, research, and community projects receive parity with code.
- Temporary micro-labs assemble around a cohort.
- Local users and stakeholders become part of project learning.
- Ready projects cross into pilots, public use, paid work, or maintenance
  without turning every project into a startup.
- 469 becomes where fragmented Buffalo capacity becomes usable.

### Proof

Accept five different bounded outcomes: user test, physical resource, expert or
authority answer, field/deployment test, and opportunity-readiness check.

- At least three cross into real external state.
- Two materially change a project decision or artifact.
- One expected failure is detected and repaired before arrival.
- No participant, disclosure, spend, or safety condition surprises the builder.
- One outside actor independently returns the result.
- Operator time concentrates on judgment and relationships rather than chasing.
- The system reports its full operating cost.

### Hard problems

External unreliability, legal and physical liability, compensation, spending,
refunds, resource scarcity, institutional timing, test validity, participant
rights, provider incentives, access equity, artifact custody, partial
execution, relationship damage, founder heroics, integration maintenance, and
operations that may scale linearly even if the software does not.

## Project apprenticeship

### Core thesis

Buffalo Projects can make peer intervention reliably produce greater member
capability, not merely a repaired artifact.

The product distinguishes:

```text
someone solved it
→ I watched it
→ I understand it
→ I performed it
→ I transferred it
→ I can now help another builder
```

The project remains the curriculum. There is no generic course, skills
dashboard, quiz ladder, or AI tutor at the center.

### Intent alignment

This is the most direct expression of “learn and build together.” Human peers
contribute situated judgment and demonstration. The builder performs the work.
Buffalo Projects prepares the right assistance level, preserves the learning
edge, and creates a later opportunity to demonstrate transfer.

### Immediate user value

When a member needs help, they can receive the form that protects the intended
learning:

- diagnose beside me;
- show me once, then let me repeat it;
- ask questions while I work;
- critique the decision, not the implementation;
- give me a smaller analogous case;
- watch me explain it back;
- let me help someone else with a nearby edge.

The member leaves with changed work and a concrete understanding of what they
can now do without the helper.

### Product competency

Buffalo Projects must reliably:

- identify capability edges from live projects;
- distinguish completion, assistance, comprehension, independent performance,
  transfer, and teaching;
- select an assistance level that reduces dependence;
- help peers teach without making them instructors;
- preserve useful mistakes instead of preventing them all;
- create timely opportunities for repetition in later real work;
- recognize transfer across different project contexts;
- move members from receivers to contributors;
- retire assistance once it is no longer needed;
- avoid making private capability evidence into a permanent label.

A frontier competency is **assistance-dependency detection**: notice when a
model or peer repeatedly performs the key judgment while the builder cannot,
then change the next intervention from “do” to “teach, pair, critique, or
rehearse.”

### Intelligence required

- Underlying concept and judgment diagnosis.
- Prior-knowledge and misconception inference.
- Assistance-intensity selection.
- Recognition of copying versus understanding.
- Practice and transfer-case design.
- Cross-project analogy.
- Tacit, embodied, and unsafe knowledge boundaries.
- Evidence-based capability updating.
- Recognition that not every project edge should become an explicit learning
  objective.

### Enabling machinery

- A private, evidence-linked capability-edge map rather than a skill taxonomy.
- Intervention modes such as fix, demonstrate, pair, coach, critique,
  independent attempt, teach-back, and transfer.
- An assistance contract selected by builder and helper.
- Builder-confirmed learning reflections grounded in the artifact.
- Later-work detection of analogous practice opportunities.
- Small isolated practice environments only when the real artifact is too risky
  or costly.
- Peer confirmation of performed capability.
- Expiry and revision of stale evidence.
- Evaluation joined to later independent action, not session satisfaction.
- Public-proof separation so capability remains private unless the builder
  chooses otherwise.

### Resulting experience

A peer could repair a deployment problem in five minutes. Instead, they
demonstrate one diagnostic move and let the builder complete the repair.

Weeks later another project presents an analogous failure. The builder handles
it independently, then helps a newer member recognize the same pattern. Nothing
calls this a lesson or awards a badge.

### User coherence

Learning never becomes a separate workflow. Real work exposes an edge, the
human intervention changes the work, the builder performs the method, and
later work reveals whether it transferred.

The member still understands only their work, the room, and what changed in
both the artifact and their own capability.

### What becomes possible

- Cohorts increase independence rather than provide recurring rescue.
- Novices become contributors within weeks.
- Project-native apprenticeships emerge without school infrastructure.
- Experts' judgment compounds through other people.
- Cohort composition improves from demonstrated capability.
- Builders can eventually carry credible evidence of what they have performed.
- The community becomes less dependent on any single expert or founder.

### Proof

Choose three real interventions where the helper could simply do the work.

- Each builder selects and receives an assistance mode.
- The artifact changes through the builder's action.
- The builder can explain why the change worked.
- Within three weeks, at least two builders perform the capability on a
  materially different case without the original helper.
- One builder contributes the capability to another project.
- Repeated requests for the same rescue decline.
- No public score, badge, or decontextualized test is needed.

### Hard problems

Competence inference, confidence versus capability, tacit knowledge, unsafe
practice, helper teaching burden, humiliation and power dynamics, transfer
validity, reductive taxonomies, inaccessible practice, model and expert
dependency, preserving exploration, and the temptation to optimize only
legible learning.

## Permissioned project continuity

### Core thesis

Buffalo Projects can remember a project as changing, contested reality across
sources, rooms, people, and time—then reappear only when that memory can remove
work or prepare a consequential human moment.

This is not generic AI memory or passive activity monitoring. It is a
permissioned temporal account of what was believed, why, what the builder
corrected, what action was accepted, what reality returned, what became stale,
and what should be forgotten.

### Intent alignment

Continuity lets a recurring cohort compound without weekly reporting,
engagement machinery, or institution-owned records. The builder can move
through classes, events, jobs, programs, and projects while retaining custody
of the work and relationships.

The product remains quiet during healthy independent work and returns when a
person, place, or unresolved commitment becomes useful.

### Immediate user value

- A returning builder does not reconstruct the project.
- A session begins from material changes rather than status updates.
- Pending human and external commitments do not disappear.
- A source change can retire an obsolete blocker before the builder arrives.
- The member can inspect what Buffalo Projects believes and why.
- Revoking a source or project boundary stops future observation and
  invalidates pending derived actions where possible.
- The next starting state exists immediately after every session.

### Product competency

Buffalo Projects must reliably:

- ingest selected changes from several source types into one project history;
- handle out-of-order, duplicate, partial, and missing events;
- distinguish observed activity from meaningful change;
- track supersession rather than overwrite contradictory truth;
- attach permission, audience, purpose, and retention to derived context;
- recognize stale decisions and reopened edges;
- wait for people, sources, dates, and external responses;
- decide whether a change warrants preparation, one question, a room, or
  silence;
- return outcomes to the project's existing home;
- delete or irreversibly redact sensitive data within clearly stated limits.

### Intelligence required

- Temporal and causal-order reasoning.
- Semantic delta and threshold detection.
- Source reliability and freshness judgment.
- Contradiction preservation.
- Project-specific silence rules.
- Recognition of healthy solitude versus a human-intervention moment.
- Memory selection and retirement.
- Recipient- and purpose-specific context minimization.
- Correction propagation.
- Honest explanation of what revocation cannot undo after another person has
  received information.

### Enabling machinery

- A common event envelope with stable ID, type, source, subject, occurred time,
  observed time, provider reference, actor, consent grant, payload digest, and
  derivation links.
- Idempotent ingestion, signature verification, re-fetch, and out-of-order
  handling.
- An append-aware provenance and supersession graph rather than generic vector
  memory.
- Source snapshots sufficient for before/after comparison.
- Purpose-bound access contracts and audience serializers.
- Durable waits for human, source, calendar, and external events.
- A project-specific intervention policy and quiet period.
- A revocation and retention worker that invalidates derived packets, caches,
  and pending actions.
- A local-first session scratchpad that syncs confirmed returns later.
- A member-visible audit and correction path.

The existing `RawWorkEvent`, source adapters, WorkEntries, idempotency,
Firestore, and webhook infrastructure are the correct starting point. Full
event sourcing or a wholesale local-first rewrite is not.

### Resulting experience

The member returns after two weeks and sees only:

> “The user test changed the onboarding edge. Thursday's room is now prepared
> around activation rather than copy. Is that true?”

They correct or accept it. No one asks for a weekly update.

Between sessions, Buffalo Projects remains absent unless an explicitly allowed
change creates a viable invitation or requires a consequential decision.

### User coherence

The builder experiences one continuous project, not a Buffalo Projects memory,
activity timeline, notification center, or synchronization product.

The project has a truthful current state, a reason for the next room, and a
place to resume. Memory is valuable only when it improves those three things.

### What becomes possible

- The room begins every week from new truth.
- Event and institutional work can continue without custody transfer.
- Alumni re-enter a project or cohort without retelling history.
- Human interventions can wait and resume for days.
- Quiet project-level invitations can eventually arrive at the right moment.
- Source context can power other agents without duplicating product state.
- Buffalo Projects can evaluate longitudinal project and capability changes.
- The community develops memory without a feed or public archive.

### Proof

Track four projects across three sessions using at least three source types.

- Duplicate and out-of-order events do not create duplicate state.
- The system identifies a material change and remains silent on irrelevant
  activity.
- A builder corrects one stale inference without restarting.
- A revoked source stops new reads and invalidates one pending derived packet.
- Every session resumes from an accepted starting state.
- No routine status form is needed.
- At least one composition or intervention changes because the temporal
  understanding changed.

### Hard problems

Deletion versus append-only history, inferred sensitive data, stale
permissions, third-party residue, source outages, webhook ordering, physical
work with sparse events, false-positive intervention, memory poisoning,
conflicting participant accounts, schema evolution, retention costs, member
comprehension, and avoiding productivity surveillance.

## Community capability foundry

### Core thesis

Buffalo Projects can learn which human interventions and operating methods
repeatedly change work, then preserve them as maintained community capability:
instructions, scripts, fixtures, templates, jigs, reference designs, evaluation
cases, or explicit paths back to a person and place.

The new power is not a knowledge base or prompt library. It is converting
observed communal success into a reusable, tested capability with provenance,
limits, maintainership, and expiry.

### Intent alignment

Buffalo's builder scene currently loses memory when an event or cohort ends.
This capability lets each cohort leave the next one more capable while keeping
the human room, real artifact, and source community primary.

A released skill or tool is residue from communal work, never a replacement
for Buffalo Projects.

### Immediate user value

After a useful intervention:

- the member receives a proposed before/after return instead of writing a recap;
- the contributor receives accurate attribution without becoming permanently
  available;
- the next analogous project can receive a proved method rather than generic
  advice;
- repeated setup and operator work begins to disappear;
- cases outside the method's safe boundary route back to a person.

### Product competency

Buffalo Projects must reliably:

- capture member-confirmed before/after reality;
- distinguish participation, contribution, decision, attribution, and causal
  claim;
- detect repeated methods across different projects;
- abstract a reusable procedure without leaking private context;
- identify prerequisites, non-applicable cases, failure states, and human
  escalation;
- package scripts, templates, fixtures, physical instructions, and reference
  assets;
- test the method against prior and new project cases;
- assign a maintainer, verified environment, review date, and expiry;
- detect community needs that should become a shared project or physical tool;
- revise or retire capability from returned evidence.

### Intelligence required

- Outcome and artifact-delta comparison.
- Causal humility and attribution reasoning.
- Pattern mining over sparse, permissioned examples.
- Method abstraction across project domains.
- Privacy-safe de-identification.
- Evaluation-fixture generation and human validation.
- Transfer and non-applicability detection.
- Environment and dependency compatibility.
- Recognition that a method remains tacit or person-dependent.
- Latent-overlap detection across current project needs.

### Enabling machinery

- A member-confirmed outcome receipt linked to before/after sources.
- Separate participant, contributor, decision-maker, and attribution fields.
- Intervention-to-outcome joins.
- A method-candidate queue for operator and contributor review.
- Versioned skill or toolkit bundles containing purpose, prerequisites,
  process, scripts/assets, examples, failures, and escalation.
- De-identified real fixtures and safe-refusal cases.
- A model-independent evaluation harness.
- Maintainer, verified-date, environment, license, and expiry contracts.
- Usage joined to later returned reality.
- A coalition contract for shared tools: ownership, contribution, licensing,
  maintenance, and exit.
- A retirement path and provenance lineage.

Existing WorkEntries, evidence, vouches, `project.md`, MCP, repository files,
and public/private boundaries provide leverage. A marketplace, generalized
skill registry, or new entity for every method is not required.

### Resulting experience

A later builder reaches a familiar fabrication edge. Buffalo Projects brings
the tested jig, method, known failure conditions, and—only if needed—the person
who helped prove it.

Members never browse a content library or maintain skill profiles. The
community simply appears more capable than it was before.

### User coherence

Every preserved method returns through a live project and prepared room. It
does not create a separate learning product, knowledge product, or agent
product.

The member sees: “this room already knows how to begin, and it knows where the
method stops.”

### What becomes possible

- Later cohorts inherit real operational capability.
- Operator knowledge stops living only in Jacob's head.
- Successful practices survive individual availability.
- Repeated needs become shared tools, datasets, fixtures, or reference designs.
- Members become maintainers of community assets.
- Buffalo Projects can release open-source tools, skills, MCP resources, or
  physical public goods rooted in real Buffalo work.
- The scene develops a visible, earned memory of what it can do.
- Collective projects emerge where several members share one missing
  capability.

### Proof

Choose one method observed in at least three real interventions.

- Contributors approve the abstraction and attribution.
- Private context is removed without losing the method.
- The method passes three representative fixtures and refuses one unsafe or
  mismatched case.
- A named maintainer accepts review and expiry.
- A later project uses it successfully or reaches the encoded human boundary.
- The result reduces preparation or enables action without reducing member
  learning.

### Hard problems

Sparse evidence, causal overclaiming, attribution disputes, de-identification,
licensing, community credit, maintainer burden, environment drift, evaluation
quality, hidden tacit knowledge, skill bloat, stale safety practices,
marketplace pressure, and packaging generated documentation before a method is
actually proved.

## Accountable agency and outcome learning

### Core thesis

Buffalo Projects can safely perform more work on a member's behalf because
every consequential action is purpose-bound, inspectable, interruptible,
recoverable, and evaluated against what reality returned.

The new power is not “autonomous agents.” It is accountable agency:

```text
evidence
→ proposal
→ exact permission
→ guarded execution
→ receipt
→ returned reality
→ correction and evaluation
```

This control plane lets the other frontier competencies become reliable
without exposing their complexity to the member.

### Intent alignment

The mission requires ambitious backstage automation but human ownership of
intent, consent, social judgment, safety, and consequential decisions.

Accountable agency removes preparation and coordination while preserving that
boundary. Outcome learning makes the system better at preparing human rooms,
not better at replacing them.

### Immediate user value

- Buffalo Projects asks fewer, more consequential questions.
- Low-risk preparation completes without supervision.
- The member sees exactly what a sensitive action will disclose or change.
- One correction propagates without restarting.
- Failed or partial actions return a truthful recovery state.
- Repeated mistakes and unnecessary questions decline across sessions.
- The operator sees only high-value exceptions rather than every healthy step.

### Product competency

Buffalo Projects must reliably:

- classify actions by reversibility, disclosure, cost, safety, and social
  consequence;
- construct addressable proposals with exact arguments and expiry;
- authorize actor/action/resource/context at execution time;
- pause and resume across human approvals;
- run independent checks before and after consequential tool use;
- execute idempotently and prevent duplicate side effects;
- trace evidence, decisions, actions, and results end to end;
- compensate or recover after partial failure;
- turn corrected real cases into regression fixtures;
- compare versions, models, prompts, policies, and room proposals on complete
  workflow behavior;
- detect founder heroics and unsupported automation.

### Intelligence required

- Action-risk and reversibility reasoning.
- Context minimization and policy interpretation.
- Uncertainty and conflict calibration.
- Self-critique across project, privacy, reciprocity, learning, logistics,
  safety, and outcome lenses.
- Escalation-quality judgment.
- Failure classification and recovery planning.
- Outcome and correction attribution.
- Selection among model, deterministic rule, operator, peer, or silence.
- Recognition that model confidence is not real-world validation.

### Enabling machinery

- A proposal/action/receipt envelope containing actor, resource, purpose,
  source facts, model inferences, exact arguments, authority, expiry, and
  idempotency key.
- Explicit audience serializers and a compact policy evaluator.
- Durable approval, signal, cancellation, and result state.
- Pre- and post-action guardrails.
- Specialist backstage workers for artifact, room, privacy, learning,
  logistics, safety, and failure pre-mortems, all returning to one operator
  synthesis.
- A distributed trace linking source read, model call, policy decision, tool
  call, external response, human correction, and outcome.
- An exception queue with confidence and reason, not a universal health score.
- Representative real and adversarial fixtures.
- Champion/challenger evaluation before changing model or policy behavior.
- An operating-burden ledger measuring manual minutes, corrections, retries,
  cost, and unresolved failures.
- A privacy simulator that renders what each realistic actor would see.

### Resulting experience

The member does not meet an agent. They experience:

- a prepared response grounded in their work;
- one clear consent checkpoint when another actor or source is involved;
- long quiet periods while routine work completes;
- an exact explanation when their judgment is needed;
- a finished result and honest account of anything that failed.

The operator receives fewer than a handful of consequential exceptions for a
small room, each with evidence and a recovery option.

### User coherence

Internal complexity is allowed because control remains consistent:

- Buffalo Projects proposes before it takes consequential action.
- It explains what it used and what will happen.
- The member can correct, narrow, decline, revoke, or stop.
- Successful work appears where the project already lives.
- Failure does not strand the member inside an internal workflow.

This is one trust behavior across every capability, not a separate AI-control
product.

### What becomes possible

- Buffalo Projects assumes substantially more preparation and coordination.
- Multiple specialist workers improve one room without visible agent theater.
- External actions can be safely delegated through future MCP/plugin surfaces.
- The operator can support more cohorts without losing judgment.
- System behavior improves from real corrected cases.
- Privacy and permission become inspectable product advantages.
- New providers and models can be adopted without resetting evaluation truth.
- The community can trust capability expansion because failures and limits stay
legible.

### Proof

Instrument one prepared-room workflow end to end.

- Every derived claim has source type and provenance.
- Every consequential action has a specific proposal and approval.
- One approval pauses and resumes without re-entry.
- A simulated duplicate does not repeat an external action.
- A simulated partial failure produces the expected recovery.
- A privacy fixture catches the current roommate-application leak class.
- The operator sees fewer than five true exceptions for a six-person session.
- A corrected case becomes a regression fixture and prevents recurrence.
- Members reach the room with less work and can accurately predict what others
  will see.

### Hard problems

Policy-model mismatch, hidden sensitive data in traces, incomplete revocation,
approval fatigue, workflow and model versioning, nondeterminism, stale
proposals, compensating external actions, trace retention, evaluator bias,
false confidence from model graders, cost, latency, exception overload,
security of agent tools, and preserving human authority without recreating
manual review of every step.
