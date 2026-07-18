# Product Ontology and Research Brief

Status: research-first working artifact
Audited: 2026-07-14
Scope: current product ontology, implementation drift, and the questions that
must be answered before choosing the next product shape.

The complete ambition and agent-frontier question bank lives in
`docs/internal/ambitious-product-research-questions.md`.

This document does not change the mission or authorize a feature roadmap. It
separates what Buffalo Projects is today from hypotheses about what it could
become, so market evidence can change the whole product rather than merely
decorate the current cohort thesis.

## Verdict

**Research-first.** Buffalo Projects has a mature private work-record substrate
and a newly implemented cohort shell, but no cohort has run and the central
causal chain is not yet represented in the data model:

```text
event -> cohort -> session -> work/help -> record -> opportunity -> stays here
```

The code can form a room, schedule sessions, and collect weekly check-ins. It
cannot yet say which work happened because of a cohort or session, which help
changed the work, which speaker or partner mattered, or which opportunity
followed. The promised "scene memory" therefore cannot be derived from the
current model.

The market premise also moved. GoodGrowth and UB Forge now occupy substantial
parts of the proposed room. Buffalo Projects should not choose features until
it learns whether its category is a builder cohort, a work-and-opportunity
continuity layer, infrastructure for other programs, or a different system.

## Evidence contract

### Source order

1. Live founder direction in this conversation.
2. Code, tests, routes, and rendered behavior for implementation truth.
3. `MISSION.md` and `POSITIONING.md` for the committed product head.
4. `STRATEGY.md` and `structure.md` for the intended model.
5. `FORWARD.md` for current order, subject to code and Git truth.
6. `DOMAIN.md` and `WORK-SPEC.md` for data and record vocabulary.
7. Current primary market sources.

### Current state

- **Observed:** no cohort has run and no user demand is proven.
- **Observed:** the current branch is `chore/cohort-first-prune` at `90a81cae`;
  local `main` and `origin/main` are at its parent, `999d273c`.
- **Observed:** the cohort application, operator selection, room, session, and
  weekly check-in paths exist on the current branch.
- **Observed:** project, work-entry, public record, JSON, MCP, CLI, ingestion,
  and vouch substrate is substantially built.
- **Observed:** the matching service was deleted in the current branch.
  Operators manually select four to six applicants.
- **Observed:** events, opportunities, discovery, and public records exist in
  different degrees, but they do not form one connected product loop.

### Research freshness

- AI capability claims expire after 30 days.
- competitor and ecosystem claims expire after 90 days.
- interview evidence records the participant, segment, date, and observed
  behavior or direct statement.
- every conclusion is labeled `observed`, `researched`, `inferred`, or
  `speculative`.

## Canonical current ontology

### Product levels

| Level | Current meaning | Truth state |
| --- | --- | --- |
| Mission | Help WNY builders learn and build together so they keep building here. | Committed, unproven. |
| Present offer | A free room of four to six builders, weekly, with someone who has done it. | Implemented shell; never run. |
| Immediate mechanism | Repeated context, useful peer help, an experienced person, and commitment around live work. | Hypothesis. |
| Proof substrate | Projects and work entries become a private or public record with provenance and vouches. | Built, unvalidated. |
| Earned destination | The connective and memory layer for the WNY builder ecosystem. | Aspirational. |
| Geographic advantage | Local trust, access, events, institutions, and opportunities. | Plausible; not yet shown to change outcomes. |

### Actors and roles

| Actor | Current role | Important uncertainty |
| --- | --- | --- |
| Builder | Owns projects and work; may apply to and join cohorts. | Which builder has urgent pull, and at what transition? |
| Cohort member | A builder in one bounded room. | Is the room valuable because of peers, facilitation, access, pressure, or something else? |
| Operator/admin | Selects members, creates cohorts, schedules sessions and speakers. | Is this founder labor, partner labor, or productized infrastructure? |
| Facilitator | A membership role in the model, with no distinct operating loop. | Is facilitation essential, and who can do it repeatedly? |
| Speaker | Embedded on a session; supplies relevant experience. | Is a weekly guest a draw, a help mechanism, or avoidable programming overhead? |
| Witness/voucher | Attests to a builder or project. | Does the attestation change trust or opportunity access? |
| Event organizer/partner | Potential source of builders, context, and attribution. | What continuity do organizers actually want after an event? |
| Opportunity holder | Controls a grant, job, program, collaborator need, or other next step. | What evidence makes them act? |
| Program director/funder | Potential buyer or sponsor of outcomes and reporting. | Would they adopt infrastructure, and which outcome is worth paying for? |
| Agent/tool | Reads or writes work through JSON, MCP, CLI, and integrations. | Is agent-readability a habit-forming advantage or invisible infrastructure? |

### Stored objects and durable records

| Context | Object or record | Current implementation |
| --- | --- | --- |
| Identity | `Builder` | Account, public handle, identity, defaults, source connections, and optional match-signal copy. |
| Cohort | `Cohort` | One flat room, status `forming -> active -> completed`, target four to six. |
| Cohort | `Membership` | Pending application or historical cohort membership with per-cohort signals. |
| Cohort | `CohortSession` | Scheduled meeting with optional focus, URL, and embedded speaker. |
| Cohort | `CohortCheckIn` | One replaceable member state per session: build, blocker, help request, commitment, and optional latest-work link. |
| Work | `Project` | Builder-owned container for framing, collaborators, evidence, assets, and work. |
| Work | `WorkEntry` | Atomic shipped-work record with source, actor/provenance, visibility, and optional narrative. |
| Work ingestion | `RawWorkEvent` | Private source packet used before or during work-entry extraction. |
| Contribution | `ExternalProjectRef` | Contributor-side context for work on a project not yet owned in the system. |
| Contribution | `ContributionRequest` | Private owner-review and attribution flow. |
| Trust | `Vouch` and `VouchToken` | Named attestation to a builder or project, redeemed by token. |
| Acquisition | `CohortWaitlist` | Email and optional building note, idempotent by email. |
| Acquisition | `eventClaims` row | Interest or relationship claim against a recognized event ID. |
| Routing | `Opportunity` corpus | Generated local data plus cached live supply and human-confirmed overrides. Not in the shared schema. |
| Routing ops | `OpportunityProposal` | Proposed additions or changes that require human confirmation. |
| Future demand | `Organization` and discovery records | Dormant substrate; public discovery is paused. |

### Views, attributes, and language

- **Record** is a view of a builder plus visible projects, work entries, and
  vouches. It is not a stored object.
- **JSON twin** is a machine rendering of the record.
- **Velocity** and **milestone** are derivations of work entries.
- **Speaker** is currently an embedded session attribute even though some docs
  call it an entity.
- **MatchSignals** belong to a membership and describe the builder's current
  build, blocker, desired learning, skill level, and possible help offered.
- **Room** is product language for one cohort, not another stored object.
- **Dataset** or **scene memory** names an outcome of connected records. There
  is no canonical dataset object.
- **Opportunity** is the canonical public word; `target` remains legacy code
  and route vocabulary.

## Current lifecycle

```text
Builder
  -> joins or applies
  -> application Membership (`application:{builderId}`)
  -> operator manually selects 4-6 people
  -> historical Membership (`{cohortId}:{builderId}`)
  -> Cohort: forming -> active -> completed
  -> CohortSession: scheduled -> done | canceled
  -> CohortCheckIn: one replaceable state per member per scheduled session

Builder
  -> Project
  -> WorkEntry (private by default)
  -> optional publish
  -> Record + JSON twin
  -> optional Vouch

Event surface
  -> event claim or `/join?ref=...`
  -> loose source string / manual follow-up

Opportunity supply
  -> generated, cached, or proposed item
  -> API result
  -> no durable builder action or outcome relationship
```

## Structural gaps and contradictions

These are ontology problems: they prevent the product from representing its
own promised outcome. They are not a request to build the missing fields yet.

| Finding | Evidence | Consequence |
| --- | --- | --- |
| Cohort work has no cohort identity. | `Project` and `WorkEntry` carry no `cohortId` or `sessionId`. | The record cannot show what a cohort produced, and the scene cannot learn which rooms work. |
| Weekly help has no outcome link. | A check-in stores help requested and commitment, but no later resolution, helper, or resulting work relationship. | The product can show discussion state, not whether the room changed anything. |
| Event continuity is attribution-light. | Event IDs live in a generated room list, claims, query refs, or a membership source string. | “Events become momentum” cannot be measured end to end. |
| Opportunity routing has no durable action. | Opportunities are a corpus/API; there is no saved match, pursued step, introduction, application, or outcome object. | “A line into the city” is content supply, not a demonstrated transition. |
| Vouches do not attach to an atomic work entry. | Vouches target a builder or project, while docs sometimes describe a specific piece of work. | Trust granularity is unclear. |
| The canonical object table omits a live object. | `CohortCheckIn` has its own nested store, ID, lifecycle, service, API, and UI but is absent from `DOMAIN.md`'s object map and cohort bounded context. | The declared ontology no longer matches storage truth. |
| Membership cardinality documentation is stale. | `DOMAIN.md` says one membership with ID `builderId`; code uses one pending application plus cohort-specific historical memberships. | History and current-membership rules are easy to implement incorrectly. |
| Matching claims exceed current code. | `FORWARD.md`, `structure.md`, and an API comment describe proposed matching; the matcher service was deleted and the admin UI is manual selection. | Product copy and research may test an algorithm that does not exist. |
| The “door” is not in the canonical domain. | Event is central in mission and ecosystem docs but absent from the canonical object map. | Ownership, identity, partner credit, and lifecycle are undefined. |
| Opportunity is half entity, half dataset row. | It is named in the Routing context but absent from the canonical object table and shared schema. | Product logic, data freshness, and user history have no stable boundary. |
| Product centers disagree. | Mission centers the cohort; `DOMAIN.md` calls Builder the home object; `/app` still leads with builder/project work and renders cohort as another section. | The current experience is a work workspace with a cohort overlay, not yet a cohort-native product. |
| Branch state contradicts `FORWARD.md`. | `FORWARD.md` says the front door is merged to `main`; local and origin `main` are one commit behind the cohort-prune branch. | Release truth must be verified before outreach or production claims. |
| Partner posture conflicts with ownership language. | Docs say GoodGrowth may own facilitation, while also saying Buffalo Projects owns the room. | The boundary cannot remain ambiguous if both products serve the same room. |

## Live market changes

All items below were accessed 2026-07-14.

- **Researched:** [GoodGrowth](https://www.goodgrowth.ai/) now markets
  matched groups, recurring sessions, people who solved the same problem,
  scheduling, recaps, follow-ups, and accountability. Its program-director
  offer adds verified progress, portable records, opportunity matching, and
  cohort analytics at $249 per group per month. This is direct mechanism and
  platform overlap, not merely facilitation overlap.
- **Researched:** [UB Forge](https://www.ubforge.com/) presents itself as UB's
  builder home with weekly co-working, operator firesides, and a selective
  fellowship cohort. It overlaps the first distribution door and much of the
  proposed experience.
- **Researched:** [BootSector](https://www.joinbootsector.com/) now describes
  itself as WNY startup-community infrastructure, offering organizers audience,
  back office, funding, and continuity across nine groups and hundreds of
  events. Buffalo Projects cannot assume “continuity layer” is empty without
  defining continuity differently.
- **Researched:** [2026 Buffalo Startup Week](https://www.buffalo.edu/partnerships/landing-pages/startup-week.html)
  already combines hiring, building, mentorship, founder programming, and
  ecosystem partners. The gap may be what happens between programs, not lack of
  programs or access points.
- **Researched:** [43North](https://43north.org/) confirms that 2026 is its
  final competition, with programming for the final cohort continuing through
  2027. The “next chapter” creates an opening, but it does not prove the desired
  replacement is a builder cohort.

## Research contract

### Decisions this research must inform

1. Which human transition is urgent enough to organize the product around?
2. Which category-sized destination best serves that transition?
3. What role does Buffalo Projects uniquely own versus route to a partner?
4. Is the cohort the product, one delivery format, or an acquisition and
   observation mechanism for a different product?
5. What immediate value works with one builder, one existing relationship, or
   one small room before scene-scale density exists?
6. What durable residue accumulates that general AI and a fast copier cannot
   synthesize?
7. Which smallest behavioral test can disprove each candidate direction?

### Fatal gates for any later wedge

A candidate does not survive because its feature list is appealing. It must
pass every gate:

- **Current user value:** a named person gets a concrete before/after now.
- **Mission fit:** repeated use helps WNY builders learn, build, or keep
  building here at the product-loop level.
- **Cold start:** it works at the stated minimum density.
- **Distribution:** the first ten people are reachable through a named path.
- **Partner truth:** it has an explicit own/partner/route boundary.
- **Commodity resistance:** it still matters if frontier AI is free and
  GoodGrowth or UB Forge copies the visible workflow in 30 days.
- **Technical truth:** required data, permissions, and human operations are
  available.
- **Small behavioral test:** it can create an observable signal in seven days.
- **Kill condition:** the evidence that ends the bet is named in advance.

## Destination hypotheses to investigate, not choose

These are deliberately different systems. Research should be allowed to kill
the current cohort thesis or show that the cohort is only one primitive.

| Destination | Core mechanism to investigate | First proof needed |
| --- | --- | --- |
| Local apprenticeship network | Live projects plus experienced intervention turn skill intent into demonstrated capability. | A builder crosses a real skill barrier and ships because of a specific intervention. |
| Builder-room operating system | Small groups exchange high-context help and commitments better than ad hoc peers, Slack, or solo AI. | A repeated room resolves blockers or changes shipping behavior. |
| Event-to-work continuity layer | Events leave teams, work, relationships, and next actions that continue after the room clears. | One organizer and participants continue a project or relationship beyond the event. |
| Portable work-and-trust graph | Source-backed work plus named witnesses changes how builders are understood and selected. | A reader takes a meaningful action they would not take from a résumé, portfolio, or GitHub alone. |
| Local opportunity execution network | The product helps a builder pursue and win a fitting local next step, not merely discover it. | A builder acts on a routed opportunity and reaches a verifiable stage change. |
| Program outcome infrastructure | Existing cohorts, clubs, schools, and funders use shared infrastructure to operate and prove progress. | One program operator replaces manual work or gains trusted outcome evidence. |
| Agent-native work memory | Agents capture and reuse a builder's project history across tools while the builder keeps control. | A builder returns because context reuse improves the next piece of work, not because a profile exists. |
| Local project formation network | Specific unfinished work attracts the missing collaborator, mentor, resource, or validation. | One live project receives a contribution that moves it forward. |

## Research territories for the full feature possibility space

Do not brainstorm features yet. Investigate the jobs and failure modes under
each territory; later features must be subordinate to a surviving destination.

1. Entry and selection: triggers, commitment, proof of intent, inclusion, and
   who should not enter.
2. Matching and group formation: relevant similarity, complementarity,
   availability, trust, rematching, and human judgment.
3. Facilitation and rhythm: synchronous versus asynchronous work, agendas,
   accountability, continuity, conflict, and drop-off.
4. Shared work context: what peers need to see before they can help and what
   must remain private.
5. Learning and intervention: critique, unblock, teaching, apprenticeship,
   office hours, and access to someone who has done it.
6. Work capture and memory: what deserves to persist, when capture becomes
   administration, and what agents can safely automate.
7. Publishing and visibility: who should see work, when visibility helps, and
   when public exposure is harmful.
8. Trust and validation: witness identity, specificity, provenance,
   reciprocity, gaming, and the reader action a signal enables.
9. Event continuity: organizer goals, participant follow-through, partner
   credit, team persistence, and post-event timing.
10. Opportunity execution: discovery, qualification, introduction,
    application, collaboration, and outcome feedback.
11. Partner and institutional operations: division of labor, data rights,
    reporting, sponsorship, and governance.
12. Public ecosystem artifacts: what can travel without becoming a feed,
    directory, or empty showcase.
13. Agent interfaces: read, write, summarize, retrieve, recommend, and act;
    which pieces are commodity and which depend on permissioned history.
14. Privacy and control: room confidentiality, work visibility, consent,
    public serialization, deletion, and institutional access.
15. Outcomes and economics: what counts as learning, shipping, belonging,
    staying, program impact, and sustainable funding without charging builders.

## Interview program

### Participant mix

The first pass should include roughly 24 to 30 conversations, analyzed by
segment instead of blended into one average:

- 8 recent graduates in WNY, including people actively considering leaving;
- 5 builders one to five years past school, across software and non-code work;
- 4 people who attended or organized a recent hackathon, co-work session, or
  builder event;
- 3 mentors, speakers, or experienced operators;
- 3 local program directors, campus leaders, or funders;
- 3 opportunity holders such as founders, hiring managers, grant or program
  owners;
- at least 4 participants outside the founder's warm network across the total.

Recruit by observed transition, not by asking for people who “want a cohort.”
Do not expose product concepts in the invitation.

### Core builder questions

1. Tell me about the last thing you tried to learn by building something real.
2. What triggered it, and what outcome were you trying to reach?
3. Walk me through the last week when the work was moving well.
4. Walk me through the moment it slowed or stopped.
5. What did you do next? Show me the messages, tools, notes, calendar events,
   or artifacts if you can.
6. Who did you ask for help? Why that person? What happened?
7. When was advice useful enough to change the work? What made it useful?
8. What commitment did you make, to whom, and did it change your behavior?
9. What do you currently use to remember what you tried, learned, and shipped?
10. When did documenting work feel valuable, and when did it feel like chores?
11. Tell me about the last time your work was seen by someone who mattered.
12. What action did they take? What evidence did they trust or ignore?
13. Tell me about the last event, club, course, or cohort you joined. What
    continued two weeks later?
14. What local opportunity did you most recently pursue or miss? Why?
15. What would have to be true for staying in Buffalo to feel like the stronger
    building decision?
16. Which parts of your work or learning would you never share with a group,
    employer, institution, or public page?
17. What have you paid for, committed time to, or repeatedly returned to for
    this job? What did you stop using?
18. If your current workaround disappeared tomorrow, what would you replace it
    with?

Avoid “Would you use...?”, feature ranking, and praise. Ask for the latest real
episode, evidence, and behavior.

### Cohort and room probes

- Describe the last recurring group that genuinely helped you build or learn.
- What made the second or third meeting worth attending?
- When did the group become too broad, too performative, or too demanding?
- Was similarity or complementary experience more useful? Give an example.
- What should a peer know before a meeting so they can help quickly?
- What should happen when a match is wrong or someone stops showing up?
- Would an experienced guest change the outcome? Describe the last time one
  did.
- What value must exist before public work, a credential, or an opportunity is
  offered?

### Organizer, partner, and program-director questions

1. What participant outcome are you accountable for after the event or program?
2. Show me how you currently form groups, schedule, follow up, and report.
3. Where does participant context get lost?
4. Which work continues after the formal program, and how do you know?
5. What are you unwilling to outsource?
6. Which participant data can a partner hold, and under what consent?
7. What would make Buffalo Projects additive rather than duplicative?
8. Where do GoodGrowth, UB Forge, BootSector, and existing campus programs
   already solve the job well?
9. What handoff between organizations repeatedly fails?
10. Which outcome evidence would change a funding or operating decision?

### Opportunity-holder and witness questions

1. Walk me through the last builder you introduced, hired, funded, mentored, or
   trusted with a consequential opportunity.
2. What did you inspect first? What made you act?
3. Which signals looked credible but proved useless?
4. When does a named witness help, and what makes that witness trustworthy?
5. What evidence of progress is missing from résumés, portfolios, GitHub, and
   interviews?
6. What would make a local introduction worth your time?
7. What information should never be inferred or exposed?

## Behavioral research and seven-day tests

Interviews reveal language and history; behavior tests reveal pull. None of
these requires committing to a product direction.

| Test | Behavior to observe | Kill signal |
| --- | --- | --- |
| Blocker-help concierge | Collect a real blocker, introduce one relevant person, and observe the next seven days. | No meeting, no useful exchange, or no changed work. |
| Existing-room pre-read | Give one current builder group a concise work/blocker pre-read before its normal meeting. | Nobody reads it or it does not improve the conversation. |
| Event continuity receipt | After one partner event, capture teams, artifacts, commitments, and a two-week follow-up. | Organizers or participants do not act on the follow-up. |
| Work-evidence reader test | Show real records beside current alternatives to opportunity holders and require a selection or introduction decision. | The record does not change judgment or action. |
| Opportunity pursuit concierge | Help a builder move from a live project to one fitting local next step and track the stage reached. | Discovery is not the bottleneck or no action follows. |
| Program-ops shadow | Observe one program operator's actual group formation, follow-up, and reporting workflow. | Pain is minor, rare, or already solved by an incumbent. |
| Agent-memory replay | Use existing permissioned work history to help with the next real task, then observe reuse. | The builder would get the same value from a blank general agent. |

No email, outreach, deploy, or participant contact should happen without
founder approval.

## Capture template

For every evidence item, record:

```text
id:
date:
participant/source:
segment:
status: observed | researched | inferred | speculative
trigger:
current workaround:
cost of inaction:
desired change:
why now:
artifact or behavior observed:
exact language worth preserving:
which destination this supports:
which destination this contradicts:
confidence:
follow-up:
```

For each candidate tension, require a named person, trigger, workaround, cost
of inaction, desired change, current-day reason, and evidence strength. Do not
write solutions into the tension.

## How research becomes product exploration

After the first evidence pass:

1. Extract supported tensions without naming solutions.
2. Generate independently across the eight destination hypotheses and the 15
   research territories.
3. Keep wedge, capability, feature, and micro-capability separate.
4. Require every wedge to name the user session, immediate value, first-ten
   path, accumulated residue, clone test, seven-day test, and kill condition.
5. Kill any candidate that depends on unproven density, duplicates a partner,
   becomes commodity under free AI, or cannot produce a small behavioral test.
6. Return the non-dominated field. `NO WEDGE PASSES` remains a valid result.

Until that work is complete, feature ideas belong in a hypothesis bank, not in
`FORWARD.md`, the domain model, or production code.
