# Operational reference systems for Buffalo Intelligence

**Checked:** 2026-09-03

**Question:** Which open-source systems contain operating ideas Buffalo Projects should use when turning heterogeneous local sources, corrections, identity decisions, compilation, and Follow-through into dependable Intelligence and Capability?

**Decision owner:** [`COMPANY.md`](../../COMPANY.md) and [ADRs 0005–0009](../adr/README.md) own Buffalo Projects' direction. This note contributes implementation references. It does not adopt a dependency, shared schema, new domain noun, workflow engine, public claim, or roadmap.

## Evidence boundary

This is repository research performed through Octocode against the cited files and resolved default branches on the checked date. The repositories establish their documented models and code contracts, not their production reliability, adoption, or fit for Buffalo Projects. The Buffalo implications below are inferences tested against the current repository context.

The search deliberately favored mechanisms over companies that merely resemble Buffalo Projects. Open Referral, Nomenklatura, OpenLineage, Backstage, the Open Contracting Data Standard, and Temporal solve different problems. None is a template for the whole company.

## The call

Buffalo Projects should not make a mutable canonical record the atomic unit of local Intelligence.

The more durable internal model is:

```text
source observation or owner assertion
                 ↓
       preserved with provenance
                 ↓
 explicit identity and conflict judgments
                 ↓
 validated, reproducible compilation run
                 ↓
 current domain projection + field history
                 ↓
 product, API, agent, watch, or bounded Action
                 ↓
 Result, correction, failure, and Follow-through evidence
```

Buffalo Projects already implements parts of this in the Jobs and Events publication pipelines, stable source identities, quarantines, versioned repositories, and the result-to-capability loop. The references make the missing separation clearer: a source claim, an identity decision, a compilation result, and a current public view are different evidence with different owners and failure behavior.

Do not build one universal ledger before a real product needs it. Apply this model first where the repository already pays reconstruction cost: Organization identity shared across Jobs, Events, Spaces, and Cohorts; material change history; corrections and claim disputes; and long-running Follow-through.

## 1. Open Contracting: preserve releases, compile records

The Open Contracting Data Standard separates an immutable **release** published when a contracting process changes from a **record** that indexes all releases. A record can carry both a compiled latest view and a field-level versioned view. New releases update the compiled and versioned representations without rewriting the historical releases. ([releases and records](https://github.com/open-contracting/standard/blob/1.2-dev/docs/primer/releases_and_records.md))

The mechanism matters more than the contracting vocabulary. Buffalo currently needs to answer both “what is true enough to show now?” and “who said what, when, and what changed?” A single mutable Organization, Job, Event, Space, or source record cannot answer both cleanly.

**Buffalo implication:** preserve attributable observations and authorized corrections as immutable evidence, then derive the current domain projection. A correction should be able to supersede a claim without erasing the claim's existence. A source refresh should produce a new observation even when the public projection does not materially change. Field history should be generated only for fields whose change matters to a product, watch, dispute, or audit.

**Do not copy:** the contracting lifecycle, OCID vocabulary, or a universal release schema. Jobs, Events, Spaces, Cohorts, and later domains keep their own source semantics and authority.

## 2. Nomenklatura: identity is a judgment graph

Nomenklatura accepts source-shaped entities, generates possible matches, persists merge challenges and decisions, and exports consolidated entities. Its resolver is a graph whose edges are identity judgments. The current code represents four states: `positive`, `negative`, `unsure`, and `no_judgement`; a contradiction between positive and negative resolves conservatively to negative. ([design overview](https://github.com/opensanctions/nomenklatura/blob/main/README.md), [judgment contract](https://github.com/opensanctions/nomenklatura/blob/main/nomenklatura/judgement.py))

This is a better reference for Buffalo than “deduplicate by confidence score.” A match candidate is not an identity fact. “Not the same” and “not yet decided” are useful durable knowledge, especially when Organizations share names, move, rebrand, operate several Places, or appear differently across source systems.

**Buffalo implication:** evolve reviewed aliases and source-scoped identities toward explicit pairwise judgments with provenance, reviewer or rule identity, reason, and time. Preserve negative and uncertain decisions so later ingestion does not ask or guess again. Choose a canonical identifier for a resolved cluster without deleting its source identities.

**Do not copy:** automatic transitive merging without a Buffalo-specific conflict policy. Organization identity can affect claims, management authority, public attribution, and deletion; a fuzzy match never grants authority.

## 3. Backstage: owners publish; processors compile; failures keep the last good view

Backstage's Software Catalog ingests entities from external authoritative sources. Files commonly live near what they describe and are maintained by their respective owners. Entity providers feed raw data; policies establish baseline shape; processors validate, analyze, mutate, and emit relations; stitching assembles the final API-visible entity. The catalog tracks which provider supplied each entity, and processing errors do not replace the previous error-free final version. ([life of an entity](https://github.com/backstage/backstage/blob/master/docs/features/software-catalog/life-of-an-entity.md))

Backstage also distinguishes provider-owned roots from entities emitted during processing and tracks their dependency graph. That makes removal and orphaning explicit instead of letting a failed crawl silently erase downstream entities.

**Buffalo implication:** treat each source adapter or authorized Organization contribution as an owned input set. Make validation, enrichment, relation emission, and final projection separate stages. On a transient fetch or validation failure, retain the last accepted public projection with visible freshness and health rather than converting failure into absence. Track derived dependencies so removing one source observation invalidates only outputs that no other evidence supports.

This is especially relevant to the current Organization/Space/Cohort work: Organization-authored facts and source-observed facts can enter through different providers, remain distinguishable, and compile into one public-safe view without turning the Organization into a tenant or shared login.

**Do not copy:** Backstage's software ontology, admin-heavy portal, or assumption that a central catalog owns the final meaning. Buffalo's Source Owners and Organization operators keep their legitimate authority.

## 4. OpenLineage: provenance belongs to runs, inputs, and outputs

OpenLineage defines a generic model of jobs, runs, and datasets with consistent naming and extensible facets. It instruments work while it is running and lets integrations share a common event contract rather than independently reconstruct lineage. ([repository overview](https://github.com/OpenLineage/OpenLineage/blob/main/README.md))

Buffalo's current provenance is strongest at the source-record boundary. It will also need operational lineage: which observed inputs, rules, model or code version, permissions, and human judgments produced a Brief, match, compiled public view, notification, or prepared Action.

**Buffalo implication:** when a Capability produces a consequential Work Product or public projection, assign the production run a stable identity and record exact input references and output references. Add domain-specific facets for source authority, observation time, license, uncertainty, permission, and review. This gives corrections and evaluations a reproducible target without exposing private raw traces.

**Do not copy:** data-engineering vocabulary into the product or store every agent trace. Provenance should establish reproducibility, responsibility, and safe learning with the minimum retained evidence.

## 5. Open Referral profiles: share a core without flattening local domains

Open Referral's Human Services Data Specification defines a minimal machine-readable core for organizations, services, locations, and accessibility. Its Profiles mechanism allows a specific geography, sector, or use case to extend or override that core through independently versioned, machine-resolvable schema modifications. ([specification overview](https://github.com/openreferral/specification/blob/3.3/README.md), [Profiles specification](https://github.com/openreferral/specification/blob/3.3/docs/hsds/profiles.md))

The useful lesson is not that Buffalo Projects should adopt HSDS as its Organization model. It is that interoperability does not require every publisher and domain to accept one maximal schema.

**Buffalo implication:** keep a small shared publication envelope—stable identity, kind, provenance, authority, freshness, and links—while deep domain modules own their fields and lifecycle. If outside consumers need a cross-domain contract, publish named, independently versioned profiles compiled from those owners. This aligns with ADR 0007's deep modules and shared projection contracts better than a growing universal Organization dictionary.

**Do not copy:** the directory as the product, or profile machinery before two real producers or consumers need different conformant views.

## 6. Temporal: Follow-through is durable state with typed messages

Temporal describes Workflows as application logic executed resiliently with automatic handling of intermittent failures and retries. Its message model distinguishes read-only Queries, asynchronous write Signals, and synchronous tracked Updates whose sender can receive completion or failure. ([server overview](https://github.com/temporalio/temporal/blob/main/README.md), [workflow message passing](https://github.com/temporalio/documentation/blob/main/docs/encyclopedia/workflow-message-passing/workflow-message-passing.mdx))

That distinction maps cleanly to Buffalo's authority boundary:

- inspect the state of promised work without changing it;
- send an external fact or owner decision without pretending the whole workflow completed; and
- request a validated state change whose acceptance and result are tracked.

**Buffalo implication:** model long-running Actions and Follow-through as replayable state transitions that can wait for a Decision Owner, survive process failure, retry idempotent technical work, and expose exact status. Keep acceptance of an instruction separate from completion of the real-world Result.

**Do not copy:** Temporal as an infrastructure dependency before Buffalo operates enough long-running workflows to justify it. First borrow the semantics and prove them in one Action bridge; adopt a durable execution engine only when homegrown persistence and recovery become the repeated burden.

## The combined system none of these references provides

Each reference stops before Buffalo Projects' full problem:

- OCDS preserves public change but is specific to contracting processes.
- Nomenklatura resolves entity identity but does not establish source or decision authority.
- Backstage compiles owner-maintained catalog inputs but is designed for internal software estates.
- OpenLineage records computational provenance but not legitimate human authority or real-world Results.
- Open Referral supports interoperable publication but remains organized around service directory information.
- Temporal carries execution state but cannot decide whether Buffalo Projects had permission to act or whether the external world actually changed.

Buffalo's opportunity is the combination: maintained local assertions, explicit identity and conflict judgments, source- and owner-aware compilation, reproducible Capability runs, owner-controlled durable execution, and honest Result evidence. That is closer to regional Intelligence and Infrastructure than another portal, directory, graph, or agent wrapper.

## Smallest useful implementation sequence

1. **Material change ledger:** for one current Jobs or Events source, preserve successive observations and derive the current projection without changing the public product contract.
2. **Organization identity decisions:** represent positive, negative, uncertain, and untouched candidate matches separately from aliases; require explicit authority checks for management claims.
3. **Compilation receipt:** for one generated public projection or Brief, record the run, exact public inputs, code or rule version, output, and validation status.
4. **Last-known-good behavior:** prove that a broken refresh cannot silently remove or replace an accepted public record and that freshness remains visible.
5. **One durable Action bridge:** carry a single source-owned process through instruction, validation, waiting, official handoff, Receipt, Result observation, retry, and recovery.

The first four can strengthen existing product truth without announcing a new surface. The fifth remains gated by ADR 0003 and explicit authority.

## What would change the decision

Prefer a simpler mutable-record model if source history produces no user-visible correction, watch, dispute, evaluation, or recovery value and can always be reconstructed cheaply from upstream systems. Avoid shared compilation machinery if the domains do not reuse identity, provenance, validation, or delivery contracts in practice. Adopt a dedicated lineage or workflow dependency only when repeated runs show that the semantic model is stable and maintaining equivalent reliability locally costs more.

Deepen this direction if field history makes watches materially better, negative identity judgments prevent repeated false merges, multiple modules compile from the same Organization evidence without losing authority, failed refreshes preserve trustworthy public state, or a durable workflow completes real Follow-through that the current request-response model loses.
