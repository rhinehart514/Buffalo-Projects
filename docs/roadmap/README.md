# Execution roadmap

Parent: [#43](https://github.com/rhinehart514/Buffalo-Projects/issues/43). Six existing project epics own the work. This document gives them code boundaries and integration order; it does not create six more projects.

## Project ownership and acceptance

| Epic | Owns | First complete result | Required evidence |
| --- | --- | --- | --- |
| [#44 City data](https://github.com/rhinehart514/Buffalo-Projects/issues/44) | Event acquisition, refresh and change history | One approved source refreshes into the existing event projection | Original observation times, cancellation/update handling, duplicate and partial-failure fixtures, reproducible refresh |
| [#45 Public protocol](https://github.com/rhinehart514/Buffalo-Projects/issues/45) | Public read composition, protocol contracts and client documentation | Existing `/mcp` serves Jobs, Events and current network reads together | Protocol tool list/calls, legacy Jobs compatibility, explicit source/freshness evidence, no private commands |
| [#46 Weekly production](https://github.com/rhinehart514/Buffalo-Projects/issues/46) | Weekly commitment, output evidence and open-source release path | One real team output is recorded and deliberately published | Existing Project/WorkEntry references, owner approval, usable artifact, no copied private data |
| [#47 Rolling participation](https://github.com/rhinehart514/Buffalo-Projects/issues/47) | Individual enrollment and continuity around existing projects | Two people with different start dates participate in one session | Independent week numbers, authorized sharing, withdrawal, preserved private work |
| [#48 Science fair](https://github.com/rhinehart514/Buffalo-Projects/issues/48) | Exhibit and visitor follow-up projections | One digital and one physical project become owner-approved exhibits | Source evidence, print/QR parity, no mandatory publicity, consentful follow-up |
| [#49 Intent and distribution](https://github.com/rhinehart514/Buffalo-Projects/issues/49) | Public asks, partner feeds and communication experiments | An approved ask travels to one authorized partner surface | Attribution, expiry/withdrawal behavior, narrowly scoped response, no private-channel ingestion |

[#50](https://github.com/rhinehart514/Buffalo-Projects/issues/50) is a release blocker, not another product bet: validated Jobs snapshots are committing, but the observed Vercel deployment rejects its credential.

## Work that can proceed now

**City data:** extend the existing Events engine (`scripts/refresh-events.ts`, `src/events/feeds.ts`, `src/events/pipeline.ts`) with reviewed sources and dedicated fixtures; do not add a second event pipeline. HTTP fetching requires bounded responses, URL/redirect safety, source rights and retained-data rules. Do not silently convert incomplete results into closures.

**Public protocol:** own `app/mcp/publicServer.ts`, domain tool registration and protocol tests. This branch implements the first Jobs/Event read slice. Keep old names and endpoints compatible. Capability listings must reflect reachable tools; protected writes remain unavailable until both verified OAuth and authorized command adapters exist.

**Production:** own a small production module and its projection tests. First settle qualifying output metadata and how it references existing work. No second project database. Open-source packaging and the fallback quality gate are part of this project, not a separate administration product.

**Participation:** own enrollment logic near `src/cohorts`, not a replacement of Cohort V2. Define a person's clock separately from shared meeting dates. No migration until old records, missing start dates, pauses, withdrawal and permissions have test cases.

The exhibit branch can design its projection against a fixture contract while production work is underway. Distribution can build a read-only feed from already-public records while the ask lifecycle is being resolved. Neither needs to wait for a chat decision.

## Shared edits and merge order

Name one owner per shared-contract patch. `packages/schema/src/index.ts`, public MCP composition, Firebase rules, navigation, package manifests/lockfiles and deployment workflows are integration points, not files every branch rewrites independently.

Merge sequence is contracts with compatibility tests, then domain behavior, then adapters/projections, then UI and release evidence. These can be stacked PRs rather than one giant rewrite. A project-sized outcome may have multiple PRs; a passing PR is not by itself a weekly shipment.

## October 13 target

Proposed internal targets, not external guarantees:

- September 21–27: public protocol first slice, approved Event-source fixture/collector, weekly-output contract, individual enrollment contract, deployment blocker resolved by an authorized maintainer.
- September 28–October 4: one refresh source end to end, one real ship/open record, mixed-start participant journey, first partner feed using explicit permission.
- October 5–12: end-to-end integration, event/source failure exercises, publication withdrawal tests, rendered entry flows and verified release metadata. Exhibit preparation should consume accumulated evidence, not start a new content-entry system.

The science fair, wider change intelligence and community experiments continue after kickoff. Every weekly team output must still be independently useful; building program infrastructure does not automatically count as delivering something to a user.

## Possibilities kept open

Conversation could mean object threads, temporary rooms, a public board, a Slack bridge or an independently maintained open-source chat base. Compare them against actual participation and moderation burden. Do not make a fork an implicit dependency of kickoff.

A personal agent, procurement expansion, manufacturing matching and licensed labor-market enrichment remain distinct possible extensions. They require explicit scopes, source access, operating economics and evidence. They are not smuggled into the six implementation epics as already-approved features.

The Project model and agent delegation ([spec](../design/project-model-and-agent-tasks.md), map [#159](https://github.com/rhinehart514/Buffalo-Projects/issues/159)) are scoped as an internal extension for Jacob, Marshall and Noah's own Projects. They serve [#46 Weekly production](https://github.com/rhinehart514/Buffalo-Projects/issues/46) as the team's factory: accepted agent work becomes the WorkEntries a weekly output references, and never counts as a shipment by itself. They stay behind `PROJECT_MODEL_BUILDER_IDS`. Opening them to Tuesday-night participants is a separate decision.

Earlier issues #33–40 preserve useful hosting, consent and open-source questions. This roadmap supersedes the assumption that the whole effort must converge to one small venue feature. It does not discard those boundaries or close unfinished work as completed.
