# Organize Buffalo Projects around finding, making, and continuing

## Decision

`STATE.md` owns the company model and current evidence. Reachable production and external records own the current live edge. The areas in this decision describe internal responsibility and trust boundaries, not product lines or proof that one end-to-end journey works today.

Buffalo Projects has three connected responsibilities:

1. **Find it.** See what exists, understand what could help, and take a useful source-owned action.
2. **Make it.** Start something or move an unfinished Project forward while the Project Owner keeps control.
3. **Keep going.** Preserve what changed, receive promised follow-through, and continue when the Project Owner chooses.

These abilities form one path, not three product lines. The code keeps three internal areas with deliberately different trust and identity requirements:

| Internal area | Result for the person | Responsibility boundary | Identity requirement |
| --- | --- | --- | --- |
| Public information | Find and understand useful local information, then act at the real source | Source-attributed public facts, search, geographic truth, freshness, and source-owned continuations | None |
| Incubator | Make meaningful progress with useful information, tools, working time, and people | Consented preparation, working rooms, participant communication, and promised follow-through | Registration requires only the information and consent needed to communicate and plan the room; it is not an account |
| Projects | Continue work without reconstructing it, while controlling direction and visibility | Owner-controlled private continuity, collaboration, sharing, records, and approved connections | An account is introduced only when durable private continuity or collaboration makes it useful |

Open Cohort is the first delivery format for the Incubator. It is not a fourth product module, a membership gate, or the identity of Buffalo Projects. A Session is a period of work, not a durable work object. **Project remains the only durable top-level work object.** A question, search, saved listing, registration, or Session does not become a Project automatically.

## Product path

```text
                                         source-owned action
                                        ┌────────────────────>
                                        │
Person ──> find useful local context ────┤
                                        │
                                        └──> bring a question, idea, or unfinished Project
                                                   │
                                                   v
                                      work in an Incubator Session
                                                   │
                                      concrete change + promised follow-through
                                                   │
                              ┌────────────────────┴────────────────────┐
                              │                                         │
                         stop satisfied                    choose to continue
                                                                        │
                                                                        v
                                                              private Project
```

Every transition is optional. Buffalo Projects may make the next action easier, but it does not force a public-utility user into a program, a participant into an account, or a Session into a Project.

## Module interfaces and seams

### Public information

The module accepts a place, layer, filters, or ordinary-language request and returns source-attributed public records with an honest explanation of relevance and a real continuation action.

It owns public Jobs, Events, Places, Organizations as attributed sources, geographic precision, ingestion, freshness, search, saving on the current device, and source continuations. The Map is its main interface. Focused URLs and detail pages deepen that same module rather than creating separate directory products.

Artificial intelligence may interpret, rank, summarize, and connect published information. It cannot create missing listing facts, make a source-owned decision, or turn the interface into an AI persona.

### Incubator

The module accepts consented participant context and room constraints, then supports a useful Session and completes what Buffalo Projects promised afterward.

It owns Interest Registration, Session planning, participant communication, access needs, consent, facilitation, useful preparation, conduct, and follow-through. Open Cohort is its first format. The module should return useful work to the person through the simplest appropriate channel; it should not require a dashboard to prove that internal coordination exists.

The Incubator may read public information and, with permission, relevant Project context. It does not take control of a Project, publish participant identity or work, manufacture a relationship, or silently create an account or Project.

### Projects

The module accepts owner-approved context and actions and preserves a Project, its people, updates, contributions, sources, and results under explicit visibility and authority.

It owns durable continuity, Project Owner and Collaborator authority, Project Updates, Results, invitations, sharing, and connections to existing work. The web workspace, CLI, and MCP are adapters at this seam. They are different ways to use Projects, not separate products.

Private is the default. Public and shared representations are deliberate projections, never consequences of adding a stored field. A Project may use a Job, Event, Place, source, or Session result as context without taking ownership of the underlying public record.

## Supporting capabilities

The following capabilities remain underneath the three product modules:

- **Identity and authorization** protect private continuity, collaboration, administration, and explicit sharing. They are introduced at the point of need, not at the public front door.
- **AI and agent tools** interpret requests, prepare support, complete safe work, and help preserve continuity. People should experience the useful result, not an exposed orchestration system.
- **Organizations** contribute source information, places, tools, funding, judgment, verification, or help. They remain attributed participants in workflows, not owners of people, Projects, ranking, or relationships. General organization accounts are not part of the accepted architecture until a real workflow earns them.
- **Operations** handle ingestion, review, communication, Session delivery, consent, follow-through, and administration. Internal operational state should stay behind the module that needs it.
- **Shared packages and infrastructure** provide schemas, pure domain rules, storage, integrations, notifications, and interface primitives. They do not establish product commitments by existing.

## Canonical domain relationships

```text
Person ──owns────────────> Project
Person ──participates in─> Session
Person ──may become──────> Collaborator ──contributes to──> Project

Open Cohort ──schedules──> Session
Incubator ──supports─────> Person / Project
Session ──may produce────> Project Update / Result / promised follow-through

Organization ──publishes─> Opening
Organization ──hosts─────> Event
Organization ──may use───> Place
Source ──supports────────> public claim

Job, Event, Place, Source, and Session are not Projects.
Interest Registration is not Person membership, an application, or a Project.
```

The current inherited schema contains more detailed categories, stages, records, evidence, integrations, and matching concepts. Those are implementation lineage. Public language and new product work use the ordinary domain above unless observed use proves that a deeper concept must become visible.

## How capability moves through the system

Capability should deepen existing modules before producing another surface:

- Better local data, interpretation, or source actions deepen Public information.
- Better preparation, facilitation, working time, useful connections, or follow-through deepen the Incubator.
- Better memory, sharing, collaboration, integrations, or return context deepen Projects.
- A capability used only by facilitators, agents, or administrators remains internal.

A new top-level product module is justified only when it produces a distinct durable result, requires a genuinely different trust model, and cannot deepen one of the three accepted modules. A new route, database collection, schema, agent, or polished prototype is not enough.

## Evidence gates

The architecture describes intended placement, not proof that any ability works today. `STATE.md` records current evidence and whether a gate has been crossed.

| Ability | Evidence required before claiming the result |
| --- | --- |
| Find it | A person finds something relevant, understands it, and completes a useful source-owned action without assistance |
| Make it | A confirmed, usable Session occurs where beginners participate and some people leave materially further along |
| Keep going | Promised follow-through is completed and at least one participant voluntarily returns or continues with useful preserved context |
| Reusable incubator software | A repeated facilitator burden is removed across Buffalo Projects Sessions, then the same capability improves outcomes for one independent incubator without taking its identity, people, data, work, or relationships |

Public claims distinguish implemented capability, delivered Session, participant result, repeated operating proof, and independent reuse.

## Consequences

- Public navigation may expose the Map, its focused utilities, Open Cohort, and explanatory pages. It should not mirror internal packages, inherited route families, or agent capabilities.
- The first-room operating workflow and follow-through are now more important than expanding the authenticated workspace.
- The strongest bridge between modules is consented context: an ordinary description can move from the Map to Interest Registration, and later into a Project only through a deliberate owner action.
- Public records remain source-owned and Projects remain person-owned. Linking them never transfers ownership.
- Existing authenticated and developer capabilities stay maintained for their current users while their future Incubator role remains unclaimed.
- Product evaluation should ask which accepted module gets deeper and which user result improves. If neither answer is clear, the work is probably infrastructure, an experiment, or residue.

## Rejected alternatives

- **Map, Jobs, Events, Open Cohort, community, workspace, and developer tools as peer products.** This exposes implementation history and makes the mission harder to understand.
- **The cohort as the main product.** A cohort is one delivery format and can change without changing the Incubator.
- **Accounts and profiles as the common entry point.** Public usefulness and interest registration do not need durable identity.
- **Every interaction becomes a Project.** This turns continuity into administrative work and weakens Project as a meaningful object.
- **A generic incubator-management platform.** Applications, calendars, mentor directories, reporting, and dashboards optimize program administration rather than advancing Projects.
- **AI as a visible product layer.** AI is valuable when it improves finding, making, or continuing; a separate AI surface adds machinery without a distinct user result.
- **Organizations as tenants that own local relationships.** Organizations may contribute and verify, but people retain their work, identity, relationships, and choice.

## Implementation boundaries

- Public information behavior belongs in `apps/web/src/map`, `apps/web/src/jobs`, `apps/web/src/events`, and `apps/web/src/organizations`.
- Active Open Cohort behavior belongs in `apps/web/src/incubator` and should grow only from observed Incubator work.
- Authenticated Project routes and owner operations belong under `/api/builder/*`; public-safe projections remain under `/api/builders/*`.
- `apps/cli`, `apps/mcp`, and Project-related shared packages are adapters and infrastructure for Projects and possible facilitator use.
- `apps/web/src/services` holds shared infrastructure and inherited behavior awaiting a clearer owner. New active behavior enters the module that owns its product meaning.

This decision governs product placement and user-facing structure. `STATE.md` owns the company model and current evidence, `DESIGN.md` governs interface behavior, and more specific architecture decisions may govern technical choices inside an area.
