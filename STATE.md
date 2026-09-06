# State

**Next release direction, 2026-09-06:** Jacob accepted discovery, participation, private work, optional profile sharing, and operator control as the connected release scope. The [release specification](docs/design/next-release.md) records the compositional and introduction/return standard. Implementation has started locally; this acceptance does not authorize a push or deployment and does not certify release readiness.

**Release coherence review:** 2026-09-05. Earlier evidence retains its stated date.

Jacob's current direction is to connect discovery around independently operated Spaces and Organizations, with Organizations controlling their offerings and their own websites. Buffalo Projects can initially provide promotion, related activity, and optional technology. [ADR 0011](docs/adr/0011-connect-discovery-around-operator-controlled-spaces.md) records this direction. It supersedes the earlier plan to settle the product around an Organization workspace or a working-room invitation before expanding distribution.

The implementation pass consolidates public navigation around Explore, Spaces, and Organizations, adds management entry in context, and reduces the working-room page to a particular planned activity with its existing consent. Jobs and Events remain focused views of the shared Map. Existing Projects, Builder accounts, and private Cohort participation retain their contracts. The four strategic investment categories are not new navigation destinations, and generalized assistance is not a release promise.

Earlier verification added email verification, resend and refresh recovery to resource-access signup, sign-in, management, and Organization claims. It did not weaken API authorization or grant access. The following check record predates the current integration pass.

Local checks on 2026-09-05: 52 focused auth and redirect tests passed, as did web typechecking, shared-package tests, CLI typechecking, and MCP smoke. Signup rendered at desktop and 390px widths; the homepage and Organization list/detail returned 200. The anti-slop runner now excludes nested worktrees and invokes the installed linter directly, preserving its baseline. `pnpm check:deep` stops on retired-storage references in `apps/web/scripts/wipe-all-accounts.ts`; that production reset script was not executed. Launch smoke assertions were aligned with current Open Cohort source, but the route sweep failed with a headers timeout before completion. Full web lint was stopped after a prolonged stall, and the production build was stopped when disk space became critically low; a later write failed with no space left. Checks used installed Node 24.19.0 rather than the pinned 24.18.0. This is partial local evidence, not release readiness or proof that all surfaces work.

Live HTTP checks on 2026-09-05 returned 404 for `/organizations` and `/manage`, and 200 for `/join?start=account`. The corresponding Organization and management routes exist in this checkout. These responses establish a deployment gap for those URLs, not the readiness of the authenticated journeys; rendered browser verification was unavailable during the review.

## Current state

The durable company meaning is in [`COMPANY.md`](COMPANY.md). [ADR 0005](docs/adr/0005-build-the-shared-intelligence-and-capability-layer.md) establishes the shared Intelligence, Capability, Infrastructure, first-party product, and institutional strategy. [ADR 0006](docs/adr/0006-use-buffalo-projects-native-company-grammar.md) establishes Buffalo, Projects, Builders, Intelligence, Capability, and Infrastructure as the native company grammar, with Frontier, Capacity, and Advantage as orientation and consequences. [ADR 0010](docs/adr/0010-build-sovereign-organizations-spaces-and-cohorts.md) establishes the intended Organization, Space, Cohort, embed, authority, and open-source direction.

This file records current evidence, uncertainty, and attention.

Reachable production currently exposes the public Map, Jobs, Events, Open Cohort, and machine-readable descriptions. The public Map, Jobs, and Events are usable accountless surfaces. The repository also contains an authenticated Project workspace and published adapters that remain compatibility for existing users and clients.

The public product is narrower than the company's ambition. Current pages can help someone find and inspect source-backed Jobs and Events and continue at their sources. They do not yet establish a delivered working room, accountless Project continuity, completed application preparation, broad local guidance, canonical Intelligence, outside Infrastructure reuse, institutional reliance, increased Capacity, durable Advantage, or meaningful outcomes.

Jacob reports that Buffalo Projects now has users, but retention is weak. The repository does not yet contain a cohort definition, return rate, surface-level breakdown, or evidence connecting those users to repeated Project progress, so the size and cause of the retention weakness remain unmeasured here. Product development should nevertheless treat voluntary return as the active interface failure rather than treating acquisition as the only unknown.

Current evidence against the native company model:

- **Intelligence:** Jobs, Events, source observations, stable Organization, Place, and Source identities, provenance, and dated local research exist. The local Jobs organization catalog contains 110 known organizations, 54 with active openings in its 2026-08-26 snapshot. This is a useful starting relationship set, not complete Intelligence about Buffalo's technology and builder activity or canonical status.
- **Capability:** Buffalo Apply, authenticated Projects, agent-assisted research and software work, and the owner-controlled action machinery establish local implementation capability. They do not establish universal local guidance, repeated results, or safe general autonomy.
- **Infrastructure:** public APIs, feeds, machine descriptions, MCP surfaces, CLI adapters, and shared identity contracts exist in different states. Their existence does not establish independent reuse, supported contracts, institutional adoption, preference, or dependency.
- **Projects, Capacity, and Advantage:** the Map, Jobs, Events, Open Cohort interest path, inherited Projects, and Buffalo Apply exist at different boundaries. Users now exist, but weak retention and absent Project-progress evidence do not establish repeat usefulness, increased local Capacity, durable Advantage, completed outcomes, or which product should become permanent.

`/open-cohort` collects interest in one possible free, in-person working room at 469 Franklin. Production currently says that no date is announced and no cohort is active. Local files identify late September 2026 as a planning window while leaving the evening unconfirmed. No room, participant result, return, or community outcome is established in project evidence.

[ADR 0008](docs/adr/0008-introduce-spaces-as-physical-capability.md) records the earlier model in which a Space depended on an explicit, continuing Buffalo Projects role. ADR 0010 supersedes that direction. The worktree retains `/spaces` and `/spaces/469-franklin` compatibility surfaces linked to the shared Place identity, but now presents 469 Franklin as an independently operated draft Space awaiting operator confirmation, not as a Buffalo Projects flagship or client. No active Space, recurring schedule, operator-approved operating agreement, participant outcome, or repeatable multi-place model is established. Events remain source-neutral and independently owned regardless of whether they occur at a Space.

[ADR 0010](docs/adr/0010-build-sovereign-organizations-spaces-and-cohorts.md) supersedes that Space model and the earlier treatment of a Cohort as a sequence of Incubator Sessions. Organizations connect the Map, Jobs, Events, Spaces, Cohorts, and Sources. Spaces are controlled by their operators rather than defined by Buffalo Projects' continuing involvement. Cohorts are private-first groups that choose to continue together and may meet virtually or in one or more Spaces.

The implementation specification is in [`docs/specs/organization-space-cohort-network.md`](docs/specs/organization-space-cohort-network.md). The worktree includes versioned repositories and policies, public-safe reads, grant-scoped management routes, private Cohort and Space-request flows, dedicated embed boundaries, public MCP resources, and management interfaces. Organization claim intake, pending and reviewed states, and an admin review API exist; approval transactionally records an attributable steward grant. Management signup creates an authenticated identity without a Builder or public profile. This establishes local capability, not a completed production claim or operator journey. Complete dispute handling, operational verification of operator onboarding, a configured authenticated network MCP, a self-hosted reference installation, and Organization-side payment remain release gaps. No active Space or public Cohort has been established.

The intended accountless Project direction is not implemented. Persisted Projects still require a legacy builder UID and live under builder account storage. Public sharing still behaves largely as fields and tokens on a private Project rather than a separately authorized public representation. Current registration stores no Session, Host, participating space, attendance, or room history.

[ADR 0009](docs/adr/0009-operate-the-result-to-capability-production-loop.md) now establishes the full result-to-capability production loop across public Intelligence, delivery, owner-chosen continuity, Actions, Follow-through, evaluations, Infrastructure, Spaces, distribution, and possible organization-side economics. This is intended operation, not observed repetition: no complete production run currently connects a delivered Brief or instrument to a person taking a next action, voluntary return, completed Follow-through, safely admitted learning, lower later delivery cost, reusable Capability, and a repeat payer. The Buffalo Project Brief focus is the first deliberate end-to-end run; a confirmed 469 Session may serve as one delivery environment but is neither its prerequisite nor an acquisition funnel.

Current [TechBuffalo research](docs/research/techbuffalo-horizontal-primary-2026-08-23.md) establishes it as a substantial potential competitor in talent coordination, employer relationships, ecosystem data and authority, public distribution, institutional attention, and technology narrative. It may also become a source, contributor, user, customer, distributor, or partner on particular surfaces. No adopted partnership, refusal to collaborate, hostility, or dependency between the organizations is established.

## Attention now: Buffalo Intelligence v0

The next four-to-eight-week focus is one reusable capability:

> Given what I am trying to build, what in Buffalo can materially move it forward now?

Buffalo Projects should answer that question better than a generic web search, a static local directory, or any single institution can. The input is a person's Project or intention in portable form, not a required account, public profile, application, or legacy stored Project. The output is a source-backed, current account of the most relevant local Builders, Organizations, public Projects, Opportunities, tools, spaces, and other resources; why each matters; what is uncertain; what changed; and the strongest next actions. Opportunity remains an ordinary-language umbrella in the result, not one canonical record type underneath it.

### Interaction model first

The first product problem is no longer how to expose more records or acquire an account. It is how useful work becomes worth returning to without turning retention into attention capture. A new person should describe what they are trying to move without first choosing `Make`, `Find`, or `Join`; those labels may provide examples, but Buffalo Projects should interpret the route. A first result remains unsaved until the person deliberately keeps it active.

When someone returns, the interface should begin with what changed, the single strongest current move, and whether the Project is working, stuck, or finished. It should not reopen on a generic dashboard, repeat the original intake, or make the person reconstruct a prior search. Jobs, Events, people, organizations, tools, and other paths attach to this active work at the point where they help. Progress status improves the next answer; it is not an engagement score.

### Intelligence to build

- Unify the current Organization, Place, Source, Job, and Event identities into a queryable relationship graph without collapsing their distinct source semantics.
- Extend it deliberately across Buffalo's technology and builder activity: Builders, companies, public Projects, technical communities, universities, funders, programs, spaces, equipment, capabilities, and current needs.
- Preserve each source claim, observation time, provenance, confidence, contradiction, and correction instead of converting research into unsourced profile copy.
- Add continuous research and change detection so a second answer reuses maintained intelligence rather than starting another bespoke search.
- Build an eval set from real builder questions, missing local paths, stale sources, ambiguous entities, invented relevance, and generic-search comparisons.

Private intent and work stay private. Public builders, Projects, skills, and relationships enter shared intelligence only through public evidence or deliberate contribution. An institution does not receive individual searches, private Project context, or inferred dossiers.

By default, the person keeps the Project description and personalized Brief, and Buffalo Projects discards the raw private input and output after delivery. A refresh uses a copy the owner resupplies unless they separately authorize time-bounded retention. A raw question, personalized Brief, action, relationship, or reported outcome enters an evaluation set only through explicit opt-in. Buffalo Projects may retain public source observations and safely abstracted failure cases only when they cannot reconstruct the person, private Project, or relationship. Permission to receive a Brief does not imply permission to retain it, contact anyone, train on it, or evaluate future systems with it.

### First reference product

Give 12–20 people with active work a **Buffalo Project Brief**. A person supplies a paragraph, Project Markdown document, or another portable description. Buffalo Projects returns:

- the strongest verified local paths that could materially advance the work;
- a concise explanation, source, freshness, and uncertainty for each;
- the three most useful next actions;
- a refreshed view of what changed one week later; and
- owner-possessed Markdown plus a machine-readable result that another agent or product can use.

The first interface may be extremely small. The durable work is the intelligence, relevance system, update loop, evaluation set, and reusable output—not a chat persona or a new navigation section. The same capability should be callable through one read-only machine interface once its contract is reliable enough.

### Surface judgment

Buffalo Projects should feel like one product organized around what someone is trying to make happen, not a suite exposing its internal nouns. A person begins by describing the work; `Make something`, `Find something`, and `Join something` are optional examples rather than required classification. `Bring your organization` is a source-side contribution path, not an equal consumer tab. It separates public-source suggestions, which do not claim representation, from Organization-controlled changes, which require verified identity and authority. Intelligence, Capability, and Infrastructure stay underneath the experience.

[ADR 0007](docs/adr/0007-compile-deep-modules-through-shared-capability-and-surface-runtimes.md) now governs the technical composition: deep domain modules retain their records, sources, lifecycles, changes, actions, renderers, policies, and evaluations; shared Capability, query-projection, and authored surface contracts compose them into few public invitations. Versioned module and projection contracts, clean-build-verified pure capability and surface runtimes, enforced dependency boundaries, and Jobs, Events, and private Project manifests now exist locally. Production Job and Event Objects resolve records through registered read capabilities and complete authored Object view models. Map and collection Explore routes render rebuildable, evidence-scoped query projections rather than maintaining a second per-record compilation path; Map Organizations retain explicit object semantics and multi-source provenance. Private `/app` views compile one Project-scoped `your-work` projection per authorized Project and fail closed for collaborator mutations. Public Builder and Project HTML, metadata, and JSON share a public-safe composition seam, and Vouch storage access is centralized behind its service. Projection scope distinguishes public Intelligence from ephemeral working context and owner-controlled Project interpretation; the architecture checker prevents domains, queries, and Map renderers from reversing that dependency direction. Canonical records, publication pipelines, URLs, and source-owned decisions remain with their domain owners. The Project Field compiler, structured-model adapter, evaluation gate, API, and portable Brief contracts remain local capability work, but the standalone `/field` Start surface proved to be the wrong front door and now redirects to the public Map. Current Jobs and Events do not yet expose comparable historical observations; no persistent watch service, general model execution runtime, production deployment, adoption, or outcome has shipped.

`Act` is not a destination. Every useful Builder, Organization, Project, Job, Event, program, funding path, tool, space, or other Opportunity should carry its source, relevance, uncertainty, and legitimate next action at the point where it appears. Projects provide owner-controlled continuity under `Make`; a first request becomes a Project only when its owner deliberately chooses continuation. Projects are not a mandatory public destination. `Your work` appears only after someone chooses to preserve or continue something valuable.

### Decision evidence

Continue and deepen the focus if the first 12–20 briefs show all of the following directionally:

- at least 70% reveal one verified, materially relevant local path the person did not already know and a generic research baseline did not surface as well;
- at least half of participants take one proposed next action;
- at least 30% voluntarily return for a refresh or a second Project question;
- later briefs materially reuse entities, relationships, source observations, and evaluations created by earlier briefs;
- median human review falls below roughly 15 minutes after the first cases; and
- at least one independent builder, agent, or organization actually consumes the machine-readable result, submits a correction or contribution through its contract, or builds a small use on it without founder reconstruction.

Change or stop this direction if the answers remain generic, relevance depends on undisclosed institutional knowledge Buffalo Projects cannot obtain, repeated briefs require bespoke research at the same cost as the first, people do not act or return, or the underlying intelligence cannot support materially different Projects.

### What is not next

- Do not make Job-to-application, company-demand response, accountless Projects, or another market tab the default sequence merely because prior work shaped them. They remain candidate reference products and capability probes.
- Do not launch a general Buffalo chatbot, comprehensive civic ontology, social network, member directory, marketplace, institution dashboard, or public Infrastructure campaign.
- Do not require an institutional partnership before the capability works or trade direct distribution and feedback for a white-label relationship.
- Do not automate outreach, introductions, applications, submissions, or other consequential external actions in this focus. [ADR 0003](docs/adr/0003-expand-through-the-local-action-engine.md) still governs those workflows.
- Keep Map, Jobs, Events, current machine descriptions, inherited compatibility, and their trust boundaries healthy. This maintenance is not the strategic center.
- The possible 469 Franklin room remains a separate date-bound operating commitment only when its Host, date, access, capacity, equipment, accessibility, safety, conduct, cancellation, emergency, communication, and follow-through are confirmed. Those facts and operator-approved naming are also the activation gate for the planned first Space; a delivered room proves only delivery, not recurrence or a repeatable Spaces model.

## Evidence and uncertainty

### 2026-08-27 repository alignment audit

Five independent code audits covered public surfaces, Projects and work records, trust and permissions, adapters and shared packages, and repository-wide product coherence. The public Map/Jobs/Events kernel is aligned: source owners retain authority, public records remain source-attributed, accountless adapters are read-only, and the public compilation excludes inherited account products and unearned probes.

The audit repaired current boundary failures. Co-owned Projects now appear in the authenticated workspace; Project Markdown sync preserves the owner's visibility choice; work entries cannot attach to an unknown or unauthorized Project; invite responses disclose collaborator versus co-owner authority; RSS fetches use the shared SSRF-safe path; MCP work logging requires explicit owner approval; repository scanning requires an approved safe root; CLI JSON scans are preview-only without `--yes`; public snapshot and calendar freshness now derive from published evidence; and stale or broken public links and machine claims were narrowed. A later runtime collapse retired client comments, pods, and the proof-click, invite-event, and Organization Discovery event ledgers instead of preserving them as operational product surfaces.

Personal profiles and sharing are now an explicitly requested release surface under ADR 0012, with private defaults and no People directory. Other implemented lineage remains quarantined rather than promoted. Organization Discovery and `/api/mcp`, Vouch routes, and the stdio Project MCP do not define the current public product or company meaning. The generic Opportunity/Target corpus and its web, CLI, and MCP adapters have been retired. New workflows should not inherit the remaining account, portfolio, ranking, or outreach assumptions by default.

Local Firestore is now a server-owned boundary: browser reads and writes are globally denied, and authorized APIs use the Admin SDK. Browser Firebase retains Auth and only the current `profile_images` and `project-images` Storage paths; retained legacy Storage paths are deny-only. This changed repository implementation, not production state: deployment of the new rules and reduced indexes is unconfirmed, and no stored records were deleted. Newly issued API keys now carry a one-year expiry enforced at verification; legacy keys without expiry metadata remain compatible until rotation. Production rule and index deployment, retained-record disposition, credential and webhook cleanup, scoped API keys, operational verification of account-deletion recovery, and the intended accountless or Organization-owned Project model remain unresolved.

The local Jobs snapshot was generated on 2026-08-26 and contains 699 records from 11 healthy automated source runs, with no retained or failed source inventory. The local Events pipeline has 204 source records; as of 2026-08-26 it publishes 90 actionable records, omits 114 inactive records, and quarantines none. Its curated-record ingestion ledger reports 175 independently attributable source runs, all accepted; 72 source identities contribute the currently actionable records. This is publication-pipeline health, not proof that 175 remote pages were fetched successfully on generation. The snapshots are not evidence of deployment.

The strategy draft says people are already using Jobs and Events, but durable project evidence does not yet record usage volume, repeat use, completed applications, event attendance, or dependence. Preserve that evidence gap instead of treating availability as adoption.

Longer-term questions remain open: which local intelligence becomes uniquely valuable through maintenance rather than generic research; which outside builders and institutions will compose or contribute to it; which organization-side reliability or capability earns voluntary payment; what governance real dependency requires; and what direct evidence could establish more people remaining and building in Buffalo without claiming regional causality from activity alone.

### 2026-08-30–31 authenticated-domain integrity repair

The inherited Projects implementation now has one enforced compatibility contract across shared schema, owner APIs, Project Markdown, CLI, and MCP. The shared schema owns Project input and output validation; the repository under `apps/web/src/projects` owns Firestore hydration, path identity, storage-home resolution, and readable-Project resolution. Writes reject unknown fields, invalid domain values, and unsafe URLs before persistence; required stored dates are never fabricated; invalid core Project or WorkEntry records are quarantined; and server-only share credentials do not cross the owner adapter contract. WorkEntry is the only live work ledger. The parallel Raw Work Event runtime is retired; its retained documents remain covered only by deletion and retention work.

Project permission transitions are atomic. Acceptance, decline, revoke, and expiry all recheck and change invite state inside Firestore transactions; permission grants and invite consumption commit together, and concurrency tests establish one-winner behavior. Authenticated Project history now authorizes once and reads the storage owner, co-owner, and collaborator partitions through one bounded model. A participant sees their own private entries plus entries another participant deliberately marked public; Project membership alone never shares private work.

Builder hydration, privacy, link-token, and handle transitions now have one server-owned boundary. `apps/web/src/domain` owns canonical hydration, privacy, URL safety, and account status; `builderIdentityService` owns atomic creation and handle-index changes; and `builderAccountLifecycleService` owns suspension, reactivation, and soft deletion. The compatibility Builder route and dedicated privacy and handle routes delegate to those owners, including invite-join creation. Browser identity is Builder-owned; `users/{uid}` is no longer a client profile copy and remains only as a server-side provider-subject binding where needed. Legacy user records and missing handle-index rows were retained and still participate in collision fallback; ambiguous legacy collisions fail closed. No backfill or deletion has occurred.

Account deletion now begins with a durable server-owned operation outside the Builder tree, marks the Builder as deleting, and can resume after partial cleanup without recreating identity. It refuses deletion while the account remains storage owner of a co-owned Project, removes memberships without deleting another owner's Project, deletes Auth only after account-owned data is gone, and removes retry authority only at terminal completion. This is verified local behavior, not evidence that a production deletion has completed successfully.

Vouch issuance, bearer-token state, redemption, and revocation now form one reciprocal transactional aggregate under `vouchService`. A pending Vouch and its token are created together; redeem and revoke recheck both sides; malformed stored pairs fail closed; and public counts distinguish a real zero from an unavailable read. Vouch remains inherited compatibility, not a promoted company-level object.

Public Project output is an explicit, fail-closed Projection DTO. It accepts only public or link-authorized Projects, allowlists fields, rejects private Projects at serialization, and has sentinel tests proving that future private fields do not inherit into browser or discovery responses. Organization Discovery no longer owns canonical writes or a ranking index: its published compatibility endpoint reads current owner consent and current public projections on demand. Generic Opportunity and Target code, APIs, corpus, and adapter verbs are removed; automated architecture checks prevent that universal schema and `/api/targets` from returning, prevent retired product data planes from returning accidentally, and keep `@buffalo/core` free of infrastructure and ambient I/O dependencies. Unused speculative repository/service ports were removed from core.

The hosted MCP adapter now owns credentialed transport through one same-origin, redirect-refusing fetch boundary; model-visible tool inputs cannot choose the origin or credential. The CLI work-session marker advances only through the contiguous prefix of writes that the server accepted, so a partial failure remains retryable rather than being recorded as complete.

These repairs make the current inherited account and Projects model internally coherent without claiming the intended accountless model has shipped. Projects still live under legacy Builder storage, a durable separately persisted Projection has not replaced visibility fields, and broad credentials, retained legacy records, production rule and index deployment, and production-data repair still need explicit operational or retention decisions. Those boundaries are not papered over by the local compatibility contract.

## Boundaries

Everything Buffalo Projects provides to an individual person should be free. Organization-side collaboration or delivery may eventually be paid, but that is unproved and cannot buy access to people, private Projects, individual searches, hidden ranking, or authority over someone else's work.

The person keeps authority over their work and consequential choices. Sources keep authority over their facts and source-owned actions. Private work remains private unless its owner deliberately shares it. Reachable production, the repository, and source records each establish different claims; none alone establishes demand, outcomes, or impact.

Do not turn Buffalo Projects' native nouns into matching navigation tabs or claim canonical Intelligence, adopted Infrastructure, increased Capacity, or durable Advantage as current fact. Experiments still need repeated real use before they earn a permanent surface or abstraction. Keep public language and navigation narrower than the internal company model.
