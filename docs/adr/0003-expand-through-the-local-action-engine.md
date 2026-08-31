# Expand through the local action engine

**Status:** Accepted workflow and trust boundary; company-domain framing superseded by [ADR 0005](./0005-build-the-shared-intelligence-and-capability-layer.md).

[ADR 0005](./0005-build-the-shared-intelligence-and-capability-layer.md) establishes the shared-Intelligence, Capability, Infrastructure, first-party product, and institutional strategy. [ADR 0006](./0006-use-buffalo-projects-native-company-grammar.md) establishes the current native company grammar. This decision continues to govern consequential owner-side workflows, permissions, Attempts, Receipts, evidence, and promotion. It does not require every Intelligence, research, or Infrastructure capability to fit the action engine or an existing Product.

## Context

Buffalo Projects has public Jobs and Events, a shared Map, planned Incubator work, inherited Projects, adapters, and several plausible directions beyond them. Organizing the company around those current surfaces would make every new workflow look like another company or force unrelated domain semantics into one generic product.

The opposite failure is unlimited experimentation without a stable center. Cheap software and agent-operated work make many products possible, but trust, source authority, permission, distribution, operational judgment, and verified results remain scarce.

Buffalo Projects needs a stable engine that can generate and absorb new products while allowing unproved concepts to remain cheap probes.

## Original decision and current scope

The original decision defined the durable company domain as **owner-controlled progress through fragmented local systems**. [ADR 0005](./0005-build-the-shared-intelligence-and-capability-layer.md) supersedes that company-level claim.

The operative scope of this decision is now any product or workflow that prepares, authorizes, performs, records, or follows through on a consequential external Action for a Person or Organization. Within that scope, Buffalo Projects makes it possible to reach a useful external next state with less searching, reconstruction, coordination, and avoidable failure while preserving the relevant owners' authority.

It does this by turning source-backed context into prepared, owner-approved Action, recording the Attempt honestly, completing promised Follow-through, and preserving continuity only when the Project Owner chooses it.

Expansion still belongs to Buffalo Projects when it:

1. begins with a real local aim, workflow, or source-owned Action;
2. reuses or deepens the engine described below;
3. preserves Project Owner, Source Owner, and Decision Owner authority;
4. produces evidence about an external Attempt or Result rather than activity alone; and
5. strengthens reusable local context, action knowledge, trust, distribution, or continuity.

Sharing the Buffalo audience, codebase, brand, Map, or an AI interface is not enough. Jobs, Events, Open Cohort, Projects, Buffalo Apply, and future products are expressions of the company, not definitions of it.

## The stable engine

```text
recognizable local aim or trigger
              │
              v
     source-backed context
              │
              v
       prepared Action
              │
       owner authorization
              │
              v
      external Attempt ──────> blocked / declined / correction required
              │
              v
       Receipt or Result
              │
     promised Follow-through
              │
              v
 optional owner-controlled Project continuity
```

Every transition is optional. A useful answer or source-owned continuation may be the complete Result. Buffalo Projects does not create a Project, account, relationship, submission, or publication merely because it can.

### Actors and authority

| Actor | Stable authority |
| --- | --- |
| Person | Their aim, facts, identity, relationships, private context, and consequential choices |
| Organization | Its own work, official Sources, published offers, resources, and authorized decisions |
| Project Owner | Project possession, direction, permissions, visibility, Actions, and continuation |
| Source Owner | Claims and Actions at the source |
| Decision Owner | Acceptance, rejection, eligibility, selection, registration, hiring, funding, permitting, or another external decision |
| Collaborator | Only the contribution scope granted by the Project Owner |
| Operator | Only the preparation or execution scope explicitly granted to a Person or agent |

An Organization may own a Project representing its own work. It cannot own a Person's Project, identity, relationships, or choices because it employs, funds, hosts, distributes, or helps them.

### Objects and relationships

```text
Project Owner ──owns────────────> Project
Project ────────preserves────────> context / Work Products / decisions / Results
Source Owner ───asserts──────────> Source Claim ──supported by──> Source
Domain vertical ──publishes──────> Public Record
Project Owner ──authorizes───────> Operator ──performs──────────> Attempt
Attempt ────────uses─────────────> Work Product
Attempt ────────produces─────────> Receipt
Decision Owner ─decides──────────> external Result
Session ────────may support──────> Person / Project / Action
Product ────────packages─────────> proven Capabilities for a recurring Workflow
Distribution surface ─delivers───> Product at a recognizable trigger
```

Projects are the only durable top-level work object. Public Records keep the semantics of their own domains. Source Claims, Actions, Attempts, Work Products, Results, Permissions, and Evidence are shared language, not a mandate for one generic database aggregate.

### States and events

The engine uses a small factual grammar. Individual domains may need richer states, but they should not create a universal enum before real workflows share the same lifecycle.

| Concept | Useful states |
| --- | --- |
| Source Claim | observed, published, stale, disputed, corrected, withdrawn |
| Action | proposed, prepared, awaiting authorization, authorized, withdrawn |
| Attempt | pending, performed, blocked, correction required, accepted, declined, completed |
| Follow-through | promised, due, completed, released, broken |
| Permission | requested, granted, revoked, expired |
| Project | active, paused, completed, abandoned |

Material domain events include `SourceClaimObserved`, `SourceClaimCorrected`, `ActionPrepared`, `ActionAuthorized`, `AttemptPerformed`, `AttemptBlocked`, `ResultObserved`, `FollowThroughPromised`, `FollowThroughCompleted`, `PermissionGranted`, `PermissionRevoked`, and `ProjectionPublished`.

These names describe facts worth preserving. They do not require event sourcing, a shared event bus, or immediate implementation as code.

### Capabilities

The engine can deepen through a small set of capabilities:

- find and reconcile source-backed local context;
- interpret an aim, constraints, requirements, and possible next actions;
- prepare Work Products and decisions for owner review;
- coordinate people, systems, places, deadlines, and dependencies;
- perform safe, authorized Actions and stop at consequential choices;
- detect blocks, deficiencies, changes, and required correction;
- complete promised Follow-through;
- preserve private, portable, permissioned Project continuity;
- verify Sources, Attempts, Results, and operational health; and
- distribute a canonical Product or record through the channel native to its Action.

AI and agents may perform or improve these capabilities. They are Operators, not a separate domain, visible product category, or source of authority.

### Evidence

Evidence remains typed by what it can establish:

| Evidence | Establishes |
| --- | --- |
| Source evidence | What a Source asserted or exposed at an observed time |
| Publication evidence | What Buffalo Projects made available locally or in a reachable system |
| Attempt Receipt | What was actually sent, changed, accepted, rejected, or blocked |
| Result evidence | What changed for the Project Owner outside Buffalo Projects |
| Repetition evidence | Whether the same burden and capability recur across independent attempts |
| Distribution evidence | Whether a channel repeatedly reaches the fitting trigger and produces Attempts |
| Market evidence | Whether a customer voluntarily adopts, funds, renews, expands, or refers because of the Result |

Capability, implementation, deployment, use, Attempt, Result, repetition, and market pull remain separate claims.

### Distribution

A distribution path belongs to the engine when it meets a recognizable trigger near the real Action. Current forms include search, source pages, calendars, resource pages, feeds, APIs, agent tools, direct referrals, and in-person Sessions.

Distribution adapters point to one canonical Product, Public Record, or owner-controlled continuation. They do not create competing copies, silently transfer source authority, or become product lines because they use different protocols.

### Permissions and trust

Authority is introduced at the point of need:

- public reading and local saving require no account;
- Source correction requires evidence, while representing a Source Owner requires proportionate verification;
- preparation can use only the context the Project Owner supplied or permitted;
- every consequential external Action requires explicit scope and owner approval unless the Project Owner established a narrower revocable policy;
- recovery, synchronization, protected collaboration, and publication receive separate Permissions;
- public and shared Projections remain separate from private Projects; and
- access, consent, employment, funding, attendance, contribution, and payment never imply one another.

## Govern consequential workflow expansion

The following are possibility spaces for products and workflows inside this decision's consequential-action scope, not adopted products or markets. Intelligence, research, Infrastructure, and Capability work that does not prepare or perform an external Action follows ADRs 0005 and 0006 instead.

| Expansion direction | Generated from the engine |
| --- | --- |
| New products | Package proven capabilities around a recurring Action, such as application preparation, source stewardship, or Project continuation |
| New workflows | Reuse source reconciliation, requirements, Work Products, authorization, Attempt Receipts, blocks, Follow-through, and Results for permits, grants, bids, registrations, hiring, selling, or neighborhood work |
| New customer types | Serve a Person pursuing their own aim, an Organization doing its own work, a Source Owner maintaining public information, or an institution funding a bounded Result without transferring participant ownership |
| New vertical markets | Add a distinct Public Record domain only when its source semantics, lifecycle, real Action, and sustained usefulness cannot deepen an existing vertical |
| New geographic markets | Recompile Sources, requirements, relationships, and distribution for another place only after Buffalo's engine works without founder reconstruction |
| New GTM wedges | Enter through the channel closest to the trigger: search intent, official-source continuation, source-health receipt, calendar, trusted referral, embedded resource, or a completed-work referral |
| Services becoming software | Operate a workflow manually first, then productize the repeated preparation, coordination, correction, or Follow-through burden |
| Agent-operated work | Let bounded Operators monitor Sources, research requirements, prepare Work Products, perform reversible approved steps, wait on Decision Owners, and verify Receipts while consequential choices remain human-owned |

Within this scope, new action capabilities should first deepen an existing Product or Workflow when that is the clearest route. A new Product is justified when a recurring audience, trigger, Result, trust boundary, and distribution path need a coherent public expression. Capability research outside this scope may begin independently under ADR 0005 and still requires real usefulness before public promotion.

## Probe and promotion model

New consequential workflow concepts begin as Probes. Other Intelligence, Capability, and Infrastructure experiments follow ADRs 0005 and 0006; when they approach a permanent public Product or an external Action, the applicable evidence and trust gates here still apply. A Probe may use temporary copy, manual operations, isolated code, a private workflow, a dated research or GTM record, or a reversible adapter. It should state:

- the real attempt and recognizable trigger;
- the blocked outcome or burden being tested;
- the Person or Organization whose Result matters;
- the exact work Buffalo Projects will perform;
- the authority and data boundaries;
- the evidence that would change the decision; and
- the condition for stopping or removing it.

A Probe may become a recurring Workflow or Capability only when independent attempts show that the same burden recurs, the Result matters, the trust boundary is understood, and the work strengthens the durable engine.

A Capability may become a Product only when people can understand and use it through a repeatable distribution path without founder reconstruction. A new permanent domain object additionally requires a distinct identity, lifecycle, authority boundary, and meaning that recur beyond one experiment.

Generated code, a route, a polished prototype, a schema, a source integration, registration, traffic, or one successful Attempt does not cross these gates by itself. Probes that fail should leave durable learning and receipts, not permanent navigation, packages, schemas, or public claims.

## Compile externally

The internal model may support many workflows, customer types, and Operators. Public language and navigation expose only the narrow Products and Actions that have earned clarity.

The current public compilation remains Jobs and Events on the accountless Map, their focused views and source-owned Actions, and accurate explanation of the planned Open Cohort interest path. Projects, adapters, agent capabilities, source stewardship, and possible new workflows remain invisible or subordinate until their public use and distribution are proved.

Public communication uses ordinary nouns and the concrete next Action. It does not expose the engine, capability catalog, internal context graph, agent architecture, experiment portfolio, or possible markets.

**Expand internally. Compile externally.**

## Relationship to existing architecture

[ADR 0002](./0002-product-architecture.md) continues to place current responsibilities in Public information, Incubator, and Projects. This decision defines the deeper company engine that can generate and connect those areas without treating them as the permanent limits of Buffalo Projects. It generalizes Project Owner to a Person or Organization while preserving person-owned Projects as the current path; organization-owned Projects remain unproved architectural capacity.

Implementation stays domain-specific until recurrence proves a shared abstraction. New vertical semantics remain inside their vertical. Shared pure rules may enter `packages/core`; shared schemas may enter `packages/schema`; remote I/O remains in the module or adapter that owns the workflow. Existing code does not become part of the engine merely because it can be generalized.

## Rejected alternatives

- **Current products define the company.** This makes every adjacent workflow appear unrelated and lets shipped scope determine strategy.
- **One generic local-resource model.** Jobs, Events, permits, services, and Projects have different owners, lifecycles, Actions, and trust boundaries.
- **Every request becomes a Project.** Many people need only a useful answer, record, or source-owned continuation.
- **Every Probe becomes a module.** Cheap creation would accumulate permanent concepts, dependencies, navigation, and maintenance.
- **A generic AI persona presented as the result.** Intelligence should remain attached to useful work and retained authority. ADRs 0005 and 0006 supersede the broader rejection of external Intelligence, Capability, and agent Infrastructure.
- **Organizations as tenants over people.** Organizations may own their own work and Sources, but never acquire a Person's Project or private context by funding, hosting, employment, or distribution.
