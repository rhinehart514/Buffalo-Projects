# Use Buffalo Projects' native company grammar

**Status:** Accepted company-language and product-model direction.

## Context

[ADR 0005](./0005-build-the-shared-intelligence-and-capability-layer.md) established the right ambition: Buffalo Projects should compound local Intelligence and Capability, make both reusable, release excellent first-party products, and become shared Infrastructure through usefulness. Its four-layer vocabulary—Intelligence, Capability, Platform, and Products—was a useful strategic scaffold, but it imported a generic technology-company decomposition into a company whose own name already contains a stronger model.

Words such as platform, ecosystem, operating system, and flywheel may still describe a precise property. They should not become Buffalo Projects' native grammar merely because ambitious technology companies commonly use them. Nouns define the product boundary before an interface or schema does.

## Decision

Buffalo Projects will organize durable company meaning around six privileged nouns and three higher-order nouns.

### Identity

- **Buffalo** is the place and connected system whose ability to make things happen Buffalo Projects exists to improve. It includes people, work, institutions, physical conditions, relationships, and history. Buffalo Projects works within Buffalo; it does not own Buffalo or speak for everyone in it.
- **Projects** are the owner-controlled units of progress: things a Person or Organization is trying to make happen. A Project is durable context for real work, not a generic container created from every search, event, or interaction.
- **Builders** are People acting to turn possibility into reality. Founder, student, researcher, operator, artist, public servant, and other identities may all describe a Builder. An Organization may also build and own Projects, but it does not become a Person by doing so.

### Operation

- **Intelligence** is continuously maintained, source-backed understanding of Buffalo: what exists, what changed, how things relate, who asserted a claim, what remains uncertain, and what matters to a particular Project.
- **Capability** is what a Builder, Organization, Project, or Buffalo can now do. Buffalo Projects creates Capability through research, software, matching, preparation, coordination, and bounded execution.
- **Infrastructure** is Intelligence and Capability made dependable, reusable, interoperable, and broadly available so Buffalo does not have to reconstruct the same systems repeatedly. APIs, agents, feeds, protocols, open-source tools, integrations, and first-party services may all be Infrastructure; the noun does not imply outside adoption before it exists.

### Higher-order orientation and consequence

- **Frontier** is the moving edge of technological possibility Buffalo Projects stays close to so changed capability costs alter what Buffalo can attempt.
- **Capacity** is how much useful work Buffalo's Builders and Organizations can actually accomplish. It is broader than Buffalo Projects usage or throughput.
- **Advantage** is the durable increase in Buffalo's effectiveness that emerges when Intelligence, Capability, Infrastructure, trust, and repeated Project progress compound. It must be evidenced rather than claimed from activity alone.

The operating model is a cycle, not a one-way stack:

```text
Frontier raises the ceiling of Capability
                         │
                         ▼
Builders / Organizations advance owner-controlled Projects
                         │
               results, failures, corrections
                         ▼
Intelligence about Buffalo becomes more useful and current
                         │
        repeated, dependable Capability becomes Infrastructure
                         │
                         ▼
                  Buffalo gains Capacity
                         │
                         ▼
                durable Advantage compounds
                         └──────────> enables more ambitious Projects
```

Buffalo Projects sits across this cycle: it maintains Intelligence, creates Capability, hardens reusable work into Infrastructure, and releases products through which Builders and Organizations advance Projects. Products are how people experience the work; `Products` is not a peer company layer.

## Supporting vocabulary

Other useful nouns retain narrower jobs:

- **Work** is actual effort underway inside or around a Project, broader than employment.
- **Opportunities** are contextual ways to participate or advance work: Jobs, Events, programs, funding, contracts, public Project needs, and other source-specific paths. `Opportunity` is an ordinary-language umbrella, not one canonical record type that erases each source owner's semantics or authority.
- **Commons** describes Infrastructure deliberately governed for broad shared access. It is an access and stewardship choice, not a separate product.
- **Network** describes observed relationships among Builders, Organizations, Projects, resources, and Opportunities. It is not a social-network product by implication.
- **Leverage** describes how technology multiplies useful effort; it is a property of Capability.
- **Progress** is an observed improvement in a Project or Buffalo. Activity, generation, publication, traffic, and engagement are not Progress by implication.

These nouns are not all navigation, schema roots, departments, or public claims. Public interfaces continue to use the smallest ordinary language that helps someone act. `Make something`, `Find something`, and `Join something` can be entrances without exposing Intelligence or Infrastructure as tabs.

## Relationship to earlier decisions

- This decision supersedes ADR 0005's treatment of **Platform** and **Products** as peer company layers and its claim that the company compounds four named layers. It preserves ADR 0005's strategic ambition, first-party product doctrine, compounding control points, institutional competition model, open and owned boundaries, and trust requirements. What ADR 0005 called platform work now belongs to Infrastructure when it is genuinely reusable and dependable.
- [ADR 0002](./0002-product-architecture.md) remains the current implementation and trust boundary. This decision does not promote an unshipped route, migrate the inherited Project model, or make every interaction a Project.
- [ADR 0003](./0003-expand-through-the-local-action-engine.md) continues to govern consequential external Actions.

## Consequences

- Company documents and decisions should explain Buffalo Projects through Buffalo, Projects, Builders, Intelligence, Capability, and Infrastructure before reaching for generic technology-company nouns.
- Frontier describes where Buffalo Projects looks; Capacity describes what it seeks to increase; Advantage describes a consequence it must earn.
- Infrastructure is judged by reuse, reliability, interoperability, and reduced reconstruction—not by the existence of an API or by calling something a platform.
- Project usefulness remains attached to owner-controlled work. Shared Intelligence may learn from public evidence and permissioned contributions without absorbing private Projects, relationships, or intent.
- Products can appear, combine, recede into Infrastructure, or disappear without changing the company grammar.
- Public claims remain narrower than the internal model. The vocabulary describes intended responsibility; it does not establish canonical Intelligence, increased regional Capacity, or durable Advantage.

## Rejected alternatives

- **Keep the generic four-layer vocabulary because it is familiar.** Familiarity is not worth making Platform and Products sound like the company's identity.
- **Turn all nine nouns into equal product areas.** The nouns have different jobs; exposing the model as navigation would recreate the product-suite problem.
- **Treat Buffalo as a system Buffalo Projects owns or optimizes unilaterally.** Buffalo Projects can improve shared conditions without claiming authority over the city, its people, or its institutions.
- **Collapse Capability and Capacity.** A capability is something that can be done; capacity is how much useful work can actually be accomplished.
- **Call every useful path an Opportunity object.** The umbrella is useful in language, but Jobs, Events, funding, contracts, programs, and Project needs retain different owners, facts, actions, and lifecycles.
