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

Events aggregates independently hosted local events into the same public Map. A publication pipeline validates the repository source records, extracts explicit occurrences, omits inactive records, quarantines invalid records, and attaches stable source, host-organization, and place identities. Explicit registry entries keep those identities stable across reviewed aliases or URL changes; unregistered Organization and Place identities remain deterministic but source-scoped so shared labels cannot merge unrelated entities. Each attributable source receives an independent publication run, and the runtime rejects a snapshot when its records, coverage, and source ledger disagree. Curated-record health describes whether supplied records were accepted by the publication pipeline, not whether the remote page was fetched during generation. Registration and attendance decisions remain with the event source.

## Open Cohort

`/open-cohort` collects interest in one possible free, in-person working room at 469 Franklin. Current evidence describes one possible Session, not an established Cohort. Production says no date is announced and no cohort is active; local files identify late September 2026 as a planning window while leaving the evening unconfirmed.

Registering interest is not an application, selection, membership, invitation, attendance record, or confirmed place. No completed Session, participant result, return, or community outcome is established in project evidence. The existing `Open Cohort`, `cohortInterest`, and `/open-cohort` names remain public and storage compatibility until a safe migration is justified.

The exact evening, operating responsibility, capacity, access, equipment, conduct, cancellation, participant communication, and follow-through are not confirmed.

## Spaces

`/spaces` and `/spaces/469-franklin` publish the planned Spaces model and its first reviewed instance. A Space is an independently operated Place where Buffalo Projects has an explicit role providing technology, a working format, facilitation, or follow-through. The current registry contains one planned flagship projection, `Buffalo Projects at 469 Franklin`; no Space or Session is active.

The 469 projection uses the same reviewed Place identity as Events and keeps the operator Organization distinct from the address. An Event at that canonical Place may link to the Space while retaining its own host, source, registration, ranking, and attendance authority. Spaces are not a Map layer, every Event venue, or a source of preferred Event treatment.

The public Space describes four planned technology capabilities: Project context, source-backed local Intelligence, Work Product preparation, and Session continuity. A Session readiness contract refuses confirmation until time, capacity, Host, registration, access, accessibility, equipment, conduct, safety, cancellation, emergency, communications, follow-through, facilitation, backup, and participation-term responsibilities are assigned. This establishes local operating capability, not a delivered Session or repeatable multi-Space system.

## Buffalo Apply

[Buffalo Apply](https://github.com/rhinehart514/buffalo-projects-tools) is a separate open-source MCP product and repository. It imports an applicant-provided resume locally, builds an opt-in applicant passport, searches the live Buffalo Projects Jobs API, ranks openings, prepares evidence-backed application materials, exports PDFs, and can coordinate official application forms through host browser or computer tools.

It asks for final approval for each application. Applicant data remains local; Buffalo Projects receives job-search filters, not the resume or applicant passport. It requires no Buffalo Projects account, token, or API key. The current repository boundary is implementation reality, not a permanent product decision.

## Your work, authenticated Projects, and adapters

The repository also contains a private continuation surface labeled **Your work**, along with authenticated Projects, Builder records and Profile views, invitations, Vouches, administration, integrations, a CLI, and an MCP server. `/join` and `/app` remain compatibility paths for existing invitations and accounts. The company mark returns to the public Map, while private navigation keeps Projects and settings local to this surface. These capabilities are implemented lineage, not the current public invitation. `Profile` remains a user-facing label for a Builder view, not a transport schema or second identity owner.

Account creation is reached deliberately through `?start=account`; bare `/join` remains part of the planned-room compatibility path. Sign-in and account-creation handoffs preserve a safe intended return destination. Accounts are not required for public Map discovery, local saving, source-owned applications, or working-room interest.

The Builder document is the canonical account identity record. Server-owned services control creation, handle reservation, privacy, public-link tokens, suspension, reactivation, deletion state, and safe public or client projections. The legacy `users/{uid}` document may remain as a provider-subject binding, but it is not a browser profile copy. Public Builder reads are handle-based and allowlisted; unsafe legacy URLs and secrets are omitted.

Projects remain stored under the inherited Builder storage tree. One repository owns hydration, storage-home resolution, editable and readable authority, and per-owner publication. Storage owners and co-owners can edit; collaborators can read but cannot mutate Project content. Project Markdown uses the same authority and persistence boundary. WorkEntry is the sole live work ledger, and linking, updating, or deleting an entry rechecks Project authority transactionally. Project membership does not make another participant's private WorkEntries visible.

Vouch issuance and bearer tokens form one reciprocal aggregate. Issuance creates both sides together; redemption and revocation update or remove both sides transactionally. A malformed or unavailable aggregate fails closed rather than being presented as a valid Vouch or a zero count.

Account deletion is resumable through a durable server-owned deletion operation. It refuses to begin while the account remains storage owner of a co-owned Project, removes the departing account from Projects it does not own, deletes account-owned Firestore and Storage data before Auth, and keeps retry authority until terminal completion.

Private Project, identity, relationship, registration, and work data stays private unless its owner explicitly shares it. Public responses exclude Firebase UIDs, credentials, tokens, private WorkEntries, and private Project data. Retired raw-work, comment, pod, proof-click, invite-event, and Organization Discovery event records are not live product surfaces; retained records remain deletion or migration concerns only.

Payment or contribution does not grant participant access, ranking, endorsement, exclusivity, or control.

### Current implementation registry

This registry describes where existing code sits. A route, package, corpus, or passing test does not by itself promote a surface. [ADR 0005](../docs/adr/0005-build-the-shared-intelligence-and-capability-layer.md) owns the shared-Intelligence, Capability, Infrastructure, first-party product, and institutional strategy; [ADR 0006](../docs/adr/0006-use-buffalo-projects-native-company-grammar.md) owns the current native company grammar. [ADR 0003](../docs/adr/0003-expand-through-the-local-action-engine.md) governs promotion and trust for consequential external-action workflows. Other Intelligence, Capability, and Infrastructure work follows ADRs 0005 and 0006 and still requires real usefulness before public promotion.

| Surface                                                                                           | Status                               | Boundary                                                                                                                                                                                                                                                                                                |
| ------------------------------------------------------------------------------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/mcp` public Map MCP                                                                             | Current product adapter              | Read-only distribution for source-attributed Jobs and Events plus their geographic projections. It does not create Projects, publish a standalone Place corpus, or expose account data.                                                                                                                 |
| `apps/mcp` stdio MCP and Project adapter                                                          | Inherited compatibility              | Supports existing account-owned Builder, Vouch, Project, and WorkEntry records and approved integrations. Its hosted transport owns origin and credentials; model-visible inputs cannot redirect credentialed requests. Maintain privacy and portability; do not treat it as a separate public product. |
| Organization Discovery and `/api/mcp`                                                             | Inherited compatibility, quarantined | Existing organization-authenticated search and public projections remain behind their current authority boundary. Do not add plans, dashboards, ranking, outreach, or new organization abstractions without an explicit decision and repeated stewardship evidence.                                     |
| Builder/Profile/Project/Vouch routes (`/join`, `/app`, `/b`, `/api/builder/*`, `/api/builders/*`) | Inherited compatibility              | Preserve existing private ownership, explicit sharing, account recovery, and deletion recovery. A Profile is a Builder view, not a parallel identity aggregate. These routes are not the current public invitation or an account-first company commitment.                                              |

The current public compilation is the Map, Jobs, Events, planned Spaces information, source-owned next actions, explanatory pages, and the planned Open Cohort interest path. Inherited compatibility and uncompiled probes stay invisible or subordinate.

The generic Opportunity/Target corpus, `/api/opportunities`, `/api/targets`, CLI `targets`/`aim`, and MCP matching tools are retired. Jobs and Events remain under their distinct domain owners; a future funding, procurement, training, or other domain must establish its own records and lifecycle rather than revive the generic schema.

## System

This is a Node 24 and pnpm 10 monorepo.

- `apps/web` contains the Next.js public product, authenticated product, and APIs.
- `apps/cli` and `apps/mcp` contain published adapters.
- `packages/*` contains shared schema, domain logic, project markdown, density, scanning, UI code, and the pure module-contract, projection-contract, capability-selection, and surface-compilation packages governed by ADR 0007.
- Firebase Auth provides account authentication. Firestore is server-owned through authorized Admin SDK APIs; browser Firestore reads and writes are denied. Storage permits only the current owner-scoped profile and Project image paths, while retained legacy paths are deny-only.
- Repository snapshots and typed records provide current Jobs and Events data to the web product.
- Jobs and Events retain separate publication owners, then expose validated manifests and read capabilities to one static composition root. Their detail pages compile as authored Object surfaces. Accountless Map and collection Explore routes render rebuildable query projections rather than compiling one decorative surface per record; this preserves source authority and canonical storage while avoiding a parallel Map data path.

## Evidence boundary

Reachable production establishes what is publicly available. The repository, configuration, and tests establish local behavior. Source records establish the facts Buffalo Projects attributes to them. None alone establishes traffic, repeated use, completed applications, attendance, demand, or outcomes.
