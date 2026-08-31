# Product

**Buffalo Projects**  
[buffaloprojects.com](https://buffaloprojects.com)

This file describes current product behavior. The surfaces below are current first-party products, compatibility, and probes; they do not define the future company decomposition. Durable company meaning is in [`COMPANY.md`](../COMPANY.md); current evidence and attention are in [`STATE.md`](../STATE.md).

## Public Map

`/`, `/jobs`, and `/events` are accountless views of one full-viewport Map. A results rail, geography, filters, and inspector stay synchronized around the same source-backed records.

People can search and filter the shared Map by Jobs, Events, and the places projected from those records, inspect source-backed records, save them locally without creating an account, and return to those records through the Saved view. Buffalo Projects does not yet publish a standalone Place corpus or Place product.

## Jobs

Jobs aggregates openings from Buffalo and Western New York employers. The repository snapshot generated on 2026-08-26 contains 699 records from 11 healthy automated source runs. Records retain employer, location, posting URL, source provenance, and other available source fields. Automated replacement runs only for collectors that can prove a complete source inventory; detail-page evidence remains available without being reported as a failed inventory scan.

The product provides map and list views, employer and sector groupings, indexable Job pages, CSV export, reporting, and a public Jobs API. Applying happens through the employer or source that owns the opening.

Public reading routes include About, guides, reports, methodology, privacy, and terms.

## Events

Events aggregates independently hosted local events into the same public Map. A publication pipeline validates the repository source records, extracts explicit occurrences, omits inactive records, quarantines invalid records, and attaches stable source, host-organization, and place identities. Explicit registry entries keep those identities stable across evidenced aliases or URL changes; unregistered records receive deterministic fallback identities. Each attributable source receives an independent publication run, and the runtime rejects a snapshot when its records, coverage, and source ledger disagree. Curated-record health describes whether supplied records were accepted by the publication pipeline, not whether the remote page was fetched during generation. Registration and attendance decisions remain with the event source.

## Open Cohort

`/open-cohort` collects interest in one possible free, in-person working room at 469 Franklin. Current evidence describes one possible Session, not an established Cohort. Production says no date is announced and no cohort is active; local files identify late September 2026 as a planning window while leaving the evening unconfirmed.

Registering interest is not an application, selection, membership, invitation, attendance record, or confirmed place. No completed Session, participant result, return, or community outcome is established in project evidence. The existing `Open Cohort`, `cohortInterest`, and `/open-cohort` names remain public and storage compatibility until a safe migration is justified.

The exact evening, operating responsibility, capacity, access, equipment, conduct, cancellation, participant communication, and follow-through are not confirmed.

## Buffalo Apply

[Buffalo Apply](https://github.com/rhinehart514/buffalo-projects-tools) is a separate open-source MCP product and repository. It imports an applicant-provided resume locally, builds an opt-in applicant passport, searches the live Buffalo Projects Jobs API, ranks openings, prepares evidence-backed application materials, exports PDFs, and can coordinate official application forms through host browser or computer tools.

It asks for final approval for each application. Applicant data remains local; Buffalo Projects receives job-search filters, not the resume or applicant passport. It requires no Buffalo Projects account, token, or API key. The current repository boundary is implementation reality, not a permanent product decision.

## Your work, authenticated Projects, and adapters

The repository also contains a private continuation surface labeled **Your work**, along with authenticated Projects, builder records, profiles, invitations, vouches, administration, integrations, a CLI, and an MCP server. `/join` and `/app` remain compatibility paths for existing invitations and accounts. The company mark returns to the public Map, while private navigation keeps Projects and settings local to this surface. These capabilities are implemented lineage, not the current public invitation.

Account creation is reached deliberately through `?start=account`; bare `/join` remains part of the planned-room compatibility path. Sign-in and account-creation handoffs preserve a safe intended return destination. Accounts are not required for public Map discovery, local saving, source-owned applications, or working-room interest.

Private Project, identity, relationship, registration, and work data stays private unless its owner explicitly shares it. Public responses exclude private identifiers, credentials, tokens, raw work events, and private Project data.

Payment or contribution does not grant participant access, ranking, endorsement, exclusivity, or control.

### Current implementation registry

This registry describes where existing code sits. A route, package, corpus, or passing test does not by itself promote a surface. [ADR 0005](../docs/adr/0005-build-the-shared-intelligence-and-capability-layer.md) owns the shared-Intelligence, Capability, Infrastructure, first-party product, and institutional strategy; [ADR 0006](../docs/adr/0006-use-buffalo-projects-native-company-grammar.md) owns the current native company grammar. [ADR 0003](../docs/adr/0003-expand-through-the-local-action-engine.md) governs promotion and trust for consequential external-action workflows. Other Intelligence, Capability, and Infrastructure work follows ADRs 0005 and 0006 and still requires real usefulness before public promotion.

| Surface | Status | Boundary |
| --- | --- | --- |
| `/mcp` public Map MCP | Current product adapter | Read-only distribution for source-attributed Jobs and Events plus their geographic projections. It does not create Projects, publish a standalone Place corpus, or expose account data. |
| `apps/mcp` stdio MCP and Project adapter | Inherited compatibility | Supports existing account-owned builder, profile, vouch, and Project records and approved integrations. Maintain privacy and portability; do not treat it as a separate public product. |
| Organization Discovery and `/api/mcp` | Inherited compatibility, quarantined | Existing organization-authenticated search and public projections remain behind their current authority boundary. Do not add plans, dashboards, ranking, outreach, or new organization abstractions without an explicit decision and repeated stewardship evidence. |
| Opportunity routing (`/api/opportunities`, curated corpus, and matching tools) | Bounded, uncompiled probe | May be used for reversible learning and source-bounded matching. It is not current public navigation or public product language. |
| Legacy Targets (`/api/targets`, CLI `targets`/`aim`, MCP alias) | Inherited compatibility | Keep only to avoid breaking existing clients while callers migrate. Do not use `Target` as new ubiquitous language; remove the alias after the compatibility window is verified. |
| Builder/Profile/Vouch routes (`/join`, `/app`, `/b`, `/api/builder/*`, `/api/builders/*`) | Inherited compatibility | Preserve existing private ownership and explicit sharing. These routes are not the current public invitation or an account-first company commitment. |

The current public compilation is the Map, Jobs, Events, source-owned next actions, explanatory pages, and the planned Open Cohort interest path. Inherited compatibility and uncompiled probes stay invisible or subordinate.

## System

This is a Node 24 and pnpm 10 monorepo.

- `apps/web` contains the Next.js public product, authenticated product, and APIs.
- `apps/cli` and `apps/mcp` contain published adapters.
- `packages/*` contains shared schema, domain logic, project markdown, density, scanning, and UI code.
- Firebase provides authentication, stored data, file storage, and enforcement rules.
- Repository snapshots and typed records provide current Jobs and Events data to the web product.

## Evidence boundary

Reachable production establishes what is publicly available. The repository, configuration, and tests establish local behavior. Source records establish the facts Buffalo Projects attributes to them. None alone establishes traffic, repeated use, completed applications, attendance, demand, or outcomes.
