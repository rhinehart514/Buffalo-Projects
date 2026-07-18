# structure.md — Buffalo Projects model

Status: decided product and GTM model, reconciled 2026-07-15. This document
defines how the durable product concepts relate. `DOMAIN.md` remains the only
authority for stored entities, fields, and privacy. `GTM-ENGINE.md` defines the
operating doctrine applied to this model.

## Product spine

```text
MISSION
Keep WNY builders learning, shipping, and building here.
        |
PRODUCT CENTER
Matched working rooms around real projects.
        |
PRODUCT SUBSTRATE
Project -> WorkEntry -> permissioned Record and Outcome
        |
GTM ARCHITECTURE
Systems <-> Motions -> Campaigns -> Bets -> Releases -> Outcomes
```

The matched working room is the product center. The record is the proof and
continuity left behind. A work entry is the record's atomic unit. The project
is the unit of meaning that lets a room, helper, opportunity, or campaign act
on real work.

## Product experience

```text
real project
-> Project Drop
-> grounded understanding and live edge
-> one proposed and accepted move
-> smallest useful intervention
-> changed work or an honest stop
-> outcome receipt
-> next participant, motion, or project
```

The cohort is one possible intervention, not the answer to every project.
Use it when repeated human participation, complementary judgment, continued
context, or a sequence of experiments should outperform a single action.

The first combined engine uses the cohort promise to create demand and Project
Drop to create immediate value. A working launch test recruits 10–20 builders
and forms two smaller rooms around credible reciprocal help. Exact room size
and cadence remain test variables.

## Product concepts

These concepts rank product meaning. They do not independently authorize new
stores.

### Cohort / working room

The product center: a bounded group operating on real projects. Members are
composed around reciprocal help, availability, commitment, and inspectable
work—not credentials, superficial similarity, or engagement.

The room begins with changed work and live blockers. It ends each intervention
with an accepted move, changed artifact, decision, introduction, test,
opportunity route, collaborator commitment, or honest stop. Conversation and
meeting summaries alone are insufficient.

### Project

The unit of meaning. It holds the builder's framing, work, evidence, assets,
collaboration, and continuity. Intake remains artifact-agnostic and GitHub is
optional.

### Live edge

The change, blocker, decision, or transition that matters now. It is a
product-level interpretation grounded in the project; it is not currently a
stored entity.

### Move

A proposed action with a real target and explicit acceptance. A move counts
only when another actor, opportunity, artifact, or external state becomes
involved. It is not currently a stored entity; the first manual runs must earn
its durable shape.

### Work entry

The record's atomic stored unit: one shipped thing with actor, source,
provenance, time, and optional project context. `DOMAIN.md` and `WORK-SPEC.md`
own its exact vocabulary and lifecycle.

### Record

A permissioned view of a builder, projects, public work, and vouches. It is the
proof and continuity left behind, not the headline or a stored object. Public
work exists only by builder choice.

### Participant

Any real actor involved in a move or outcome: builder, teammate, helper,
speaker, collaborator, room, event, club, employer, institution, program, or
opportunity-holder. Participant is a relationship role, not a universal new
entity.

### Outcome

What reality returned: changed work, an accepted or declined action, a real
opportunity, contribution, continuation, no change, or stop. Outcomes retain
evidence and attribution honesty. A joined outcome is not automatically a
caused outcome.

## Stored model

`DOMAIN.md` owns the canonical split:

- `Builder`, `Cohort`, `Membership`, `CohortSession`, `Project`, `WorkEntry`,
  `Vouch`, and their private substrate are stored entities.
- Record, JSON twin, velocity, match packet, Live Edge, and Move are views or
  product concepts unless a later observed workflow earns storage.
- Actor, source, visibility, match signals, and speaker remain attributes on
  their owning entities.

The current `Cohort` entity represents one working room. A larger recruiting
season can operate several cohort records without introducing pods or a new
hierarchy. The current product copy and implementation still use a 4–6 room
assumption; the 2026-07 launch test proposes a 10–20 recruiting season with
two smaller rooms. `FORWARD.md` owns the decision to change public copy or
enforced limits after the first composition test.

## Product architecture and GTM architecture

The two architectures are coupled but not identical.

**Product architecture** describes how value is created:

- actor and trigger;
- project and current live edge;
- useful intervention;
- changed work;
- permissioned proof and continuity;
- next useful participant or opportunity.

**GTM architecture** describes how actors encounter and re-enter that value:

- reusable systems;
- repeatable motions;
- bounded campaigns;
- uncertain bets;
- consequential releases;
- returned outcomes.

A product change may be a GTM release. A GTM outcome may expose a missing
product capability. Do not create separate roadmaps that synchronize only at
launch.

## GTM relationships

```text
system --powers--> motion
campaign --activates--> motion
bet --explains--> campaign
release --tests--> bet
outcome --updates--> bet, campaign, motion, system, or product decision
```

This is a reasoning grammar, not a required edge store. Systems and motions
are many-to-many. A reusable intelligence system may power builder
acquisition, institutional adoption, and flagship distribution. A cohort-led
motion may use Project Drop, cohort operations, proof, referral, and
institutional systems.

Campaigns have one primary motion and governing bet even when they reinforce
other motions. This preserves attribution. Their state is derived from real
work and consequences, not a fixed stage taxonomy.

## Current system and motion portfolio

Initial reusable systems:

- Project Drop;
- cohort operations;
- intelligence production;
- institutional distribution and outcomes;
- event aftercare;
- proof and referral;
- flagship project support;
- builder-tool and agent distribution.

Initial motions:

- cohort-led acquisition and continuation;
- self-serve Project Drop;
- intelligence releases;
- institutional adoption;
- event-to-participation aftercare;
- proof and referral;
- flagship projects;
- builder-tool distribution.

The complete contracts and refusal set live in `GTM-ENGINE.md`.

## Competitive boundary

Buffalo Projects competes wherever another product or institution serves the
same builder job. GoodGrowth is a direct competitor for work-grounded rooms,
follow-through, portable proof, and institutional outcomes. UB CoLab competes
at the point where a builder asks what to do next.

Partnership and competition are exchange-specific. Buffalo Projects can route
to an event, program, person, or opportunity without surrendering the
builder-owned project and outcome loop. It should not avoid a useful product
because an institution offers a staff-mediated approximation of it.

## Product invariants

- Lead with the cohort; preserve immediate value outside it.
- Keep builder custody and private-by-default work.
- Match on reciprocal usefulness, not prestige or superficial similarity.
- Make every event surface create participation and aftercare.
- Keep one project/move/outcome substrate across GTM motions.
- Distinguish observed fact, evidence-supported join, inference, and
  unattributed signal.
- Route to the smallest useful intervention.
- Keep GitHub optional and support non-code artifacts.
- Do not create social, directory, calendar, or generic program machinery.
- Do not store a new noun before repeated behavior earns its lifecycle.
- Do not claim product-market proof before real builders complete the loop.

## Experience consequence

The product should eventually let the founder and operator see this model
without first seeing implementation machinery:

- how the product creates value;
- which systems power which motions;
- which campaigns and bets are active;
- what is approaching release;
- what evidence returned;
- where a missing link or founder decision creates pressure.

That operating canvas belongs to Drover as the general venture workbench.
Buffalo Projects supplies the first demanding configuration; Buffalo-specific
nouns must not become Drover's universal schema.
