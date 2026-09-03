# Context map

Start here after reading the nearest `AGENTS.md`. This file routes agents to the smallest set of context that can change the work. It does not own company or product truth.

## Canonical owners

| File                                          | Owns                                                                                                | Does not own                                                                                  |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| [`COMPANY.md`](../COMPANY.md)                 | Durable company meaning, purpose, boundaries, and public interpretation                             | Current behavior, implementation, or proof of demand                                          |
| [`STATE.md`](../STATE.md)                     | Best current understanding, evidence gaps, active attention, and launch order                       | Permanent company meaning or accepted architecture                                            |
| [`CONTEXT.md`](../CONTEXT.md)                 | Native company language and canonical terms that protect authority, ownership, lifecycle, and trust | Company narrative, interface copy, or every implementation noun                               |
| [`CODING.md`](../CODING.md)                   | Shared engineering standard: contracts, typing, testing, compatibility, and verification discipline | Product direction, public claims, or repo-specific workflow routing                           |
| [`context/PRODUCT.md`](PRODUCT.md)            | Current product behavior and material boundaries                                                    | Intended future behavior or live production by implication                                    |
| [`context/HISTORY.md`](HISTORY.md)            | Causality that the present cannot explain                                                           | Current direction merely because it happened before                                           |
| [`context/TASTE.md`](TASTE.md)                | Durable voice, visual judgment, interaction principles, and refusals                                | Current product behavior or approved public claims                                            |
| [`DESIGN.md`](../DESIGN.md)                   | Descriptive inventory of the interface currently implemented in the repository                      | Intended design direction, product behavior, company meaning, or design-system code placement |
| [`PRODUCT.md`](../PRODUCT.md)                 | Interface-design workflow brief                                                                     | Canonical product behavior; use `context/PRODUCT.md` for that                                 |
| [`docs/adr`](../docs/adr/README.md)           | Accepted product and architecture decisions                                                         | Proof that the decision is implemented, deployed, or successful                               |
| [`docs/research`](../docs/research/README.md) | Dated external evidence and recommendations                                                         | Adopted direction or present truth                                                            |
| [`docs/gtm`](../docs/gtm/README.md)           | Dated distribution plans and operating recommendations                                              | Authorization to contact, publish, spend, or commit                                           |
| Repository code, configuration, and tests     | Local implementation capability and enforcement                                                     | Deployment, use, demand, or outcomes                                                          |
| Reachable systems and external records        | Live behavior and current outside facts                                                             | Local implementation intent                                                                   |

The root locations are intentional. They keep the most important owners visible and preserve existing links. Do not create a second summary of their contents here.

## Read by task

Always inspect the Git root, branch, dirty worktree, and the files you will change. Then load the relevant path below.

### Ordinary implementation

Read:

1. [`context/PRODUCT.md`](PRODUCT.md)
2. [`CODING.md`](../CODING.md)
3. the relevant code, tests, configuration, and nearest `AGENTS.md`
4. the applicable accepted decision from [`docs/adr`](../docs/adr/README.md)

Also read [`CONTEXT.md`](../CONTEXT.md) when authority, identity, privacy, publication, external actions, or durable domain objects are involved.

### Company, product direction, market, or roadmap

Read:

1. [`COMPANY.md`](../COMPANY.md)
2. [`STATE.md`](../STATE.md)
3. [`context/PRODUCT.md`](PRODUCT.md)
4. [`ADR 0005`](../docs/adr/0005-build-the-shared-intelligence-and-capability-layer.md) for the accepted shared-Intelligence, Capability, Infrastructure, first-party product, and institutional strategy
5. [`ADR 0006`](../docs/adr/0006-use-buffalo-projects-native-company-grammar.md) for the current native company grammar and product model
6. [`ADR 0007`](../docs/adr/0007-compile-deep-modules-through-shared-capability-and-surface-runtimes.md) for deep domain modules, shared Capability contracts, authored surface families, and distribution composition
7. [`context/HISTORY.md`](HISTORY.md) when prior direction could affect the interpretation
8. the narrow research route in [`docs/research/README.md`](../docs/research/README.md)

Research can challenge direction. It does not change `COMPANY.md`, `STATE.md`, or an ADR without an explicit decision.

### Distribution or go-to-market

Read:

1. [`COMPANY.md`](../COMPANY.md)
2. [`STATE.md`](../STATE.md)
3. [`context/PRODUCT.md`](PRODUCT.md)
4. [`docs/gtm/README.md`](../docs/gtm/README.md)
5. the current reachable surface and channel-specific external facts

A GTM note never authorizes an external message, submission, purchase, promise, or partner commitment by itself.

### Interface, copy, story, or another human-facing change

Read:

1. [`COMPANY.md`](../COMPANY.md)
2. [`STATE.md`](../STATE.md) for what can be claimed now
3. [`context/PRODUCT.md`](PRODUCT.md)
4. [`context/TASTE.md`](TASTE.md)
5. [`DESIGN.md`](../DESIGN.md) for a descriptive inventory of the implemented interface
6. [`PRODUCT.md`](../PRODUCT.md) only when using the interface-design workflow
7. [`docs/design/README.md`](../docs/design/README.md) for design-system placement

Inspect the rendered surface. Written intent does not outrank actual behavior.

### Trust, permissions, identity, public data, or external action

Read:

1. [`CONTEXT.md`](../CONTEXT.md)
2. [`context/PRODUCT.md`](PRODUCT.md)
3. [`STATE.md`](../STATE.md) for unresolved migrations and known risks
4. the relevant ADR
5. enforcement code, Firebase rules, API authorization, tests, and reachable behavior

Do not infer authority from data access, payment, employment, hosting, participation, or an existing account.

### Public claims or machine descriptions

Read:

1. [`COMPANY.md`](../COMPANY.md)
2. [`STATE.md`](../STATE.md)
3. [`context/PRODUCT.md`](PRODUCT.md)
4. the reachable public page
5. `apps/web/app/agents.md/route.ts`
6. `apps/web/public/llms.txt`
7. `apps/web/public/.well-known/buffalo.json`
8. `apps/web/src/incubator/openCohort.ts` when the planned room is involved

Keep all public descriptions inside the narrowest claim established by those owners.

### Release-sensitive work

Use the relevant context path above, then verify the real journey. Manifests and delivery configuration own commands. `AGENTS.md` owns the required check depth.

## Evidence order

When sources disagree, preserve the disagreement until its owner resolves it.

1. Reachable production establishes what is live.
2. Current source records establish only their attributed facts.
3. Code, configuration, and tests establish local behavior.
4. `context/PRODUCT.md` summarizes current behavior and may lag the repository.
5. `STATE.md` owns the current interpretation and known uncertainty.
6. `COMPANY.md` owns durable meaning, not operational status.
7. ADRs own accepted boundaries, not implementation proof.
8. Research and design studies remain dated evidence.

## Promotion and maintenance

- Put durable company meaning in `COMPANY.md`.
- Put material current evidence, uncertainty, and attention in `STATE.md`.
- Put current product behavior in `context/PRODUCT.md`.
- Put native company language and trust-protecting canonical distinctions in `CONTEXT.md`.
- Put shared engineering standards in `CODING.md`.
- Put consequential causality in `context/HISTORY.md`.
- Put durable human-facing judgment in `context/TASTE.md`.
- Put accepted architecture in a dated ADR.
- Put external investigation in a dated research note with its evidence boundary.
- Put channel and distribution recommendations in a dated GTM note with its authority boundary.
- Do not persist a temporary plan, generic model knowledge, reasoning transcript, or detail recoverable from code.

When work changes an owner, update that owner in the same change. Prefer removing stale context over adding another summary.
