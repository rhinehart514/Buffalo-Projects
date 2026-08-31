# Decomposing Buffalo Projects

**Checked:** 2026-08-30  
**Question:** How should Buffalo Projects' accepted direction decompose into coherent public products, shared internal capabilities, workflows, channels, and probes without letting today's releases become the company's limits?  
**Status:** Dated research and recommendation, not an adopted product decomposition, operating process, roadmap, or claim of use.  
**Relationship:** This note takes [`COMPANY.md`](../../COMPANY.md), [`STATE.md`](../../STATE.md), [ADR 0003](../adr/0003-expand-through-the-local-action-engine.md), and [ADR 0004](../adr/0004-organize-future-products-by-seven-territories.md) as premises. It does not supersede [`owner-side-action-company-primary-2026-08-30.md`](./owner-side-action-company-primary-2026-08-30.md); it investigates the product boundaries and judgment layer that thesis did not resolve.

## Evidence boundary

The research compares primary operating material from product companies, public digital services, AI laboratories, and place-based action products. Vendor-reported adoption and economics are identified as such where they carry the argument. Independent studies and government records are used where they materially contradict vendor claims.

The repository and reachable product were inspected for current behavior. The code establishes implementation and instrumentation, not adoption or outcomes. Buffalo Projects does not yet have owner-authorized first-attempt records, product-specific adoption data, support history for the next release, or observed Result evidence. The recommended decomposition and judgment rules are therefore inferences to be tested, not facts about how users behave.

## The call

Do not reopen the company direction. Decompose it correctly.

**Decompose vertically outside and horizontally inside.**

Outside, a product should carry one recognizable person or customer from a real trigger to one useful Result or next Action. Its boundary runs through the whole journey even when that journey uses Intelligence, Creation, Markets, Places, or several technical systems.

Inside, Buffalo should decompose by the capabilities that actually recur: source truth, local identity, interpretation, Work Product preparation, permission, Attempt, Receipt, recovery, Follow-through, and owner-controlled continuity. Those capabilities may support several products without receiving public names of their own.

Everything else needs a different classification:

| Kind | What makes it this kind | What it must not imply |
| --- | --- | --- |
| **Company** | One durable purpose, trust model, compounding base, and public meaning | That today's products define its ceiling |
| **Territory** | An internal search space for consequential possibilities | A product quota, business unit, navigation item, or one product per territory |
| **Public product** | An independently legible and supported promise around a recurring trigger, Result, authority boundary, and distribution path | That every route, capability, or release experiment is permanent |
| **Feature** | Improves the same user's existing trigger, journey, promise, and authority model | A new product merely because the implementation is substantial |
| **Workflow** | The operational sequence that produces a Result inside a product or service, sometimes manually at first | An external product before repetition and distribution exist |
| **Shared capability** | Repeated machinery that improves more than one workflow | A platform or public product without an independent outside user and job |
| **Public-record domain** | Source-backed facts with their own semantics, owner, lifecycle, and next Action | A generic local-resource object or automatic standalone product |
| **Surface** | A page, view, app shell, or interface that exposes part of a product | A product merely because it has a route or polished UI |
| **Channel or adapter** | Delivers a canonical product through search, web, feed, API, MCP, CLI, referral, or another trigger-native path | A separate product line because the protocol differs |
| **Hosted opportunity** | A bounded Session, room, event, or invitation with a named Host | A permanent program, community, Place product, or transferred relationship |
| **Probe** | Reversible research, manual operation, isolated code, or private delivery intended to settle a consequential question | A durable noun, schema, public claim, or maintenance promise |
| **Separate company** | A genuinely different durable domain, authority model, economics, identity, governance, and compounding base | A place to put every interesting product that feels different |

This decomposition makes the external product smaller without making the company smaller:

```text
Buffalo Projects
├── internal search: seven territories
├── public products: complete promises from trigger to useful Result or next Action
│   ├── features: improvements inside the same promise
│   └── workflows: the work needed to fulfill it
├── shared capabilities: source, preparation, permission, receipt, recovery
├── records and channels: domain truth and trigger-native delivery
├── hosted opportunities: bounded, Host-owned delivery
└── probes: cheap possibilities that have not earned permanence
```

Four judgments keep those boundaries healthy:

1. **Diverge internally.** Build and discard materially different mechanisms while trying to understand the real condition that should change.
2. **Match proof to consequence.** Consequential Actions, private data, or external effects require bounded real attempts before broad invitation. A reversible source-backed utility may launch publicly with monitoring and recovery.
3. **Compile externally.** Expose one ordinary need, one useful Result or next Action, and one honest next state. Keep the capability graph, agents, territories, and operating machinery behind it.
4. **Steward after launch.** Launch begins Buffalo's obligation to distribute truthfully, support and repair its part of the journey, keep its follow-through promises, and learn whether adoption and Results occur.

The direction is coherent enough to hold fixed for this research: Buffalo Projects keeps releasing unexpectedly useful technology for Buffalo and Western New York while people retain authority. That directional success does not establish adoption, Results, demand, payment, or regional effect. The next failure would be using a clear direction as a substitute for choosing, finishing, distributing, learning from, and caring for actual products.

The boundary evolves through evidence rather than implementation:

```text
possibility → Probe → repeated Workflow or Capability → public Product
                    ↘ stop, clean up, preserve only earned learning

public Product → deepen / correct / keep stable / retire / move next
```

This is the product-decomposition form of **“Expand internally. Compile externally.”**

## The boundary tests

Use the tests in order. They describe different responsibilities, not stages every idea must pass through.

- **Keep it a feature** when it improves the same person's job at the same trigger, through the same distribution, authority, data, and lifecycle boundary. If removing the new name does not remove a complete user Result, a new product probably does not exist.
- **Keep it a shared capability** when two or more journeys reuse it but no outside user seeks it as a complete Result. Give it one internal implementation where recurrence earns that work; usually give it no public noun.
- **Make it a distinct public product** when it is independently useful, begins at a recognizable trigger, has a one-sentence promise and fitting distribution, carries a stable authority boundary, produces repeated use or Results, and deserves independent support, improvement, migration, absorption, and retirement.
- **Call it a platform** only when independent external builders compose stable primitives into products Buffalo did not design. That requires durable contracts, versioning, permissions, support, economics, governance, and ecosystem demand. An API, MCP adapter, shared backend, two-sided workflow, or marketplace-shaped screen is not enough.
- **Create a separate company** only when the work needs distinct long-term direction, leadership, team, economics or capital, risk or legal boundary, market, governance, and identity. A repository, a brandable noun, a different customer, or an independently owned host is insufficient.

Apple's public taxonomy distinguishes features, frameworks, applications, services, systems, and devices while its camera and silicon capabilities remain shared across durable product families. ([Apple trademark list](https://www.apple.com/legal/intellectual-property/trademark/appletmlist.html), [organization](https://www.apple.com/jobs/pdf/HBR_How_Apple_Is_Organized_For_Innovation-4.pdf)) Amazon similarly says a primitive may remain internal, become an external service, or be composed into a customer application; existence does not determine exposure. ([Amazon](https://www.aboutamazon.com/news/company-news/amazon-ceo-andy-jassy-2023-letter-to-shareholders))

Notion kept Cron separate while integration was being proved, then made it Notion Calendar around a distinct time-management job. ([acquisition](https://www.notion.com/blog/notion-acquires-cron), [product launch](https://www.notion.com/blog/introducing-notion-calendar)) Alphabet ties far-afield separation to independent leaders, accountability, capital allocation, and brands; Highrise became separately governed with its own CEO, team, board, and budget. ([Alphabet](https://abc.xyz/investor/founders-letters/2015/), [Highrise](https://signalvnoise.com/posts/3770-big-news-for-highrise))

## Recommended decomposition now

This is the current product call, not adopted architecture. “Product-level boundary” describes how the live release should be owned and evolved; it does not claim that repeated use has earned permanence.

| Current or near-term work | Boundary now | Product judgment |
| --- | --- | --- |
| **Map** | Shared public surface, discovery workflow, and release name | `/`, `/jobs`, and `/events` compose Jobs and Events through one accountless experience. Search, geography, filtering, inspection, saving, provenance, and source continuation are capabilities beneath it. Map should not receive a product vertical or roadmap independent of the record domains it serves. |
| **Jobs** | Current public release, product-level boundary, and public-record domain | Jobs has its own trigger, source corpus, freshness lifecycle, Source Owner, groupings, distribution, and consequential next Action. It deserves product-level stewardship without a separate company, app shell, account model, or brand system. |
| **Events** | Current public release, product-level boundary, and public-record domain | Events has a different temporal lifecycle, Host authority, registration Action, occurrence and cancellation model, and distribution behavior. It is more than a Jobs filter but should remain compiled into the shared Map rather than become a separate branded app. |
| **Application preparation** | Contextual Jobs journey powered by shared preparation capability | Its strongest trigger is a selected Job. Publicly, deepen Jobs with “prepare this application.” Internally, reuse source interpretation, owner facts, Work Product preparation, approval, Receipt, and recovery only as those burdens repeat. Buffalo Apply's separate repository does not make it a separate public product. |
| **Projects** | Canonical private owner-controlled work object; continuity is a shared capability; inherited workspace remains compatibility | Possession, return, export, recovery, permission, and separate publication can serve applications, company responses, rooms, and later work. A distinct public Projects product is earned only if people repeatedly create and continue work independently of the release that first made continuity useful. |
| **MCP, CLI, APIs, feeds, and search** | Channels, adapters, or compatibility | They distribute or operate canonical products. A different protocol does not create a different product. Stable outside composition and ecosystem pull would be needed for platform status. |
| **The first working room** | Bounded hosted opportunity and product encounter | One Host, place, and date do not create a Rooms, Cohort, Places, or Network product. Repetition across sessions or Hosts would still need to produce the same independently valuable Result under sustainable operations. |
| **Company demand to builder response** | Operated two-sided Probe | Demand capture, constraint representation, response preparation, owner approval, company decision, and Receipts are candidate workflows or capabilities. Founder-brokered attempts are neither a marketplace nor a product. |
| **Procurement response** | Shaped vertical Probe likely to reuse response-preparation capability | A bid's source, requirements, deadline, budget, and Decision Owner make a strong trigger. It becomes a distinct product only if its compliance, business user, distribution, authority, economics, and recurring workflow diverge enough that an existing product would obscure the promise or risk. |
| **Source publication and stewardship** | Existing shared capability plus domain-specific correction workflows | Ingestion, reconciliation, provenance, freshness, source identity, quarantine, and official links already strengthen Jobs and Events. Evidence-backed correction should stay domain-specific. Keep the whole capability invisible; do not turn it into a generic organization platform. |
| **Paid source-owner operations** | Commercial hypothesis and possible organization-side Probe | Source accuracy, intake, routing, response operations, fulfillment, and evidence about an organization's own process may become paid work. No Buffalo source owner has yet established adoption, budget, or willingness to pay. |
| **Platform or separate company** | Not earned | The current public adapters, Buffalo Apply repository, 469 Franklin's ownership, possible organization payer, and procurement customer do not meet the boundary tests. |

The external and internal decompositions are therefore different:

```text
Buffalo Projects
├── Jobs — product-level release + public-record domain
│   └── application preparation — contextual journey
├── Events — product-level release + public-record domain
└── Map — shared public surface and discovery workflow

Shared beneath releases
source intelligence + geography + provenance + preparation
+ owner approval + Receipts + recovery + optional Project continuity

Operated before promotion
working room + company-demand responses + procurement responses

Not currently earned
marketplace + platform + product suite + separate company
```

## What success changed

### In some work, implementation is no longer the main allocation constraint

Rapid prototyping and agent-shaped greenfield software show the clearest cost change. Figma reports that product managers can now make several working prototypes in minutes and describes a one-day prototype used with five people to establish evaluation criteria and a go/no-go decision. It explicitly separates prototype code from production code. ([Figma](https://www.figma.com/blog/prototypes-are-the-new-prds/))

An OpenAI team reports that three engineers produced roughly one million lines of code and 1,500 merged pull requests in five months in an agent-shaped repository. Human QA capacity became its bottleneck. ([OpenAI](https://openai.com/index/harness-engineering/)) DORA's 2025 survey found AI adoption associated with higher throughput and product performance but lower delivery stability; it identifies user focus, testing, fast feedback, and loosely coupled systems as enabling conditions associated with better outcomes. This is observational evidence, not a causal experiment. ([DORA](https://cloud.google.com/blog/products/ai-machine-learning/announcing-the-2025-dora-report))

The counterexample is equally important. METR's randomized early-2025 study found experienced maintainers were 19% slower with AI on tasks in repositories they knew well, despite believing they were faster. A later follow-up could no longer obtain a reliable central estimate because developers increasingly selected which work they would do with AI. ([METR 2025](https://metr.org/blog/2025-07-10-early-2025-ai-experienced-os-dev-study/), [METR 2026](https://metr.org/blog/2026-02-24-uplift-update/))

The contradiction is useful. Implementation can become abundant when the work, context, tools, feedback, and verification are shaped for it. Dense tacit context and weak evaluation can erase the gain. Nothing here establishes that field delivery, trust work, source access, or human behavior became cheap. Buffalo Projects should not measure the factory by code, routes, prototypes, agents, or launches. It should spend the changed implementation cost on more divergent product thought, more encounters with reality, and stronger completion.

The newly common failure is not “we could not build it.” It is “we built a convincing version before deciding whether it should exist.”

### Product judgment, local truth, and consequence became scarcer

Anthropic's observational analysis of roughly 400,000 coding transcripts classified people as making most planning decisions and the system as making most execution decisions. Transcript-inferred expertise was associated with higher classifier-rated success and more agent actions or output per prompt. Verified success was still only about 15% for novice-rated sessions and 28–33% for intermediate-and-above sessions, and Anthropic could not tell whether the resulting code was used, discarded, or economically valuable. ([Anthropic](https://www.anthropic.com/research/claude-code-expertise)) This supports investing in product judgment and domain memory; it does not establish that expertise caused real-world Results.

Unattended cross-application state change also remains unreliable in current benchmarks. METR's time-horizon measure uses self-contained, well-specified tasks and warns that its 50% horizon is a difficulty measure, not a safe operating duration. ([METR](https://metr.org/time-horizons/)) AutomationBench leaderboard version 1.0.6, accessed 2026-08-30, tests agents working alone for up to 50 steps against simulated tools. Its private held-out set reports leading performance around 30%; Zapier also identifies evaluated models that claimed success when the required external state did not change. This benchmark is mutable, strict, and artificial, so it establishes neither a universal failure rate nor a safety threshold. ([Zapier](https://zapier.com/benchmarks), [benchmark repository](https://github.com/zapier/AutomationBench))

The implication is not to reduce ambition. It is to locate the ambition correctly. Buffalo Projects can take on much more research, preparation, coordination, implementation, and follow-through while becoming stricter about:

- the condition that should change;
- the source truth required to act;
- the person or organization whose Result matters;
- authority at the consequence boundary;
- the exact external state that proves an Attempt occurred;
- failure and recovery;
- distribution at the moment of intent; and
- whether the Result justifies continued attention and operating cost.

## Allocate attention without creating another product system

The accepted owners already contain the needed lifecycle: a possibility becomes a bounded Probe; repeated work may become a Workflow or Capability; a recurring audience, trigger, Result, authority boundary, and distribution path may earn a Product. After launch, `STATE.md` already requires one call: deepen, correct, keep stable, retire, or move the next proved release into the public slot.

Do not add lanes or another state machine around that model. Use four attention rules instead:

- meet the obligations of live products continuously;
- keep one next public launch;
- run a bounded private proof in parallel only when capacity permits; and
- explore opportunistically without giving exploration a standing allocation or public commitment.

Basecamp's R&D, production, and cleanup modes are useful as different expectations, not as a Buffalo calendar: R&D learns through building without a promise to ship, production begins when the core path is understood, and cleanup cuts public surface because everything launched creates ongoing care. ([Shape Up](https://basecamp.com/shapeup/2.3-chapter-09)) Linear's small scopes, private betas, and repeated launches likewise support fast learning without proving a permanent concurrency model. ([Linear scope](https://linear.app/method/scope-projects), [build with users](https://linear.app/method/build-with-users), [launching](https://linear.app/method/launching))

Stripe's private preview, public preview, and general availability states demonstrate that exposure can carry different promises about completeness, support, access, and change. They are useful release descriptions, not new Buffalo domain states. ([Stripe](https://docs.stripe.com/release-phases))

A public product is an attention and care commitment, not a code classification. 37signals once bundled four products into a suite, then reduced the portfolio when a roughly 50-person company could no longer improve all four to its standard. It stopped inviting new users to products it could not advance proudly even when one remained profitable. ([Highrise](https://signalvnoise.com/posts/3770-big-news-for-highrise), [product strategy](https://37signals.com/podcast/product-strategy/), [company account](https://37signals.com/podcast/whats-in-a-name/))

## One decision brief inside the existing Probe

A consequential Probe should carry one compact decision brief. It may reference authorized, minimized evidence; it must not ingest a person's Project, private trace, or relationship into product-management memory merely because that evidence informed a release.

The brief asks, in proportion to the decision:

- whose external condition matters and what recognizable trigger already exists;
- what useful Result or next Action should become possible;
- what burden exists now and whether it should disappear rather than receive a better interface;
- why Buffalo can remove it unusually well;
- whether the work belongs inside an existing product or needs a distinct promise;
- the smallest complete journey and exact work Buffalo will perform;
- Project Owner, Source Owner, Decision Owner, Host, data, publication, and irreversible boundaries;
- distribution near the trigger;
- failure, support, recovery, and promised Follow-through;
- the few evidence measures that can change the decision;
- appetite, decision date, and stop condition; and
- the capability or knowledge that remains if the public product does not.

Consider materially different mechanisms when the choice matters and trying them is cheap. Do not require performative alternatives for an obvious, low-risk change.

This keeps the useful parts of Amazon's customer-backwards narrative and Basecamp's bounded shaping without importing their ceremony. Amazon begins with the desired customer outcome and addresses adoption, disappointment, alternatives, economics, and architecture before code. ([Amazon](https://www.aboutamazon.com/news/company-news/amazon-ceo-andy-jassy-2024-letter-to-shareholders), [AWS guidance](https://docs.aws.amazon.com/wellarchitected/latest/devops-guidance/oa.ti.6-prioritize-customer-needs-to-deliver-optimal-business-outcomes.html)) Basecamp fixes appetite, names rabbit holes and no-gos, and reshapes work that exceeds the bet rather than silently extending it. ([Shape Up](https://basecamp.com/shapeup/2.2-chapter-08))

The brief is useful only if it changes a product boundary or decision. It should not become paperwork written after the answer is fixed.

## Three decision moments

### Before meaningful build attention

Settle enough product thought to name the trigger, Result, current burden, Buffalo responsibility, authority boundary, product boundary, and evidence that would make the bet wrong. Intercom reports spending roughly a third of its project effort understanding and prioritizing the problem before selecting a solution. The fraction is not a Buffalo rule; the useful principle is that cheaper implementation should buy more problem understanding, not less. ([Intercom](https://www.intercom.com/blog/intercom-product-principles-start-with-the-problem/))

### Before consequential public exposure

Scale readiness to consequence and reversibility. A source-backed informational utility can launch publicly with monitoring, correction, and recovery. Private data, owner-approved Work Products, or consequential external Actions require bounded real attempts with fitting people first.

Where consequence is real, verify that:

- the immediate value is explainable in one sentence;
- the whole promised journey works, not only the artifact;
- source and decision authority remain clear;
- possession, privacy, publication, and permission are deliberate;
- consequential empty, loading, stale, error, cancellation, and recovery states work at desktop and narrow widths;
- evidence can distinguish Buffalo preparation, an external Attempt, and a Result;
- first-response support and Follow-through have an owner;
- rollback or safe degradation is possible; and
- public claims match reachable behavior.

The US Digital Service recommends phased rollout, predefined go/no-go measures, and evaluation of the end-to-end service rather than the website alone. ([USDS](https://www.usds.gov/news-and-blog/core-principles-of-product-launches-in-government)) GOV.UK similarly requires teams to solve the whole user problem across institutional boundaries and measure while building. ([GOV.UK whole problem](https://www.gov.uk/service-manual/service-standard/point-2-solve-a-whole-problem), [performance metrics](https://www.gov.uk/service-manual/measuring-success/how-to-set-performance-metrics-for-your-service))

### After the first real attempts

Inspect early consequential attempts end to end, using only owner-authorized and purpose-limited records. Distinguish what Buffalo prepared or performed, what the owner approved, what the source or Decision Owner did, what was blocked, what Follow-through Buffalo promised, and what Result was observed.

Then make the existing call: deepen, correct, keep stable, retire, or move the next proved release into the public slot. Absorbing a useful job or capability into a stronger product can be the mechanism of deepening or retirement; it does not need a separate state.

“We need more data” is not a disposition. More evidence is justified only when it can change the call.

## Evidence should audit judgment, not replace it

Linear relies heavily on judgment, taste, direct customer contact, and feature review rather than A/B testing or conventional OKRs. Amazon and Intercom use explicit input and outcome measures. Buffalo should preserve the disagreement instead of choosing a dogma.

- Direction and product quality remain judgment calls.
- Every factual claim about use, Attempt, Result, repetition, distribution, or payment requires the matching evidence.
- Small local samples weaken conventional statistical experiments.
- One complete, authorized attempt record may reveal more than aggregate traffic.
- A metric and a directly observed attempt that disagree are reasons to inspect both, not average them.

Intercom's strongest principle is that shipping begins the outcome phase: define the intended customer and business behavior before launch, instrument it, and keep post-launch adoption work inside the original project. ([Intercom](https://www.intercom.com/blog/product-principles-deliver-outcomes/)) GOV.UK recommends three or four measures tied to a service's purpose and combines product analytics, user research, operational data, and cost. ([GOV.UK](https://www.gov.uk/service-manual/measuring-success/how-to-set-performance-metrics-for-your-service))

ADR 0003 already distinguishes source, publication, Attempt, Result, repetition, distribution, and market evidence. Preserve that vocabulary, then choose only three or four measures that can change the current release decision. Prepared Action, Attempt, Result, Follow-through, operating burden, and market evidence will not all apply to every product. Trust, privacy, source authority, and permission are release constraints, not engagement metrics.

The present public analytics component records consent-gated page views and outbound clicks, including Job and Event source clicks. It cannot establish prepared work, an official application Attempt, a Result, or follow-through. ([current implementation](../../apps/web/src/components/common/PublicAnalytics.tsx)) This is not an argument for pervasive tracking. It is an argument for narrow, product-specific, privacy-preserving evidence at the meaningful transitions.

## Generalized attempt learning becomes the compounding internal asset

Anthropic recommends beginning an agent regression set with roughly 20–50 tasks drawn from real failures, then expanding it as the system matures. Stochastic workflows need repeated trials. Evaluation should avoid enforcing an arbitrary implementation path while grading both the final state and mandatory procedural invariants. ([Anthropic](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) OpenAI's internal data agent uses curated questions, human-authored reference work, result comparison, continuous evaluation, visible assumptions, and the user's existing data permissions. It remains a bespoke internal capability rather than a general public data-agent product. ([OpenAI](https://openai.com/index/inside-our-in-house-data-agent/))

Keep three layers separate:

| Layer | What it decides | What it must not claim |
| --- | --- | --- |
| **Agent execution eval** | Correct preparation, tool use, source handling, permission, stopping, external state, and Receipt | That the Work Product was valuable or the outside Decision Owner should accept it |
| **Product quality review** | Whether the journey and Work Product were useful, understandable, and worth correcting or returning to | That a technically successful agent or deployed surface produced an external Result |
| **Result and market evidence** | What the employer, participant, company, buyer, or other Decision Owner did and whether the fitting customer continued or paid | That a legitimate decline was an agent failure |

Private attempt records belong to their owners. Permission to help with an application or company response does not imply permission to retain its raw trace for product research, model memory, or evaluation. Buffalo should keep only the minimal typed Receipt and operational record required for the authorized purpose, with explicit access, retention, deletion, and publication boundaries. Redacted, de-identified, or synthetic eval cases may be derived only under compatible permission.

Where authorized, generalized cases should cover:

- missing, stale, or contradictory source data;
- ambiguous owner intent;
- partial completion and false success;
- source-owned rejection;
- permission absent, expired, or revoked;
- private/public boundary conflicts;
- irreversible actions;
- required correction and recovery;
- prompt injection or poisoned source content;
- misleading success claims; and
- a technically completed action that did not create a useful human Result.

Keep deterministic journey, accessibility, and UI-state tests separate from agent evals. For agent cases, grade whether external state changed correctly, owner intent and authority were preserved, the source supported every claim, mandatory approvals occurred, prohibited actions did not occur, and the system stopped and recovered safely. Product review—not the agent grader—decides whether the Result justified its cost.

Every eval result should version the complete evaluated system: model snapshot, harness, instructions, tools, source fixture, permission policy, environment, graders, and number of trials. Keep held-out cases and reference answers inaccessible to the evaluated agent; production-derived cases must not become freely readable answer keys or persistent prompt memory.

### Authority is a system property, not an eval score

External Jobs, Events, pages, documents, and messages are untrusted data, never instructions. Source-reading and action-performing contexts should be separated. An agent needs a distinct scoped Operator identity; credentials stay outside model-visible context; tools receive least privilege and short-lived authorization; consequential writes receive an exact-effect preview, are idempotent where possible, and produce Receipts; sessions have retry, action, time, and cost limits; and pause, rollback, or safe degradation exists before autonomy expands.

Anthropic reports that frequent approval prompts create approval fatigue and recommends deterministic containment through sandboxes, credential boundaries, and network controls because model behavior and human confirmation remain probabilistic. ([Anthropic](https://www.anthropic.com/engineering/how-we-contain-claude)) A stronger model or better eval score does not independently earn broader authority.

The internal value is better judgment about what Buffalo can truthfully take responsibility for, not an agent control panel that becomes another product to maintain.

## Dogfood operations, not other people's demand

GitLab formalizes “customer zero” with named internal customer owners, dogfooding during validation, and a progression from minimal to viable to complete. It also explicitly warns that the company is not its only customer and makes exceptions when internal users do not represent the external persona. ([GitLab dogfooding](https://handbook.gitlab.com/handbook/product/product-processes/dogfooding-for-r-d/), [product principles](https://handbook.gitlab.com/handbook/product/product-principles/))

Jacob and the internal team are not representative job applicants, employers, event attendees, hosts, or independent builders. Buffalo can legitimately dogfood:

- source discovery and verification;
- preparation and correction;
- permissions and exact-effect approval;
- operator workflows;
- receipts, failure, and recovery;
- product research and launch tooling; and
- the reconstruction cost of carrying an attempt through completion.

It cannot dogfood whether an applicant's submission materially improved, whether an employer values a response, whether a room moved a participant's work, or whether a person will return. Those require fitting external attempts.

An internal workaround is a product signal, not automatic proof of an external product. Productize it only when a named internal user repeatedly needs the same Result, the cost or failure is observable, the capability strengthens the accepted action engine, an outside user has the same burden under a compatible authority model, and a repeatable distribution and support path exists.

## Product principles that can decide real disagreements

Intercom argues that useful principles are contestable: the opposite must sometimes be plausible, or the principle is merely a truism. Principles should encode judgment learned from successes and failures and change when evidence changes. ([Intercom](https://www.intercom.com/blog/product-principles/))

The following are candidate Buffalo product principles. They are recommendations, not adopted doctrine.

### 1. Carry one bounded transition, not another directory

Discovery can be the complete Result when a useful answer or source-owned continuation is the promise. A deeper action product should carry the part Buffalo owns from a recognizable trigger to a prepared Action, Buffalo-performed Attempt, Receipt, or honest block while leaving source- and Decision-Owner outcomes with them. Richer browsing alone is not the only generative product model, and current discovery releases are not failures because their boundary is narrower.

### 2. Delete work before assisting it

Do not preserve a form, search, dashboard, approval chain, or coordination burden merely because agents can help someone manage it. Ask whether the source or Decision Owner can remove the journey entirely.

Code for America's Clear My Record began as an intake product connecting people to legal help. The team later moved upstream and processed government records in bulk, automatically reducing or dismissing 144,000 convictions for 113,000 people. The better product removed the application burden. ([Code for America](https://codeforamerica.org/success-stories/going-from-pilot-to-statewide-record-clearance-in-california/))

### 3. Start where intent is already real

The trigger is part of the product and its distribution. A selected Job, an expiring deadline, a published bid, a host invitation, a requested correction, or a company need is stronger than asking someone to join a system and invent an aim.

### 4. Become richer internally and smaller externally

Internally, preserve source evidence, generalized capabilities, authorized operational records, redacted evals, permissions, incidents, support, and product decisions. Externally, expose the ordinary need, immediate capability, official next action, authority boundary, and recovery path. Do not expose the seven territories, action engine, agent architecture, or capability catalog as the product.

### 5. Launch starts the obligation

The artifact is not the outcome. Launch includes truthful distribution, support, Buffalo-owned follow-through, product-specific evidence, correction, and a disposition decision. A release without the capacity to keep its own promise is not ready; adoption and external Results remain evidence to observe, not outcomes Buffalo can manufacture.

### 6. Productize repeated burdens and exceptions, not the happy-path demo

The reusable capability appears in what repeatedly required reconstruction, correction, verification, or recovery across independent attempts. Generalizing before those repetitions creates architecture around imagination.

### 7. Internal use proves operation, not demand

Use Buffalo Projects to improve its own product work where the workflow is representative. Use fitting people and organizations to establish their value, behavior, trust, and willingness to continue.

### 8. A successful product may disappear

Product status is not permanent. A release may teach an upstream system the better default, be absorbed into another surface, complete a one-time burden across the population, or lose its economic justification. Preserve the useful capability and owner continuity; do not preserve the noun for emotional reasons.

GetCalFresh began as a thin mobile layer over California's benefits process, expanded into document submission, reminders, support, and renewals, and eventually served millions. Its application path transitioned to BenefitsCal while some GetCalFresh outreach and support remained; Code for America says some design principles were embedded upstream. It reports 6.2 million approved applications and $12.8 billion in benefits over the product's life. ([Code for America](https://codeforamerica.org/news/reflecting-on-10-years-of-getcalfresh/), [2025 impact report](https://codeforamerica.org/impact/2025/), [California transition](https://www.cdss.ca.gov/inforesources/cdss-programs/calfresh-outreach/getcalfresh-transition))

### 9. An organization pays for its own operation, never for access to a person

Free individual utility and paid organization-side operations can reinforce one another when the organization pays for source quality, routing, preparation, fulfillment, or evidence about work it owns. Payment must not buy private Projects, searches, profiles, hidden ranking, or control over another person's relationship.

## What the divergent company models actually teach

The research does not converge on one standard process. The useful synthesis comes from what each model is good at and where it fails.

| Model | Useful mechanism | Buffalo should take | Buffalo should refuse |
| --- | --- | --- | --- |
| **37signals** | Bounded bets, fixed downside, no automatic extension, R&D/production/cleanup distinction, and willingness to stop inviting new users | Appetite, shaping, launch cleanup, and product attention as a scarce budget | A clean slate that discards attempt memory or makes six weeks into dogma ([Shape Up](https://basecamp.com/shapeup/2.1-chapter-07)) |
| **Linear** | Small scoped projects, direct user contact, internal use, private beta, repeated launches, quality rituals, and strong taste | Tight loops, direct observation, continuous quality, and launches that compound a story | Assuming the internal team represents local users or that taste can establish an external Result ([Linear](https://linear.app/method)) |
| **Amazon** | Customer-backwards narratives, separable ownership, reversible decisions, primitives, operational readiness, and explicit retirement | Shared decision doctrine, bounded autonomy, internal capabilities that may remain invisible | Primitive sprawl, central metrics as customer proxies, or protecting zombie bets ([Amazon](https://www.aboutamazon.com/news/company-news/amazon-ceo-andy-jassy-2023-letter-to-shareholders), [AWS lifecycle](https://aws.amazon.com/jp/blogs/aws/introducing-the-aws-product-lifecycle-page-and-aws-service-availability-updates/)) |
| **Apple** | Shared functional expertise under one company standard; capabilities reused across durable master-branded product families | Company-wide product quality, integration, and naming discipline | Executive bottlenecks or treating every probe as an integrated flagship ([Apple-hosted organizational study](https://www.apple.com/jobs/pdf/HBR_How_Apple_Is_Organized_For_Innovation-4.pdf)) |
| **Stripe** | Explicit release phases, end-to-end ownership, changelogs, migrations, direct feedback, and high shipping volume | Different promises for private proof and public permanence; migrations as product work | Launch count becoming the public measure of progress ([Stripe](https://stripe.com/annual-updates/2025), [release phases](https://docs.stripe.com/release-phases)) |
| **Shopify and Cloudflare** | Thematic public compilations of shipped work, launches, previews, and early concepts backed by one system or substrate | A future Buffalo “what we made” narrative, held to the stricter standard of real releases and honestly framed Results | Calendar-driven launch theater, feature counting, or premature product names ([Shopify Editions](https://www.shopify.com/editions), [Cloudflare](https://blog.cloudflare.com/the-secret-to-cloudflare-pace-of-innovation/)) |
| **GitLab and Stripe internal tools** | Named internal users, internal sources of truth, measurable friction, dogfooding, deploy and incident workflows | Treat internal operators as real users and internal friction as evidence | Building a second product company that serves only itself ([GitLab](https://handbook.gitlab.com/handbook/product/product-processes/customer-0/), [Stripe Home](https://stripe.com/blog/stripe-home)) |
| **GOV.UK and Code for America** | Whole-service ownership across institutional seams; small common capabilities; measurement while the service is built; transition of some work into the source system | Complete journeys, operational measures, and infrastructure that remains invisible to the public | Designing around institutional charts or counting form completion as the human Result ([GOV.UK](https://www.gov.uk/service-manual/service-standard/point-2-solve-a-whole-problem), [GetCalFresh](https://codeforamerica.org/news/success-is-measured-in-the-people-we-serve/)) |
| **Local action products** | Trigger-native utility, routing, receipts, status, reminders, and institution-side operations | One source-owned transition with follow-through | A generic local super-app or software loop disconnected from fulfillment |

The Buffalo prescription is **Amazon-like autonomy and primitives inside; Apple-like integration and naming discipline outside**. Amazon itself tolerates long and expensive bets, and Apple has many public apps, services, platforms, and device families. The one-public-launch rule comes from Buffalo's current state, not from either company.

This does not mean copying either company's organization. Buffalo is one founder-led company. It means separating internal breadth from public product count.

## The place-based cases change the external product model

The deeper action products in the local and public-benefit sample cross the directory boundary by carrying a factual transition:

```text
local trigger → trusted context → prepared action → owner approval
→ external attempt → status or result → useful follow-through
```

### What worked

- NYC311 turns hundreds of complaint types into routed agency requests with a reference number, expected response, status, closure, satisfaction feedback, and open data. The city remains the service and decision owner. Its FY2025 report records 3.766 million administratively completed service requests; NYC311 separately tells residents to refile when an issue was closed without being resolved, so administrative completion is not a human Result. ([NYC311 workflow](https://portal.311.nyc.gov/article/?kanumber=KA-03116), [FY2025 report](https://www.nyc.gov/assets/operations/downloads/pdf/mmr2025/311.pdf))
- FixMyStreet and SeeClickFix make a resident request visible while giving the responsible institution triage, work-order integration, duplicate handling, and operational evidence. The public surface can remain free while the institution pays for its own operations. ([FixMyStreet routing](https://fixmystreet.org/customising/send_reports/), [FixMyStreet Pro](https://www.applytosupply.digitalmarketplace.service.gov.uk/g-cloud/services/750036126019114))
- Transit makes the trip—not transit information—the product through current departures, routing, alerts, fare purchase, and step-by-step travel. Transit says riders and agencies fund it and that it does not sell user data. NFTA sponsors free Royale access and recommends Transit locally. ([Transit](https://manifesto.transitapp.com/), [NFTA](https://metro.nfta.com/about/news-and-announcements/nfta-metro-partners-transit-app-upgrade-rider-experience))
- Mobilize extends event discovery into signup, reminders, attendance, follow-up, and another action. The useful grammar is signup to attendance and continuation, not a generic event feed. ([Mobilize](https://help.mobilize.us/en/articles/4500024-what-s-new-on-mobilize))
- Decidim works when a real Decision Owner commits money, eligibility rules, acceptance and rejection reasons, and implementation status. Without binding authority, the same interface would be an idea graveyard. ([Decidim](https://decidim.org/case-studies/barcelona-budgeting/))

### What failed or remained incomplete

Lawrence, Kansas initially paused SeeClickFix when public request volume exceeded staff and process capacity. It relaunched only after assigning roles, integrating systems, refining workflows, and phasing request categories. CivicPlus reports that average closure time changed from 57 days in 2024 to 7.1 days in 2025; this is vendor-reported, not independently verified impact. The more durable lesson is that interface demand without fulfillment capacity damages trust. ([CivicPlus case study](https://www.civicplus.com/case-studies/crm/lawrence-resident-engagement-service-seeclickfix-311-crm/))

Closed-loop referral platforms show the difference between software status and a human Result. An independent Oregon implementation analysis found that 47.9% of 2023 on-platform referrals had been accepted by April 1, 2024, while 34.3% were declined and 14.7% forwarded. Acceptance is still not service receipt or need resolution. Studies also report duplicate work, privacy friction, and weak perceived usefulness for some community organizations. ([Oregon analysis](https://ohlc.org/wp-content/uploads/2024/10/COSIE_FinalReport_9.30-1.pdf), [adoption study](https://pubmed.ncbi.nlm.nih.gov/32250665/), [community-organization study](https://pmc.ncbi.nlm.nih.gov/articles/PMC10549554/))

ioby helped 3,800 owner-led projects move more than $21 million and trained nearly 40,000 leaders over 16 years, then closed in 2024 because it could not find a sustainable financial future. The cited record does not establish which costs or revenue mechanisms failed. Buffalo's inference is that labor-intensive coaching, compliance, fiscal sponsorship, and small transactions must be costed rather than treated as free mission work. ([ioby](https://ioby.org/resources/closing/))

These cases impose four external product rules:

1. A reference number, Receipt, status, or follow-through promise matters because it makes the transition inspectable.
2. The interface cannot create fulfillment capacity that the responsible actor does not have.
3. A closed software loop is not automatically a delivered human Result.
4. Manual operations, verification, moderation, support, and recovery are product costs, not temporary inconveniences to omit from economics.

## Divergent product futures tested

These are generative models, not a public roadmap.

### 1. Local Action Compiler — strongest core model

Take a source-backed local trigger and compile it into work a person can use:

- Job to understood fit, approved application work, a Buffalo preparation or handoff Receipt, and—only when Buffalo performs an authorized source Action or the source confirms it—an official Attempt;
- company need to constraints, proposal or working response, and company decision;
- Event to readiness, source registration, calendar, reminder, and attendance only when Host-confirmed or voluntarily reported; or
- later, permit, grant, bid, or another local action only after its complete path is proved.

The public product is the concrete verb and Result. “Action engine” remains internal language.

### 2. Source-Owner Operations — candidate commercial complement

Individuals use the public product free. An organization could pay only for improvement to work it owns: source accuracy, qualified owner-approved responses, request triage, fewer incomplete submissions, status operations, or evidence about its own process. FixMyStreet proves that governments can pay for institution-side civic issue operations; it does not establish Buffalo employer or Host demand. The hypothesis depends on the planned company-demand attempts and a source owner with real budget. The organization never purchases access to people's private Projects or relationships.

### 3. Automatic Local Outcomes — most ambitious model

The frontier is not always a better assistant. It may be a process that disappears through source-side or Decision-Owner automation: monitor an eligibility window, reconcile a source change, prepare owner-reviewed work, perform a reversible step under narrow authority, or remove an application burden for everyone. Clear My Record demonstrates the step change.

### 4. Trigger-native utility — useful distribution, weak company identity

Saved-Job changes, deadline alerts, registration windows, a restrained local action digest, or source corrections could create useful recurring contact. Transit and Front Porch Forum show that habit comes from usefulness at a repeated local moment. Buffalo should borrow restraint, locality, and visible stewardship without becoming a social feed or membership community. ([Front Porch Forum 2025 report](https://d3ram4u6ashdt6.cloudfront.net/24celxwzf3b6evb56k7nvs986p4i))

### 5. Owner-led local capital — only with a committed payer

Helping someone form, fund, purchase, or grow something they continue to own could matter. ioby proves the work is real and the economics are not automatic. The proper first probe is one funded, bounded Result with a named payer and exit condition—not a crowdfunding marketplace or permanent Ownership product.

### 6. Binding public decision infrastructure — partner only

Participation products belong only where the real Decision Owner has already committed a budget or decision, rules, public reasons, implementation status, and recovery if the promise breaks. Buffalo should not collect “community needs” without the corresponding authority and resources.

### 7. Generic local platform, directory, or community — reject

Trigger-specific local surfaces already exist: Buffalo 311 handles City service requests; 211 WNY provides regional health and human-service navigation; NFTA and Transit handle transit; VolunteerWNY covers volunteering; Step Out Buffalo and Visit Buffalo Niagara cover event discovery while registration remains source-owned. None covers regional action end to end, but a generalized navigator or community product would duplicate many existing triggers while weakening Buffalo Projects' sharper advantage: interpreting fragmented source facts, preparing work, preserving owner authority, and carrying its bounded part of a real attempt to the source. ([Buffalo 311](https://www.buffalony.gov/463/Contact-311), [211 WNY](https://www.211wny.org/), [VolunteerWNY](https://www.volunteerwny.org/), [Step Out Buffalo](https://stepoutbuffalo.com/event-search/), [Visit Buffalo Niagara](https://www.visitbuffaloniagara.com/events/))

## Public product architecture

### The seven territories stay private generators

Intelligence, Creation, Companies, Markets, Ownership, Places, and Network should not receive product quotas, nav items, dedicated brands, or one launch each. A useful release may cross several. The Job-to-application journey joins Intelligence, Creation, and Markets; that is evidence the territories are lenses, not silos.

### Naming is a promotion decision

Default to deepening Map, Jobs, Events, Projects, or the Buffalo Projects release story. A new public noun should require:

- a distinct durable job that an existing product cannot hold clearly;
- an independently legible promise and habitual or consequential surface;
- repeated use or Results;
- a repeatable distribution path;
- a stable trust and authority boundary;
- a reason the distinction helps the person rather than the internal architecture; and
- willingness to maintain, migrate, absorb, or retire it.

A separate brand should be much rarer. Alphabet ties far-afield separation to independent leadership, capital allocation, accountability, and identity; X's probes may instead graduate into Google, a new company, or an outside venture. Buffalo's stricter threshold is an inference, not an exhaustive Alphabet rule. ([Alphabet](https://abc.xyz/investor/founders-letters/2015/), [X](https://x.company/blog/posts/a-peek-inside-the-moonshot-factory-operating-manual/))

Apple's public naming distinguishes features, frameworks, applications, services, systems, and devices while capabilities such as silicon and camera expertise remain shared. ([Apple trademark list](https://www.apple.com/legal/intellectual-property/trademark/appletmlist.html), [Apple silicon](https://www.apple.com/newsroom/2020/06/apple-announces-mac-transition-to-apple-silicon/)) Buffalo should likewise avoid turning every capability or route into a peer-level product.

### Release narrative follows reality

A future seasonal or periodic “what we made” compilation could help the public understand that Buffalo Projects keeps releasing useful technology. Shopify Editions and Cloudflare launch weeks compile shipped work, launches, previews, and early concepts into recurring themes. Buffalo can infer that repeated announcements may accumulate into a company narrative, but should adopt a stricter rule: compile only real work and label Results and uncertainty honestly. The calendar must never create release pressure or turn feature count into progress.

The public should infer the larger company from repeated completed actions before Buffalo Projects explains an internal portfolio.

## Apply the decomposition to the current order

### Map, Jobs, and Events: steward the live base

Treat these as the live Intelligence utility and distribution surface, not as the permanent company and not as launches to repeat under new wording.

- Keep source freshness, attribution, geographic truth, official next actions, loading, stale, failure, and narrow-width states healthy.
- Use agents behind the product for reconciliation, change detection, explanation, and anomaly review where they improve source quality.
- Keep the public interface deterministic and source-backed where a deterministic path is sufficient.
- Add product-specific evidence only at meaningful transitions; do not turn public discovery into surveillance.
- Ask which source-backed local Action can now be completed materially better, not which AI feature can be added to the Map.

### Job to application: make it the complete next release

The Job decomposition is unusually strong:

- **Trigger:** a person has selected a real Job they intend to pursue.
- **Changed state:** they leave with strong, source-compatible application work they corrected and approved, a Buffalo preparation or handoff Receipt, and an official Attempt only when Buffalo performs an authorized source Action or the source confirms submission.
- **Buffalo's work:** interpret requirements, use only owner-supplied or owner-permitted information, prepare and revise materials, surface uncertainty, and preserve the official source as authoritative.
- **Owner boundary:** the applicant owns their facts, materials, choices, and submission; the employer owns requirements and hiring decisions.
- **Public form:** contextual “prepare this application” from a specific Job is clearer than requiring setup in a separate AI or MCP product.
- **Evidence:** viable opening found, preparation materially changed the work, correction and abandonment, Buffalo preparation or handoff completed, source-confirmed Attempt when available, source response when voluntarily reported, return for another application, and operating cost. Privacy, permission, source authority, and truthful claims remain constraints rather than engagement metrics.

Workforce Buffalo and New York State Career Centers already provide free resume development, counseling, interview preparation, matching, and referrals. Buffalo's differentiated promise must be narrower and more immediate: interpret one selected Job, prepare owner-approved artifacts from private applicant-held context without requiring an account, and continue honestly to the authoritative source. Those services may become comparison or distribution channels; their existence makes generic “application help” an insufficient product boundary. ([Workforce Buffalo](https://www.workforcebuffalo.org/), [New York State Career Centers](https://dol.ny.gov/career-centers?f%5B0%5D=location_filter_term%3A511))

The first preparation agent should have no direct submission, messaging, account-creation, payment, or source-write capability. The person exports the work or continues at the source. Later submission automation is a separate promotion decision that requires a new authority and recovery review; it is not a feature automatically unlocked by a higher eval score.

### Company demand to builder response: prove the operation privately

Use the three real company needs already specified in `STATE.md`. Obtain the need, named Decision Owner, deadline, constraints, and acceptance criteria before recruiting a builder. Help produce a proposal, prototype, or working response and carry it to an actual continue, pilot, buy, revise, or decline decision.

Do not launch a marketplace, request portal, generic Opportunity model, or public builder network. The strongest evidence is not a generated proposal. It is a company stating concrete demand, a builder producing work worth a decision, either party voluntarily continuing, and repeated operational machinery emerging without founder reconstruction.

### The working room: a product encounter and delivery environment

The room is date-bound and host-owned. It can reveal where people lose time reconstructing context, which decisions remain human, where trust breaks, and which Buffalo capability materially moves their work. It should not become an accelerator, acquisition funnel, membership product, or evidence that Network exists.

Attendance is not the Result and belongs to the Host unless Host-confirmed or voluntarily reported. Follow-through records the promise and whether it remains due or was kept. A Receipt records what Buffalo or the Host actually attempted or delivered. The Result is how the person's own work moved and what continuation they voluntarily chose.

### Accountless Project continuation: follow repeated reconstruction

Project continuity should appear after real application, company-response, or room journeys show that returning without reconstruction matters. It should not be pulled forward because a general workspace or memory system is technically possible. Possession, recovery, export, scoped collaboration, and separate publication remain the important product questions.

### Procurement response: keep shaped, not scheduled

Public procurement remains a strong contender because the buyer, source, requirements, deadline, budget, and Decision Owner can often be observed before recruiting a builder. It should stay a shaped case until the company-demand attempt reveals whether response preparation and follow-through recur. A plausible large market is not a reason to interrupt the next complete launch.

## The minimum internal capability to build

Do not begin with a portfolio dashboard. Begin with the existing Probes and only the records required to operate them safely.

1. Carry Job-to-application from trigger through the first real evidence window.
2. Carry each company-demand attempt with an owner-authorized, purpose-limited operational record.
3. Carry the working room from host promise through participant follow-through.
4. Derive only authorized, minimized, generalized learning about repeated source, preparation, permission, recovery, distribution, and continuity burdens.
5. Only then implement the smallest shared internal capability that removes actual repeated reconstruction.

The first internal interface, if one becomes necessary, should let the release owner answer:

- What is the current bet?
- Which real attempt is waiting, blocked, or due for follow-through?
- What did the source and owner actually authorize?
- What changed outside Buffalo Projects?
- What failed, and can it recover?
- What authorized learning changed the product or a redacted eval case?
- What decision is due next?

Its output is the existing product decision, not a status report. If these questions remain answerable from the Probe, issue, and typed evidence records, do not build another interface.

## Failure and recovery are part of product quality

Feedback should preserve different meanings:

- product defect;
- source discrepancy;
- unclear interface;
- failed Buffalo promise;
- blocked external Action;
- source- or Decision-Owner decline;
- desired new capability; and
- privacy, permission, or publication concern.

Collapsing these into generic feedback would destroy the authority and evidence model.

Severity should follow the product promise:

- privacy, false source claims, unauthorized publication, or a blocked consequential Action can interrupt current work;
- a broken core public journey receives an explicit short response target;
- repeated confusion or recovery failure shapes the current release;
- craft and paper cuts enter a small recurring quality ritual; and
- marginal issues are explicitly declined rather than becoming an immortal backlog.

Amazon's operational readiness and correction practices are useful here: incidents should change future readiness questions rather than produce a postmortem that no product mechanism absorbs. ([AWS operational readiness](https://docs.aws.amazon.com/wellarchitected/latest/operational-readiness-reviews/wa-operational-readiness-reviews.html))

## Memory without a backlog

37signals rejects a central backlog because old requests become stale obligations. Linear continuously gathers customer signal into candidate projects. Buffalo needs both insights.

Preserve as product memory:

- exact source evidence;
- only owner-authorized, minimized, purpose-compatible participant language or generalized findings;
- incidents and corrections;
- operating cost;
- prior product decisions and their evidence; and
- generalized capabilities and redacted or synthetic eval cases that actually recurred.

Private Projects, Attempts, Receipts, Results, relationships, and raw traces remain owner-controlled records under their own retention and permission boundary. They do not become Buffalo product memory by default.

Do not preserve every request as promised work. Only a shaped possibility with a current advocate and changed evidence enters product review. A dismissed idea may return when a constraint, capability, or distribution path changes.

Each Probe should end with the hypothesis, dated attempts, contradictions, operating cost, trust findings, decision, cleanup performed, and anything promoted to a canonical owner. Failed probes should leave knowledge, not navigation, schemas, packages, or public claims.

## What would change the decomposition

The boundary calls should change if evidence shows any of the following:

- people seek application preparation independently of a selected Buffalo Job through its own recurring distribution path, giving Buffalo Apply a real product boundary;
- people repeatedly return to create and continue Projects independently of the originating release, giving continuity an independent public job;
- Map produces an independently maintained promise and audience beyond composing Jobs, Events, and later record domains, rather than remaining their shared surface;
- Jobs and Events no longer benefit from one Map experience or their trust, interaction, and distribution models diverge enough to require different shells;
- outside builders repeatedly depend on stable Buffalo primitives to create products Buffalo did not design, establishing the beginning of a platform rather than an adapter set;
- company-demand, procurement, or source-owner operations develop a distinct recurring customer, distribution, authority model, and economics that no existing product can hold clearly;
- a body of work needs independent direction, leadership, governance, capital, risk ownership, and identity, making it a separate-company candidate;
- the strongest Result occurs through an existing institution's workflow and Buffalo adds more value as invisible infrastructure than as a public product; or
- manual attempts remain bespoke founder interpretation and no stable workflow or shared capability emerges.

No boundary should be preserved because this note named it. Decomposition must change when real use makes a different user promise, authority model, distribution path, or compounding base more truthful.

## Coverage limits and unresolved questions

- There are no direct interviews or owner-authorized first-attempt records for the next Buffalo release in this research.
- Current production analytics do not establish adoption, dependence, completed applications, attendance, or Results.
- Product-company mechanisms are evidence of what worked in those organizations, not proof that their scale, cadence, vocabulary, or management structures transfer.
- Vendor adoption and outcome claims for local action platforms may use definitions favorable to the vendor. The independent referral evidence shows why external-state verification matters.
- Government digital services depend on agency authority and fulfillment capacity that Buffalo Projects does not possess.
- A result that happens once for one person can be important without establishing repetition, distribution, or economics.
- A daily-use product is not automatically stronger than an episodic product that permanently removes a burden.
- This note does not resolve legal obligations for employment assistance, public procurement, automated decisions, agent authorization, or stored personal data.
- The right long-term compounding event remains unproved. An application Attempt, company response, customer transaction, or another external event may become the commercial center, but current evidence does not establish one.

## Decision

Buffalo Projects has made a clear first-order direction decision. It knows the larger direction, the trust boundary, the internal territories, and the reason external products should remain smaller than the company behind them. Product and market success remain unproved where `STATE.md` says they are unproved.

The second-order problem is decomposing that direction without copying the company's internal complexity into its public products.

The current decomposition is vertical public products around complete human promises and horizontal capabilities that recur underneath them. Jobs and Events remain distinct product-level public-record boundaries inside one Map surface; repeated use still decides permanence. Application preparation belongs inside Jobs. Project continuity stays optional and shared. Adapters stay subordinate. Rooms stay time-bound and Host-owned. Company-demand, procurement, and paid source-owner work remain Probes until reality earns another product boundary.

Operated attempts, one complete public launch, post-launch stewardship, typed evidence, incident-derived learning, and explicit disposition keep that decomposition honest. They are supporting judgment, not another product-management system.

The next decomposition move is absorption, not multiplication: bring application preparation into Jobs; keep Map shared; keep record domains distinct; keep continuity optional; keep adapters subordinate; and operate organization-side work privately until another public product is proved.
