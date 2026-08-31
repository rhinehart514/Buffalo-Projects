# Organize Buffalo Projects around finding, making, and continuing

**Status:** Accepted implementation boundary. Durable company meaning lives in [`COMPANY.md`](../../COMPANY.md); current product attention and evidence live in [`STATE.md`](../../STATE.md). This decision does not override either owner.

## Decision

`COMPANY.md` owns durable company meaning and public interpretation. `STATE.md` owns current understanding and evidence. Reachable production and external records own the current live edge. The areas in this decision describe internal responsibility and trust boundaries, not product lines or proof that one end-to-end journey works today.

Buffalo Projects has three connected responsibilities:

1. **Find it.** See what exists, understand what could help, and take a useful source-owned action.
2. **Make it.** Start something or move an unfinished Project forward while the Project Owner keeps control.
3. **Keep going.** Preserve what changed, receive promised follow-through, and continue when the Project Owner chooses.

These abilities form one path, not three product lines. The code keeps three internal areas with deliberately different trust and identity requirements:

| Internal area      | Result for the person                                                               | Responsibility boundary                                                                                                 | Identity requirement                                                                                                                                                                            |
| ------------------ | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public information | Find and understand useful local information, then act at the real source           | Source-attributed public facts, search, geographic truth, freshness, and source-owned continuations                     | None                                                                                                                                                                                            |
| Incubator          | Make meaningful progress with useful information, tools, working time, and people   | Consented preparation, working rooms, participant communication, and promised follow-through                            | Registration requires only the information and consent needed to communicate and plan the room; it is not an account                                                                            |
| Projects           | Continue work without reconstructing it, while controlling direction and visibility | Owner-controlled possession, portability, private continuity, collaboration, sharing, records, and approved connections | No account is required to create, possess, export, or continue a Project; scoped verification may be offered only when the owner chooses recovery, server synchronization, or protected sharing |

The public Open Cohort interest path currently plans one Open Working Room Session. A Cohort exists only when a bounded sequence of Sessions is intentionally structured; neither term is a fourth product module, membership gate, or the identity of Buffalo Projects. A Session is a period of work, not a durable work object. **Project remains the only durable top-level work object.** A question, search, saved listing, registration, or Session does not become a Project automatically.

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

#### Public verticals and the shared kernel

Jobs and Events are independent vertical modules inside Public information. Each vertical owns its source acquisition, domain semantics, lifecycle, deduplication, publication gates, focused experience, and source-owned action. This lets Jobs become excellent at finding and acting on openings while Events becomes excellent at finding and acting on time-bound occurrences.

The verticals share only facts that must remain coherent across them: stable Organization, Place, and Source identities; source attribution; and the shape and validation of a bounded source run. They do not share a generic record model merely because their records have similar fields. The Map, search, APIs, feeds, exports, and machine-readable descriptions are distribution adapters over published vertical records, not owners of those records.

New public verticals such as Programs or Services require evidence that they have distinct source semantics, a real source-owned action, and sustained usefulness that cannot be expressed by deepening an existing vertical. Adding fields, routes, or records is not enough.

### Incubator

The module accepts consented participant context and room constraints, then supports a useful Session and completes what Buffalo Projects promised afterward.

It owns registration, Session planning, participant communication, access needs, consent, facilitation, useful preparation, conduct, and follow-through. Open Cohort is the current public campaign for planning the first Open Working Room. The module should return useful work to the person through the simplest appropriate channel; it should not require a dashboard to prove that internal coordination exists.

The Incubator may read public information and, with permission, relevant Project context. It does not take control of a Project, publish participant identity or work, manufacture a relationship, or silently create an account or Project.

### Projects

The module accepts owner-approved context and actions and preserves a Project, its people, updates, contributions, sources, and results under explicit visibility and authority. A Project is its Project Owner's work, not a Buffalo Projects account record.

It owns possession, portability, durable continuity, Project Owner and Collaborator authority, project updates, results, invitations, sharing, and connections to existing work. A person can create, keep, export, and continue a Project without an account. Device-local storage and a portable representation are the baseline; recovery, synchronization, and protected collaboration are optional capabilities introduced only when the owner chooses them. The web workspace, CLI, and MCP are adapters at this seam. They are different ways to use Projects, not separate products.

Private is the default. Public and shared representations are deliberate projections with authority separate from the private working copy, never consequences of adding a stored field. A Project may use a Job, Event, Place, source, or Session result as context without taking ownership of the underlying public record. Temporary facilitator or collaborator access never transfers ownership and is revocable independently.

## Supporting capabilities

The following capabilities remain underneath the three product modules:

- **Identity and authorization** protect recovery, server synchronization, protected collaboration, source stewardship, Session operations, administration, and explicit sharing. They are scoped to the authority being exercised and introduced at the point of need, not as a general participant account.
- **AI and agent tools** interpret requests, prepare support, complete safe work, and help preserve continuity. People should experience the useful result, not an exposed orchestration system.
- **Organizations** contribute source information, places, tools, funding, judgment, verification, or help. Anyone may suggest an evidenced correction without an account; representing an organization, connecting an official source, or delegating source authority requires proportionate verification. An Organization may own a Project representing its own work, but it does not gain ownership of a Person or their Project, ranking, or relationships by employing, funding, hosting, or helping them. General organization dashboards are not part of the accepted architecture until repeated stewardship work earns them.
- **Operations** handle ingestion, review, communication, Session delivery, consent, follow-through, and administration. Internal operational state should stay behind the module that needs it.
- **Shared packages and infrastructure** provide schemas, pure domain rules, storage, integrations, notifications, and interface primitives. They do not establish product commitments by existing.

## Canonical domain relationships

```text
Project Owner ──owns──────> Project
Person ──participates in─> Session
Person ──may become──────> Collaborator ──contributes to──> Project

Open Working Room ─formats─────> Session
Cohort ────────────groups──────> Session
Incubator ──supports─────> Person / Project
Session ──may produce────> project update / result / promised follow-through

Organization ──publishes─> Opening
Organization ──hosts─────> Event
Organization ──may use───> Place
Source ──supports────────> public claim

Job, Event, Place, Source, and Session are not Projects.
Registering interest is not Person membership, an application, confirmed participation, or a Project.
```

The current inherited schema contains more detailed categories, stages, records, evidence, integrations, and matching concepts. Those are implementation lineage. Public language and new product work use the ordinary domain above unless observed use proves that a deeper concept must become visible.

## How capability moves through the system

New capability should deepen existing modules before producing another surface:

- Better local data, interpretation, or source actions deepen Public information.
- Better preparation, facilitation, working time, useful connections, or follow-through deepen the Incubator.
- Better memory, sharing, collaboration, integrations, or return context deepen Projects.
- A capability used only by facilitators, agents, or administrators remains internal.

A new top-level product module is justified only when it produces a distinct durable result, requires a genuinely different trust model, and cannot deepen one of the three accepted modules. A new route, database collection, schema, agent, or polished prototype is not enough.

## Evidence gates

The architecture describes intended placement, not proof that any ability works today. `STATE.md` records current evidence and whether a gate has been crossed.

| Ability                     | Evidence required before claiming the result                                                                                                                                                                          |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Find it                     | A person finds something relevant, understands it, and completes a useful source-owned action without assistance                                                                                                      |
| Make it                     | A confirmed, usable Session occurs where beginners participate and some people leave materially further along                                                                                                         |
| Keep going                  | Promised follow-through is completed and at least one participant voluntarily returns or continues with useful preserved context                                                                                      |
| Reusable incubator software | A repeated facilitator burden is removed across Buffalo Projects Sessions, then the same capability improves outcomes for one independent incubator without taking its identity, people, data, work, or relationships |

Public claims distinguish implemented capability, delivered Session, participant result, repeated operating proof, and independent reuse.

## Consequences

- Public navigation may expose the Map, its focused utilities, Open Cohort, and explanatory pages. It should not mirror internal packages, inherited route families, or agent capabilities.
- The strongest bridge between modules is consented context: an ordinary description can move from the Map to registration, and later into a Project only through a deliberate owner action.
- Public records remain source-owned and Projects remain person-owned. Linking them never transfers ownership.
- Existing authenticated and developer capabilities stay maintained for their current users as compatibility. They do not define Project ownership or make an account the default continuation path.
- Product evaluation should ask which accepted module gets deeper and which user result improves. If neither answer is clear, the work is probably infrastructure, an experiment, or residue.

## Rejected alternatives

- **Map, Jobs, Events, Open Cohort, community, workspace, and developer tools as peer products.** This exposes implementation history and makes the mission harder to understand.
- **The cohort as the main product.** A cohort is one delivery format and can change without changing the Incubator.
- **Accounts and profiles as the common entry point.** Public usefulness, interest registration, Project possession, and portable continuation do not need a general identity. Recovery and protected collaboration may use scoped verification without turning participation into membership.
- **Every interaction becomes a Project.** This turns continuity into administrative work and weakens Project as a meaningful object.
- **A generic incubator-management platform.** Applications, calendars, mentor directories, reporting, and dashboards optimize program administration rather than advancing Projects.
- **AI as a visible product layer.** AI is valuable when it improves finding, making, or continuing; a separate AI surface adds machinery without a distinct user result.
- **Organizations as tenants that own local relationships.** Organizations may contribute, verify, or own their own Projects, but people retain their work, identity, relationships, and choice.

## Implementation boundaries

- Public information behavior belongs in `apps/web/src/map`, `apps/web/src/jobs`, `apps/web/src/events`, and `apps/web/src/organizations`.
- Cross-vertical public identity and source-run contracts belong in `apps/web/src/publicData`. It remains free of remote I/O and domain-specific publication rules; verticals depend on it, never the reverse.
- Active Open Cohort behavior belongs in `apps/web/src/incubator` and should grow only from observed Incubator work.
- Current Project persistence contracts and hydration belong in `apps/web/src/projects`. `@buffalo/schema` owns the Project adapter DTO and create/update boundary schemas; owner APIs, Project Markdown, CLI, and MCP consume that contract instead of defining parallel Project shapes. Inherited services may remain as storage adapters while behavior moves behind the Projects owner.
- Inherited Builder account identity has one server boundary. `apps/web/src/domain` owns Builder hydration, privacy, URL safety, and account-status interpretation; `builderIdentityService` owns atomic creation, privacy, public-link tokens, and handle-index transitions; `builderAccountLifecycleService` owns administrative status transitions; and `accountDeletionService` owns the durable, resumable deletion operation. `users/{uid}` may store a provider-subject binding but is not a second Builder or client profile owner.
- WorkEntry is the sole live ledger for work attached to a Builder or Project. `workEntryService` owns strict hydration, idempotency, provenance, transactional Project linkage, and visibility filtering through the Projects boundary. Raw Work Event records are retired storage, not another work model.
- Inherited Vouch compatibility is one reciprocal aggregate owned by `vouchService`: pending Vouch and bearer token issuance, redemption, revocation, hydration, and public summaries must preserve both sides or fail closed. Routes and adapters do not define their own Vouch state machines.
- Inherited authenticated Project routes and owner operations remain under `/api/builder/*`; public-safe projections remain under `/api/builders/*`. New accountless Project work starts from possession and portability rather than extending the account contract by default.
- `apps/cli`, `apps/mcp`, and Project-related shared packages are adapters and infrastructure for Projects and possible facilitator use.
- Credentialed hosted MCP requests use one configuration-owned, same-origin, redirect-refusing transport. Tool inputs may choose domain data, never the credential or destination origin. CLI continuation markers advance only through confirmed contiguous writes.
- Browser Firestore reads and writes are denied. Authorized web APIs own persistence through the Admin SDK; current direct Storage access remains limited to explicit owner-scoped upload paths. Rules and index manifests are enforcement and query boundaries, not migration receipts.
- `apps/web/src/services` contains infrastructure adapters and named aggregate services. A service may coordinate transactions and external systems for its owner, but it does not define a parallel domain shape or become a product merely because several routes call it.
- Generic Opportunity and Target implementations are retired. Automated architecture checks prevent a universal schema, generic compatibility files, or `/api/targets` from returning. Jobs, Events, and future domains retain specific owners, records, and lifecycles.

This decision governs product placement and user-facing structure. `COMPANY.md` owns durable company meaning, `STATE.md` owns current understanding and evidence, `context/TASTE.md` preserves project-specific interface judgment, rendered behavior and design-system sources own current implementation, and more specific architecture decisions may govern technical choices inside an area.
