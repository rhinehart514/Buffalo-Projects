# Compile deep modules through shared capability and surface runtimes

**Status:** Accepted technical and product-surface direction.

## Context

[ADR 0005](./0005-build-the-shared-intelligence-and-capability-layer.md) establishes the shared Intelligence and Capability strategy. [ADR 0006](./0006-use-buffalo-projects-native-company-grammar.md) establishes the company model and keeps Infrastructure mostly beneath the product. Neither decision specifies how new domains can deepen without turning Buffalo Projects into a suite of portals or flattening unlike records into one generic schema.

Jobs and Events already show the useful boundary. They retain different source semantics, publication lifecycles, records, and source-owned actions while sharing Organization, Place, Source, Map, and distribution behavior. Future domains such as procurement, permits, funding, and training need the same freedom to remain precise and the same pressure to reuse what genuinely compounds.

Recent agent systems also make progressive capability loading, shared execution context, typed tools, and model-assisted interface composition practical. Those vendor examples are evidence about available techniques, not proof that this architecture will produce useful Buffalo Intelligence, retention, adoption, or outcomes. The dated research in [`docs/research`](../research/README.md) owns those comparisons and qualifications.

## Decision

Buffalo Projects will be one horizontal Intelligence and Capability system composed from deep domain modules and compiled into a small number of human-facing surfaces.

```text
domain modules
      |
      v
shared Intelligence and Capability
      |
      v
query projections
      |
      v
surface runtime
      |
      v
web / mobile / API / MCP / partners / agents
```

Modules may multiply. Permanent surface families should not. New capability deepens an existing surface before it creates a destination.

### Intelligence kernel

The kernel owns only concepts that remain meaningful across domains:

- stable identity and entity resolution;
- Sources, Source Claims, observations, provenance, and observed time;
- relationships, changes, contradictions, corrections, freshness, and confidence;
- geographic assertions at the precision supported by evidence; and
- Project-conditioned relevance without absorbing private Project state.

The kernel does not own a universal `Opportunity`, `Resource`, lifecycle, authority model, or record table. A Job, Event, solicitation, permit, grant, and zoning rule retain different canonical owners, facts, states, and legitimate actions. Horizontal Intelligence connects domain records; it does not erase them.

Identity resolution cannot merge records from shared labels, URLs, employment, or geography alone. Promoted merges need attributable evidence, durable aliases, correction and redirect behavior, and review appropriate to their effect. Shared kernel contracts do not require one graph database or event bus.

### Deep domain modules

A module owns a complete domain slice: acquisition, domain records, identity resolution against kernel contracts, publication and lifecycle rules, change detection, queries, specialized actions, renderers, and evaluations. A directory or folder boundary alone does not establish a module.

Each module publishes one versioned, serializable manifest with seven contract facets:

1. **Records** — domain nouns, canonical ownership, state class, and schema references.
2. **Sources** — acquisition references, source authority, and the records they may support.
3. **Changes** — material domain changes and their detection references.
4. **Capabilities** — typed operations the runtime may progressively disclose.
5. **Renderers** — authored representations available to shared surfaces.
6. **Policies** — domain-specific additions to shared permission and publication rules.
7. **Evaluations** — suites that test domain interpretation, behavior, trust, and recovery.

Action execution and Watch lifecycles are not speculative module-manifest facets. A module may expose a real preparation or monitoring Capability once it exists, while the Action and Watch contexts retain their own authority, persistence, delivery, Receipt, and recovery contracts. Removing those premature facets is the `2.0.0` module-contract boundary.

Manifests contain descriptors and references, not live credentials, private context, executable closures, canonical records, or model prompts with hidden authority. A composition root maps known references to statically controlled implementations; manifest strings never become unrestricted dynamic imports. This keeps registration inspectable and lets runtimes defer implementation loading.

### Capability runtime

The runtime assembles only the capabilities needed for the current intent, object, or Project. It owns capability discovery, context assembly, model selection, tool invocation, permission checks, execution, evaluation, retries, observability, review, and recovery.

Models interpret intent and combine permitted capabilities. Models do not own canonical data, permissions, source or decision authority, domain semantics, or consequential choices. Model providers, costs, and context strategies remain replaceable.

The runtime may use capabilities such as understand, research, find, reconcile, explain, match, compare, monitor, prepare, coordinate, perform, verify, and recover. This vocabulary describes reusable behavior; it does not require one universal implementation or lifecycle.

### Query and projection layer

Human questions that combine several bounded contexts are explicit, rebuildable query projections. The initial contract kinds are Buffalo Now, public Buffalo Field, private Project Field, Object Inspector, Strongest Moves, Meaningful Changes, Comparison, Project Brief, Your Work, and Action Review. These names describe what a person needs to understand; Map, rail, card, modal, and sidebar are rendering choices.

Every projection carries a version, generation time, evidence references, and one of three scopes:

- **public** for shared source-backed Intelligence such as Buffalo Now;
- **working context** for ephemeral interpreted intent that has not become a Project; and
- **Project** for owner-controlled continuity and private Project-conditioned interpretation.

Project Field, Strongest Moves, and Project Brief cannot be public. Your Work and Action Review require Project scope. A public fact that an Organization added openings is distinct from a private interpretation that those openings matter to a particular Project.

Projection envelopes are horizontal contracts, not horizontal domain schemas. Their payloads retain separate Job, Event, procurement, permit, Place, and Organization semantics. An Inspector may use a common presentation grammar while each domain decides which facts, changes, relationships, sources, and valid capabilities populate it.

Recommendations remain derived read state. A strongest move does not become an Action until someone deliberately prepares it; an Action does not become an Attempt; and an Attempt does not prove a Result. The existing Action authority, permission, Receipt, and recovery boundary governs each crossing.

The Map is a renderer over projections. It may position, cluster, filter, and present already compiled facts, but it cannot own domain publication, identity resolution, relevance, change interpretation, or cross-domain composition. The same projection may feed a desktop Map, a narrow list, MCP JSON, or a return brief without making any adapter canonical.

### Surface runtime

The product selects the smallest authored surface that fits:

```text
intent
+ current object or Project
+ relevant Intelligence and Capability
+ permission and work state
+ device and distribution channel
= smallest useful surface
```

The durable surface families are:

- **Start** for unfinished intent, search, addresses, URLs, documents, and known objects;
- **Explore** when the target is not yet known, using Map, lists, filters, comparisons, and local context;
- **Object** for a deep source-backed view of one domain record or owner-controlled Projection; and
- **Work** after someone deliberately chooses Project continuity, with its decisions, artifacts, watches, Attempts, and Receipts attached under the authority that governs each one.

Return and supervisory views are earned states of these surfaces, not permanent destinations. Return leads with material change, the strongest current move, and any real decision. Supervision appears only when several Projects, watches, delegated operations, exceptions, or approvals create a need.

Renderers are authored and bounded. A model may select, populate, and combine registered renderers; it does not generate arbitrary trusted UI or move source, uncertainty, permission, status, approval, Receipt, or recovery information out of their required locations.

The surface runtime is a pure, versioned projection mechanism over already normalized public records or authorized owner data. It is not a generic crawler, ranker, source-authority resolver, HTML executor, or Action engine. It cannot compile directly from raw private persistence records or treat fetched content as instructions.

Every compiled claim preserves its Source, observation time, uncertainty, authority, and permitted next action. “Few surfaces” means few recognizable public invitations, not one route, authentication shell, quota, or effect boundary for unlike work.

### Watches

Watching is the first horizontal primitive this decision prioritizes. A watch records a subject, supported meaningful change types, owner, cadence, delivery preference, and expiration. The module defines which changes are meaningful; shared Infrastructure owns scheduling, deduplication, permission, delivery, pause, expiry, and failure recovery.

A watch is not an engagement notification. Delivery must state what changed, why the subscribed condition matched, source and observation time, and what—if anything—now requires a decision.

The watch contract does not establish cross-session persistence, an account model, a notification data plane, or permission to retain private intent. Those behaviors require an explicit owner, retention and deletion rules, and a bounded implementation probe.

### State boundaries

The implementation keeps four forms of state logically distinct:

1. **Public Intelligence** — source-backed entities, records, claims, observations, relationships, and history.
2. **Private Project state** — owner-controlled intent, constraints, choices, relationships, artifacts, progress, and permissions.
3. **Execution state** — runs, checkpoints, retries, approvals, Actions, Attempts, Receipts, failures, and recovery.
4. **Read projections** — Maps, indexes, timelines, briefs, feeds, Organization pages, and other rebuildable compiled views.

A convenient projection never becomes canonical by implication. Moving information between these state classes requires the authority already established by ADRs 0002, 0003, 0005, and 0006.

### Deployment and dependency direction

Buffalo Projects remains a modular monolith: one monorepo, coherent deployment, strong package boundaries, separate asynchronous workers where needed, versioned contracts, and shared observability. Microservices require a later operational reason; module count alone is not one.

The intended source dependency direction is:

```text
distribution adapters -> interface renderers -> query projections
query projections -> capability/application composition -> module contracts -> kernel contracts
```

Implementations are joined at explicit composition roots. The kernel cannot import a domain module. A domain module may use kernel contracts but cannot import a surface or distribution adapter. A surface receives domain behavior through registered capability and renderer contracts rather than reaching into a module's storage.

Web, API, MCP, partner, and agent adapters may distribute the same contracts under different authority and effect boundaries. External composition does not replace the first-party product or its direct usefulness, feedback, and public accountability.

## First implementation sequence

1. Establish the versioned module, capability, projection, and surface contract types without migrating current storage or routes.
2. Adapt Jobs and Events around those contracts in place. Their current public behavior remains authoritative until each adapter has parity tests.
3. Compile Buffalo Now as the first public cross-domain projection and keep the Map as one renderer over it.
4. Deepen the Intelligence kernel around temporal Source Claims, relationships, change events, corrections, and freshness.
5. Prove working-context and Project scope through Project Field and source-backed Buffalo Project Briefs.
6. Ship watches first on existing source-backed records and queries.
7. Add one materially different bounded module—procurement or Place feasibility—to prove reuse without creating another directory or top-level destination.

Every step must remain reversible. A failed module can be removed without deleting shared identities, corrupting private Projects, breaking unrelated surfaces, or leaving an unsupported permission or execution path.

### Implemented foundation

Jobs and Events now publish validated manifests, evaluations, and read capabilities from their existing domain owners. A static application composition root verifies every capability and renderer reference, resolves serialized records back through stable public identity, admits only records present in the canonical public indexes, and compiles complete production Job and Event Object view models. Explore is a renderer over rebuildable query projections, not a second per-record compilation path: Map, Jobs, Events, and Job groupings consume Buffalo Now or evidence-scoped collection projections. Domain publication, source authority, and continuation URLs remain unchanged. The shared Job projection deliberately excludes street and postal detail.

The pure `@buffalo/projection-contracts` package now validates projection kind, version, evidence, serialization, immutability, and public, working-context, or Project scope. `BuffaloNowProjection` is the first production cross-domain read model. An application read adapter supplies already-published Job and Event records without compiling an interface surface. The projection preserves distinct payloads, source-scoped provisional Organization and Place identity, reviewed aliases, normalized Event timing, and record-level source observation evidence. The accountless Map initially receives a compact `BuffaloFieldProjection`; selecting one published identity loads its evidence-backed public `ObjectInspectorProjection` through a bounded read route. Inspector-only opening details, source continuations, summaries, and media no longer cross the initial RSC boundary. Architecture tests enforce that domains cannot import queries, queries cannot import the interface composition runtime or private Project state, and the Map cannot bypass the query layer.

The bounded Project Field compiler can compile admitted Job and Event candidates into ephemeral Project Field, Strongest Moves, Meaningful Changes, and Object Inspector projections and return a validated portable Project Brief without persisting intent or performing an Action. Candidate capabilities come only from the registered module catalog, original typed Job/Event payloads remain attached, and malformed model output fails closed. The standalone `/field` Start surface was retired after implementation because it was the wrong product entry point; it now redirects to the public Map. The compiler and Brief contracts remain capability work, not an active destination. Current public inputs do not contain comparable history, so Meaningful Changes remains honestly empty.

Private Projects now publish a local authorized-read capability. Each readable Project compiles into a Project-scoped `your-work` projection and authored Work renderer; `/app` composes those per-Project results and owns its non-projection empty state. Public Builder and Project HTML, metadata, and JSON share one public-safe composition read model. Vouch routes delegate bearer-token, owner-history, redemption, and moderation persistence to the canonical Vouch service.

This foundation is not yet a general agent execution system. It does not provide model routing across arbitrary modules, persistent watches, workflow checkpoints, consequential Action execution, Attempts, Receipts, or recovery.

## Relationship to earlier decisions

- [ADR 0002](./0002-product-architecture.md) remains the current implementation placement and trust boundary until code moves behind these contracts with parity evidence. This decision does not declare the proposed package tree implemented.
- [ADR 0003](./0003-expand-through-the-local-action-engine.md) remains the authority, permission, Attempt, Receipt, evidence, and recovery boundary for consequential Actions exposed by any module.
- [ADR 0005](./0005-build-the-shared-intelligence-and-capability-layer.md) remains the strategic direction. This decision specifies how deep domain semantics and shared Infrastructure compose technically.
- [ADR 0006](./0006-use-buffalo-projects-native-company-grammar.md) remains the company and product-language decision. `Module`, `runtime`, and `surface` are implementation terms, not new peer company nouns or required navigation.

## Consequences

- A new domain must preserve its own semantics while reusing identity, provenance, changes, Project relevance, watches, permission, execution, evidence, recovery, distribution, and authored renderer contracts where they apply.
- A new module does not earn top-level navigation, a new account type, an agent shell, a dashboard, or duplicated Organization and Place records.
- Shared abstractions are admitted through repeated domain use. An illustrative interface is a constraint on experiments, not evidence that every facet deserves implementation now.
- Jobs and Events should first gain adapters and parity tests, not be rewritten into new folders.
- Surface coherence is evaluated by complete journeys and return usefulness, not by how many capabilities or components can be displayed.
- The architecture creates obligations for versioning, provenance, permission, evaluation, observability, and recovery before broad autonomous execution.

## Rejected alternatives

- **A suite of domain products.** It duplicates identity, watching, permission, distribution, and interface shells while forcing people to understand the company's decomposition.
- **One generic ontology.** It hides real differences in source authority, lifecycle, fields, changes, and legitimate action.
- **One omniscient chat surface.** Conversation may accept intent, but it cannot replace stable objects, permissions, authored renderers, execution state, or recovery.
- **Arbitrary model-generated UI.** It weakens spatial memory and can hide evidence or authority boundaries.
- **Immediate repository reorganization.** Moving code before contracts and parity evidence would confuse a diagram with implementation.
- **Microservices by module.** Distribution cost and failure modes are not justified by the current scale or team.

The governing principle is: **stable contracts, replaceable models, deep modules, few surfaces.**
