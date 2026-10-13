# Codebase map

Baseline inspected: `30e5b08d249adb7bfb0fa409e531c5cf5bf47842`, September 21, 2026. This is a source map, not a production certification.

## Domain ownership

| Area | Owning code | Boundary |
| --- | --- | --- |
| Jobs | `apps/web/src/jobs`, `src/services/jobSearchService.ts` | Collect and validate source-backed openings; employers own applications |
| Events | `apps/web/src/events`, `src/data/buffalo-events.*` | Reviewed event records, explicit occurrences and source attribution |
| Organizations | `apps/web/src/organizations`, `packages/schema/src/organization.ts` | Canonical identity, stewardship, source relationships and publication |
| Spaces | `apps/web/src/spaces` | Operator-approved access, capability, publication and requests |
| Cohorts | `apps/web/src/cohorts` | Groups, sessions, invitations and permissioned participation |
| Projects and WorkEntries | `packages/schema/src/index.ts`, owner-authorized builder APIs | Work and evidence remain controlled by their owners |
| Project engagements | `apps/web/src/projectEngagements` | One Organization's two-sided, consented role in one Project (requester, host, user, attester) and its public credit; never transfers authority between Work and Organizations ([design](../design/project-organizations.md)) |
| Public composition | `apps/web/src/composition`, `src/map`, `app/mcp` | Read projections of authorized/public records, not a new canonical store |
| Shared capability contracts | `packages/module-contracts` and runtime packages | Describe module interfaces; a declared capability is not proof of a wired route |

## Data and publication

Jobs flow from configured collectors through normalization, validation, source-run accounting and a committed snapshot to public projections, API and MCP. The refresh workflow commits the snapshot before its deployment step. Those are separate failure boundaries.

Events are refreshed by `scripts/refresh-events.ts`: registered feeds and organizer pages are read, Jev (`src/services/jev.ts`) makes the typed relevance, dedupe and builder-fit decisions, and `events/pipeline.ts` resolves source, organization, place and explicit occurrence dates into the committed snapshot. The map, `/api/events/mcp` and `/mcp` all search it through `events/search.ts`; reads never re-fetch the organizer.

Keep `generatedAt`, source observation/review time, query time and deployment time distinct. A failed source request is not evidence that all its opportunities closed. Absence in a bounded or incomplete scan is not a deletion instruction.

Project and WorkEntry remain the work system. A weekly output, cohort contribution or exhibit should reference them rather than copying an independent project record. Ownership, visibility, dates and evidence are separate facts; a GitHub commit or attendance entry alone does not prove a delivered result.

## Agent interfaces

The existing public endpoint is `/mcp`. It composes public discovery and organization/Space/cohort projections. `app/mcp/publicServer.ts` composes it with the same Jobs and Events tool registrations served by `/api/jobs/mcp` and `/api/events/mcp`, plus public build and (flag-gated) intelligence reads. The previous `publicNetwork.ts` remains responsible for its publication-safe readers and resource templates.

`/api/jobs/mcp` remains the compatible Jobs-only endpoint. `/api/mcp` is the organization-key-gated Discovery service, not a public endpoint alias. `/network-mcp` has protected contracts but no configured OAuth adapter or default command service; it intentionally fails closed. Local builder MCP/CLI and the separate public job-application package have different authority and data boundaries. See [Public MCP](public-mcp.md).

## Cleanup completed by this change

The Jobs and Events registration code is reusable without changing either tool contract. Events have one engine and one MCP adapter. The public transport delegates composition instead of accumulating each domain's logic. Root onboarding and the documentation index now distinguish current code, operating decisions, proposed work and dated evidence.

No storage migration, dependency upgrade, root-navigation rewrite, blanket directory move, historical-artifact deletion or publication of the private monorepo is part of this change. Those are not prerequisites to working on the roadmap.

## Remaining structural work

Partner feeds, public asks, rolling enrollments and weekly output records need explicit publication/authorization contracts before new surfaces. Share behavior only after testing the shared case.

Treat `packages/schema/src/index.ts`, the public MCP factory, navigation, Firebase rules, dependency locks and release workflows as coordinated integration points. Independent domain branches can proceed around them.
