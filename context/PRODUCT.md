# Product

**Buffalo Projects**  
[buffaloprojects.com](https://buffaloprojects.com)

This file describes current product behavior. The surfaces below are current first-party products, compatibility, and probes; they do not define the future company decomposition. Durable company meaning is in [`COMPANY.md`](../COMPANY.md); current evidence and attention are in [`STATE.md`](../STATE.md).

## Public Map

`/`, `/jobs`, and `/events` are accountless views of one full-viewport Map. A results rail, geography, filters, and inspector stay synchronized around the same source-backed records.

Public navigation groups Explore, Spaces, and Organizations, with a personal menu for Your profile, Your work, management, and account settings. Jobs and Events remain direct, shareable Map views and appear in the Map's filters and footer. The Map points toward Spaces rather than making the planned working room the primary continuation.

A first visit to the unfiltered Map offers a dismissible introduction with current Event and hiring-Organization discoveries. Event and Job shortcuts enter the existing filters; selecting a discovery opens the existing inspector. Direct links bypass the introduction, dismissal is remembered in browser storage, and Explore provides replay. Saving explains browser-local persistence; unavailable storage retains saves only for the current visit.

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

Under ADR 0010, a Space is an independently operated physical environment whose operator controls its identity, access, capabilities, availability, and participation. Buffalo Projects need not operate its format. The local `/spaces` route lists only published active projections and provides an empty state when none qualify. `/spaces/469-franklin` preserves planning context for the independently operated 469 Franklin Makerspace; it is not a Buffalo Projects flagship or evidence of an active Space or Session.

The 469 projection uses the same reviewed Place identity as Events and keeps the operator Organization distinct from the address. An Event at that canonical Place may link to the Space while retaining its own host, source, registration, ranking, and attendance authority. Spaces are not a Map layer, every Event venue, or a source of preferred Event treatment.

The Space experience centers operator-authored capabilities, access, availability, and the operator’s participation destination when published. Planning compatibility does not promise equipment or operating programs. Internal Session readiness contracts remain available for a future first-party room, but they are not prerequisites for representing an independently operated Space.

## Buffalo Apply

[Buffalo Apply](https://github.com/rhinehart514/buffalo-projects-tools) is a separate open-source MCP product and repository. It imports an applicant-provided resume locally, builds an opt-in applicant passport, searches the live Buffalo Projects Jobs API, ranks openings, prepares evidence-backed application materials, exports PDFs, and can coordinate official application forms through host browser or computer tools.

It asks for final approval for each application. Applicant data remains local; Buffalo Projects receives job-search filters, not the resume or applicant passport. It requires no Buffalo Projects account, token, or API key. The current repository boundary is implementation reality, not a permanent product decision.

## Your work, authenticated Projects, and adapters

The repository also contains a private continuation surface labeled **Your work**, along with authenticated Projects, Builder records and Profile views, invitations, Vouches, administration, integrations, a CLI, and an MCP server. `/join` and `/app` remain compatibility paths for existing invitations and accounts. The company mark returns to the public Map, while private navigation keeps Projects and settings local to this surface. Personal profiles and deliberate sharing are included in the local release under ADR 0012. Other inherited capabilities retain their existing scope. `Profile` remains a user-facing label for a Builder view, not a transport schema or second identity owner.

Middleware redirects bare `/join` to `/open-cohort`. A token, `?start=account`, or an accepted local return destination preserves the existing Builder account or token-invitation handoff. `/signup` selects the separate account-only signup screen for management and Organization-claim return destinations; other destinations continue through `/join?start=account`. Sign-in and account-creation handoffs preserve the intended local destination. Accounts are not required for public Map discovery, local saving, source-owned applications, or working-room interest.

## Personal profiles

`/app/profile` is the dedicated owner page for name, handle, introduction, skills, photo, preview, and sharing. It reuses the existing Profile editor and authorized Builder APIs. An account without a Builder gets an explicit setup action through `/join?start=account`, returning to the profile afterward. New profiles start private. Owners can use private preview, tokenized link sharing, or public visibility; Project and work-entry publication remain separately controlled. There is no People directory in this release. `/b/[handle]` remains the shared personal page. Existing settings links remain compatible.

## Organizations and management

Local design testing uses the emulator-only [design sandbox](../docs/design-sandbox.md).
It gives Jacob explicit owner grants on fictional Organization and Space records
without changing production permissions or adding a universal admin bypass.
The Organization starts inactive and the Space starts as a draft; neither starts
as a public listing. Reseeding preserves local edits.

The local `/organizations` index and `/organizations/[slug]` pages compile source-backed public records. `/organizations/[slug]/claim` lets a signed-in person with a verified email request stewardship. Intake creates a pending request without granting access. The admin review API can approve or reject it; approval transactionally records the reviewer and grants scoped stewardship. This is implemented behavior, not proof of a completed production claim or a complete dispute-resolution operation.

`/manage` lists Organizations, Spaces, and Cohorts available through the person's current resource grants. Organization editors support authored facts, connected Sources, preview, publication, and withdrawal; private Cohort and Space management retain their own permissions and lifecycle checks. Management signup creates a Firebase identity without creating a Builder, handle, public profile, or Project. A person authenticates; an Organization does not share a login or become an account type.

Organization pages, public API reads, MCP, and embeds use the shared public Organization reader, including canonical authored facts and connected Sources. Public Organization pages connect published operator Spaces. These relationships retain the separate authority of each Organization, Space, Job, Event, and Source.

People with Organization publication permission can enable an embed for exact HTTPS website origins, update that list, and revoke it. Writes recheck the resource grant and current revisions. Space embeds also require current operator embed consent and published Space information. Embed responses read current configuration and public projections without caching; local implementation does not establish an installed production embed.

### Existing route responsibilities

| Route                                     | Responsibility                                                                          |
| ----------------------------------------- | --------------------------------------------------------------------------------------- |
| `/`, `/jobs`, `/events`                   | Accountless discovery and source-owned next actions                                     |
| `/organizations`, `/organizations/[slug]` | Public Organization records                                                             |
| `/organizations/[slug]/claim`             | Request and inspect stewardship status                                                  |
| `/signin`, `/signup`                      | Authentication with the intended return destination                                     |
| `/join`                                   | Redirect to `/open-cohort` unless account or invitation handoff parameters are present  |
| `/join?start=account`                     | Existing Builder account handoff; token invitations also bypass the bare-route redirect |
| `/app`                                    | Existing private Project continuation                                                   |
| `/manage` and its resource routes         | Access and management under current grants                                              |
| `/spaces`, `/spaces/[slug]`               | Active Space projections and explicit planning compatibility                            |
| `/open-cohort`                            | Accountless interest in the planned working room                                        |

This is the implemented route map, not a proposed release navigation. On 2026-09-05 the production `/organizations` and `/manage` URLs returned 404; their local presence does not establish deployment. Personal profiles and sharing are included in the local release; a People directory is excluded.

## Existing Builder and Project persistence

The Builder document is the canonical identity record for the inherited Builder experience, not a prerequisite for management authentication. Server-owned services control creation, handle reservation, privacy, public-link tokens, suspension, reactivation, deletion state, and safe public or client projections. The legacy `users/{uid}` document may remain as a provider-subject binding, but it is not a browser profile copy. Public Builder reads are handle-based and allowlisted; unsafe legacy URLs and secrets are omitted.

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
| Builder/Profile/Project/Vouch routes (`/join`, `/app`, `/b`, `/api/builder/*`, `/api/builders/*`) | Personal profiles included locally; other routes retain compatibility scope | Preserve private ownership, explicit sharing, account recovery, and deletion recovery. A Profile is a Builder view, not a parallel identity aggregate. Profile setup is optional; no People directory is included.                                              |

The local public compilation includes the Map, Jobs, Events, Organization records and claim entry points, publication-gated Spaces and Cohort summaries, source-owned next actions, explanatory pages, and the planned Open Cohort interest path. Deployment must be checked separately. The new Organization routes are distinct from inherited Organization Discovery and `/api/mcp`; they do not inherit its account or API-key authority. Personal profile setup is an optional entry; discovery remains accountless.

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
