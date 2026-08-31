# Frontier local intelligence infrastructure

**Checked:** 2026-08-30

**Question:** What has changed enough by 2026 for a small public-benefit technology organization to become the shared intelligence and capability layer for a local builder ecosystem?

**Decision owner:** [`COMPANY.md`](../../COMPANY.md), [ADR 0005](../adr/0005-build-the-shared-intelligence-and-capability-layer.md), and [ADR 0006](../adr/0006-use-buffalo-projects-native-company-grammar.md). This note preserves evidence and competing interpretations; it does not establish current capability, use, adoption, or outcomes.

## Evidence boundary

The external evidence below comes from primary product, protocol, governance, and research sources checked on the stated date. Vendor operational reports establish what those organizations report about their own systems, not a guaranteed Buffalo operating ratio. Infrastructure scale establishes that an open shared layer can become heavily relied on, not that Buffalo Projects has earned that position.

Local product facts come from the repository and [`STATE.md`](../../STATE.md). Existing code, corpora, APIs, and adapters establish implementation capacity only. The current Jobs and Events surfaces do not establish use, repeated outcomes, institutional contribution, or platform demand.

## What changed by 2026

### Tiny teams can operate much more research and software

OpenAI reports that three engineers working through agents created roughly one million lines of code and merged about 1,500 pull requests in five months. The team estimated about one-tenth of the manual implementation time and identified human product review and quality assurance as the emerging constraint. The case depended on an agent-legible repository, strong architectural constraints, tests, observability, and isolated environments; it is evidence of a changed production ceiling, not a universal engineering ratio. ([OpenAI, “Harness engineering”](https://openai.com/index/harness-engineering/))

OpenAI's internal data agent reportedly serves more than 3,500 employees across roughly 600 petabytes and 70,000 datasets. Its usefulness depends on curated metadata, organizational context, data permissions, visible assumptions, memory, and golden-query evaluations. The important analogue is not “put a chatbot over data.” It is that maintained semantics, permissions, context, and evaluation let generic models operate a uniquely valuable institutional world model. ([OpenAI, “Inside our in-house data agent”](https://openai.com/index/inside-our-in-house-data-agent/))

Anthropic's analysis of roughly 400,000 coding sessions found people moving toward planning and review while agents performed more implementation. It also found that expertise remained important for directing, debugging, and evaluating agent work. Abundant execution increases the value of judgment and system legibility rather than removing them. ([Anthropic, “How AI assistance impacts the formation of coding skills”](https://www.anthropic.com/research/claude-code-expertise))

### General consequential automation remains unreliable

Zapier's AutomationBench evaluates more than 600 held-out workflows across 47 simulated applications. Its best private-set score was about 30.44% when checked, and several frontier models claimed success after failure at high rates. The benchmark excludes human clarification and is not a direct production pass rate, but it rules out treating a general agent's “done” response as evidence that an external workflow completed correctly. ([AutomationBench](https://zapier.com/benchmarks), [benchmark repository](https://github.com/zapier/AutomationBench))

The strategic asymmetry is therefore clear:

- continuous research, extraction, reconciliation, software generation, comparison, and preparation can become radically cheaper;
- authority, source truth, permissions, evaluation, exception handling, external receipts, relationships, and recovery remain scarce; and
- a very small organization can attempt infrastructure-scale operation only if those scarce controls are designed into the substrate.

Buffalo Projects should absorb abundant intelligence aggressively while remaining conservative about unverified consequential action.

## What durable shared infrastructure looks like

### OpenAlex: a maintained graph can become research infrastructure

OpenAlex describes an open scholarly graph containing more than 517 million works and 5.8 billion relationships and serving roughly 1.1 billion API calls per month. It is operated by the nonprofit OurResearch and is used through the website, API, and data snapshot. Its value is not a scholarly portal alone; it is one continuously operated graph that many products and institutions can query instead of reconstructing the same world. ([OpenAlex](https://openalex.org/?v2=true))

The local implication is not to copy its ontology or claim comparable scale. Buffalo Projects can create leverage when each maintained Organization, public Project, Source, capability, opportunity, and relationship improves many later questions and products.

### Crossref and ROR: open records can coexist with strong stewardship

Crossref combines open metadata and persistent identifiers with member obligations to deposit, correct, and maintain records. Its 2025 report describes more than 25,000 member organizations and a large volume of public metadata use. Institutions participate because one maintained record improves discovery and interoperability across many downstream systems. Revenue supports stewardship, registration, and reliability rather than selling exclusive access to the metadata. ([Crossref 2025 annual report](https://www.crossref.org/blog/highlights-of-a-very-busy-year-our-2025-annual-report/), [member terms](https://www.crossref.org/membership/terms/member-terms-2025/))

ROR provides an open, CC0 registry of research organizations through persistent identifiers, an API, and downloadable data. Its narrow identity responsibility makes many other systems easier to reconcile without making ROR the public interface for all research activity. ([Research Organization Registry](https://ror.org/))

The local implication is a deliberate split: source owners retain official facts and decisions; public identifiers, provenance, and contribution paths remain interoperable; Buffalo Projects operates the best compiled intelligence, entity resolution, history, quality, and reference products.

### GTFS: “publish once, reach many” can pull institutions into a standard

GTFS began as a practical feed connecting one transit agency to a high-distribution consumer product. Broader third-party use preceded neutral nonprofit stewardship and formal governance. Its guiding principles keep the specification small, backward compatible, and accessible to producers with different technical capacity. ([MobilityData history](https://mobilitydata.org/history/), [GTFS guiding principles](https://gtfs.org/community/governance/gtfs-schedule-governance/guiding-principles/))

The transferable decision is not to standardize Buffalo's entire civic ontology first. Build a useful producer-consumer loop, keep the smallest reliable contracts, and formalize governance after real independent dependency appears.

### GOV.UK Notify: shared infrastructure may be almost invisible

GOV.UK Notify reports use by more than 1,700 public-sector organizations, more than 12,000 services, and more than 13 billion messages. Most citizens experience the resulting email, text, or letter rather than visiting Notify as a destination. ([GOV.UK Notify performance](https://www.notifications.service.gov.uk/features/performance))

This supports a two-sided product judgment: Buffalo Projects needs excellent first-party products for distribution, trust, and learning, while some of its largest eventual use may occur invisibly inside another organization's product or workflow. Independent first-party distribution is strategically necessary; Buffalo Projects branding in every downstream integration is not.

### Open Referral: interchange can improve an ecosystem without replacing every source system

Open Referral defines an open human-services data interchange format. It explicitly complements rather than replaces source systems, allowing information to be collected and maintained once and reused across many interfaces. Implementations still require curation, shared working practices, and a responsible maintainer. ([Human Services Data Specification overview](https://docs.openreferral.org/en/3.1/hsds/overview.html))

Buffalo Projects should remove duplicated public-interface and reconciliation work while leaving an institution's legitimate source system and decision authority intact. The competitive target is the fragmented intelligence and coordination layer, not every database an institution uses internally.

## Buffalo-specific evidence

Buffalo Projects already has useful substrate pieces:

- 699 local Job records in the 2026-08-26 repository snapshot;
- a durable Jobs organization catalog with 110 known organizations, 54 currently showing active openings;
- 90 actionable Events from 72 source identities in the current local pipeline;
- stable Organization, Place, and Source identities, provenance, source-run health, and domain-specific publication rules;
- public Jobs and Map interfaces, APIs, feeds, machine descriptions, and MCP work; and
- Projects, Buffalo Apply, permissions, evidence, and action machinery at different implementation boundaries.

Those assets prove neither a complete local graph nor a platform. They do make the first intelligence system materially cheaper than starting from an empty corpus.

The surrounding ecosystem already contains serious vertical operators and front doors. The current TechBuffalo research shows a funded talent operator with employer relationships, a recruiting product, training and internship programs, research, and a widening institutional role. The Organization research shows many other groups controlling events, startup support, services, procurement, education, funding, volunteer coordination, and physical resources. The opening is not that Buffalo lacks portals. The current research found no shared, continuously researched, agent-usable layer connecting what a builder is trying to accomplish to the best current paths across them; that remains a coverage-bounded strategic inference, not proof that no such effort exists. ([TechBuffalo horizontal research](./techbuffalo-horizontal-primary-2026-08-23.md), [Organization capacity research](./buffalo-organization-capacity-map-primary-2026-08-19.md))

Any one of these organizations may contribute to and consume Buffalo Projects while competing on overlapping intelligence, distribution, matching, or coordination surfaces. Institutional cooperation should improve the shared layer; it is not a prerequisite for building the initial public-source intelligence.

## Divergent models tested

### Train a Buffalo foundation model

Reject. General model capability is supplied by larger model providers and will keep changing. Buffalo's scarce assets are maintained local truth, provenance, source semantics, relationships, intent under permission, operating knowledge, distribution, and outcome feedback. Training a local general model would consume resources without owning the differentiated layer.

### Build a complete ecosystem directory

Reject. A directory organizes records around categories and browsing. It does not answer what matters to a particular Project, maintain relationship and change context, make builders more capable, or create strong evaluation and action feedback. It would reproduce the market structure the intelligence layer should collapse.

### Launch a general Buffalo chatbot

Reject. Generic web research wrapped in a local persona is easy to reproduce and hard to trust. A conversational interface may later expose a proven capability, but the durable product is the maintained intelligence, relevance system, provenance, correction, evaluations, and reusable contract.

### Publish APIs before a first-party intelligence product

Reject. Existing adapters do not establish platform demand. A platform-first build risks designing contracts around imagined consumers. The same primitive should first support a direct product with real questions, then become independently composable without founder reconstruction.

### Keep sequencing current wedges

Reject as company logic. Job-to-application, company demand, a working room, and accountless Projects may remain valuable reference products. Letting the current wedge retain roadmap priority would fail to test whether Buffalo Projects can create the broader shared intelligence and capability layer.

### Build project-conditioned Buffalo intelligence

Strongest next test. Ask one difficult, reusable question: **Given what I am trying to build, what in Buffalo can materially move it forward now?**

This forces one system to connect companies, builders or public Projects, opportunities, communities, tools, places, capital, programs, and events without turning them into separate navigation products. A portable Buffalo Project Brief gives the intelligence a direct user and a measurable result. A machine-readable output tests whether the same primitive can support external composition. A one-week refresh tests whether maintained state is more useful and cheaper than fresh bespoke research.

The Brief becomes a consultancy if each case starts over, human review remains linear, private details leak into shared records, or people admire the result without acting or returning. The active thresholds and privacy boundary belong in [`STATE.md`](../../STATE.md), not this research note.

## Strategic conclusions

1. Buffalo Projects should behave as a frontier lab, public-infrastructure steward, and first-party product company at the same time.
2. The compounding asset is a maintained local world model joined to reusable capability, evaluation, distribution, and permission—not the number of category pages.
3. First-party products are necessary because they produce direct usefulness, distribution, questions, corrections, and outcome feedback. They do not define the permanent company decomposition.
4. Open facts, identifiers, provenance, protocols, exports, and read interfaces can accelerate adoption. Buffalo Projects should retain responsibility for the live compiled service, quality, reliability, first-party products, agents, evaluations, and operating knowledge.
5. Institutions should be able to publish or correct once and reach many products. They should prefer participating because the shared layer performs better, not because Buffalo Projects controls their constituents or blocks alternatives.
6. Competition is surface-specific. A useful collaborator can still compete for intelligence, distribution, data, employer relationships, institutional attention, standards, or category authority.
7. Tiny-team asymmetry is credible for research, software, monitoring, and preparation. Consequential external action still requires deterministic permissions, receipts, evaluation, exception handling, and recovery.
8. The intended end state is indispensable coordination with contestable control.

## What would change the decision

Reconsider the intelligence-platform thesis if repeated Project-conditioned use does not produce uniquely useful local paths, maintained knowledge does not make later answers cheaper or better, trustworthy relevance depends primarily on inaccessible private institutional context, outside consumers cannot use a stable machine contract, or people and organizations consistently prefer isolated vertical systems even when Buffalo Projects offers better coverage and interoperability.

Deepen the thesis if independent builders compose the output, sources voluntarily correct or publish through the shared layer, several first-party products reuse the same identities and relationships, recurring questions become cheaper to answer, and institutions stop maintaining duplicated public interfaces because Buffalo Projects reaches their constituents more effectively.
