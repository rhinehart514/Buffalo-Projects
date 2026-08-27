# Product

**Buffalo Projects**  
[buffaloprojects.com](https://buffaloprojects.com)

## Public Map

`/`, `/jobs`, and `/events` are accountless views of one full-viewport Map. A results rail, geography, filters, and inspector stay synchronized around the same source-backed records.

People can search and filter the shared Map by Jobs, Events, and the places projected from those records, inspect source-backed records, save them locally without creating an account, and return to those records through the Saved view. Buffalo Projects does not yet publish a standalone Place corpus or Place product.

## Jobs

Jobs aggregates openings from Buffalo and Western New York employers. The repository snapshot generated on 2026-08-26 contains 699 records from 11 healthy automated source runs. Records retain employer, location, posting URL, source provenance, and other available source fields. Automated replacement runs only for collectors that can prove a complete source inventory; detail-page evidence remains available without being reported as a failed inventory scan.

The product provides map and list views, employer and sector groupings, indexable Job pages, CSV export, reporting, and a public Jobs API. Applying happens through the employer or source that owns the opening.

Public reading routes include About, guides, reports, methodology, privacy, and terms.

## Events

Events aggregates independently hosted local events into the same public Map. A publication pipeline validates the repository source records, extracts explicit occurrences, omits inactive records, quarantines invalid records, and attaches stable source, host-organization, and place identities. Explicit registry entries keep those identities stable across evidenced aliases or URL changes; unregistered records receive deterministic fallback identities. Each attributable source receives an independent publication run, and the runtime rejects a snapshot when its records, coverage, and source ledger disagree. Curated-record health describes whether supplied records were accepted by the publication pipeline, not whether the remote page was fetched during generation. Registration and attendance decisions remain with the event source.

## Buffalo Apply

[Buffalo Apply](https://github.com/rhinehart514/buffalo-projects-tools) is a separate open-source MCP product and repository. It imports an applicant-provided resume locally, builds an opt-in applicant passport, searches the live Buffalo Projects Jobs API, ranks openings, prepares evidence-backed application materials, exports PDFs, and can coordinate official application forms through host browser or computer tools.

It asks for final approval for each application. Applicant data remains local; Buffalo Projects receives job-search filters, not the resume or applicant passport. It requires no Buffalo Projects account, token, or API key. The current repository boundary is implementation reality, not a permanent product decision.

## Open Cohort

`/open-cohort` collects interest in a planned free, in-person working room at 469 Franklin Makerspace. Production currently says no dates are announced and no cohort is active. The local release candidate names late September 2026 as the planning window while leaving the exact evening unconfirmed.

Interest registration is not an application, selection, membership, invitation, or confirmed seat. No completed room, participant result, return, or community outcome is established in durable project evidence.

The exact evening, operating owner, capacity, access, equipment, conduct, cancellation, participant communication, and follow-through are not confirmed.

## Authenticated Projects and adapters

The repository also contains authenticated Projects, builder records, profiles, invitations, vouches, administration, integrations, a CLI, and an MCP server. `/join` and `/app` remain compatibility paths for existing invitations and accounts. These capabilities are implemented lineage, not the current public invitation.

Private Project, identity, relationship, registration, and work data stays private unless its owner explicitly shares it. Public responses exclude private identifiers, credentials, tokens, raw work events, and private Project data.

Payment or contribution does not grant participant access, ranking, endorsement, exclusivity, or control.

### Current implementation registry

This registry describes where existing code sits in the accepted architecture. A route, package, corpus, or passing test does not promote a surface. Promotion and removal use the evidence gates in [ADR 0003](../docs/adr/0003-expand-through-the-local-action-engine.md).

| Surface | Status | Boundary |
| --- | --- | --- |
| `/mcp` public Map MCP | Current product adapter | Read-only distribution for Public information. It returns source-attributed Jobs and Events plus their geographic projections; it does not create Projects, publish a standalone Place corpus, or expose account data. |
| `apps/mcp` stdio MCP and Project adapter | Inherited compatibility | Supports existing account-owned Builder/Profile/Vouch/Project records and approved integrations. Maintain privacy and portability; do not treat the adapter as a separate public product. |
| Organization Discovery and `/api/mcp` | Inherited compatibility, quarantined | Existing organization-authenticated builder search and public projections remain behind their current authority boundary. Do not add plans, dashboards, ranking, outreach, or new organization abstractions without an explicit decision and repeated stewardship evidence. |
| Opportunity routing (`/api/opportunities`, curated corpus, proposal queue, and matching tools) | Bounded, uncompiled probe | May be used for reversible learning and source-bounded matching. It is not current public navigation or public product language; it must not become a permanent Opportunity/Target domain, customer surface, or distribution claim without independent Attempts, Results, trust evidence, and repeatable distribution. |
| Legacy Targets (`/api/targets`, CLI `targets`/`aim`, MCP alias) | Inherited compatibility | Keep only to avoid breaking existing clients while callers migrate to the canonical opportunity path. Do not use `Target` as new ubiquitous language; remove the alias after the compatibility window is verified. |
| Builder/Profile/Vouch routes (`/join`, `/app`, `/b`, `/api/builder/*`, `/api/builders/*`) | Inherited compatibility | Preserve existing private ownership and explicit sharing. These routes are not the current public invitation and do not establish account-first or builder-first company strategy. |
| `LiveTwin` component under `app/(public)/agents` | Bounded, uncompiled probe | It has no current public route or consumer. Keep it out of navigation, machine descriptions, and public claims unless a dated experiment earns continuation. |

The public compilation remains the Map, Jobs, Events, focused source-owned actions, explanatory pages, and the planned Open Cohort interest path. Inherited compatibility and uncompiled probes stay invisible or subordinate. New permanent product surfaces must deepen an accepted responsibility or cross the promotion boundary; bounded experiments can remain outside the public compilation while they earn evidence.

## System

This is a Node 24 and pnpm 10 monorepo.

- `apps/web` contains the Next.js public product, authenticated product, and APIs.
- `apps/cli` and `apps/mcp` contain published adapters.
- `packages/*` contains shared schema, domain logic, project markdown, scanning, density, and UI code.
- Firebase provides authentication, stored data, file storage, and enforcement rules.
- Repository snapshots and typed records provide current Jobs and Events data to the web product.

## Evidence boundary

Reachable production establishes what is publicly available. The repository, configuration, and tests establish local behavior. Source records establish the facts Buffalo Projects attributes to them. None alone establishes traffic, repeated use, completed applications, attendance, demand, or outcomes.
