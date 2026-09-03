import { PUBLIC_JOBS_MACHINE_STATUS } from "@/jobs/publicMetadata";

/**
 * Plain-markdown discovery entry point for agents.
 * Keep this limited to current public surfaces and published facts.
 */

export const revalidate = 3600;

const SITE_URL = "https://buffaloprojects.com";

const AGENTS_MD = `# Buffalo Projects

Buffalo Projects is a public-benefit initiative that keeps releasing useful technology for Buffalo and Western New York. It exists to increase what people can make happen here. Everything Buffalo Projects provides to an individual is free, and the person stays in charge of their work, identity, relationships, and consequential choices.

The Map, Jobs, and Events are the current public releases. The current release also includes a source-backed Organization read surface and the foundations for operator-controlled Spaces, private Cohorts, public MCP reads, and embeddable projections. The public site remains accountless for discovery. It does not accept arbitrary project work, prepare it, remember a person's history, or provide ongoing project support.

## Organizations

Public Organization pages are source-backed read projections:

- Organization page: ${SITE_URL}/organizations/{slug}
- Organization projection API: ${SITE_URL}/api/organizations/{idOrSlug}

They compile current published Jobs and Events and preserve the credited source's authority. An Organization page does not imply partnership, customer status, endorsement, legal verification, or authority to edit a source-owned Job or Event. Organization claim and verification are not a general public signup path.

## Spaces and Cohorts

Spaces are independently owned and operated physical environments. Their operators control access, rules, availability, capabilities, participation decisions, and their own information. Buffalo Projects may provide technology and other Capability without owning or running the Space. Only operator-approved active Space projections are returned by the modern public Space route and API.

No operator-approved active Space is currently published, and no Session is active. The /spaces/469-franklin page is compatibility planning context for 469 Franklin Makerspace, a separate initiative. Its operator controls how the place runs; Buffalo Projects does not own the building or speak for its access, schedule, capacity, equipment, safety, Events, or decisions. The date, evening, capacity, and operating details of the planned working room are not confirmed. Events remain source-neutral and organizer-owned whether or not they happen at a Space. No attendance, usefulness, return, or community outcome is claimed.

Cohorts are private-first groups that intentionally continue together. They may begin or remain virtual and may request an operator-approved Space later. Only a Cohort that deliberately chooses public-summary visibility can appear in a public page, API, MCP read, or embed. No cohort is active. The /open-cohort form is separate interest consent for a planned free, in-person working room; it does not create a Cohort, membership, application, selection decision, or confirmed seat.

## Accounts, management, MCP, and embeds

People authenticate individually only when they need recovery, repeated private access, or management authority. An Organization, Space, or Cohort is not an account type and never shares a login. /manage is an authenticated workspace for resources for which the subject has a current grant; it is not the public invitation, and a management identity does not create a Builder, handle, profile, or Project by itself.

The accountless /mcp endpoint provides rate-limited, read-only discovery and network reads for source-backed Organizations, operator-approved Spaces, and intentionally public Cohort summaries. It never returns grants, invitations, participant identity, private Cohort context, meeting links, Firebase UIDs, or unpublished fields. /network-mcp is a separate authenticated management endpoint; no OAuth provider is configured yet, so it fails closed and should not be presented as an available management channel.

Dedicated read-only embed routes exist at /embed/organizations/{id}, /embed/spaces/{id}, and /embed/cohorts/{id}, with a credential-free client loader at /embed/client.js. An embed requires a server-owned configuration and exact HTTPS allowed origins. No public embed is provisioned by default; an unconfigured or revoked embed is intentionally unavailable.

## Public discovery

- Organizations: ${SITE_URL}/organizations/{slug}
- Organization projection API: ${SITE_URL}/api/organizations/{idOrSlug}
- Spaces overview: ${SITE_URL}/spaces
- 469 Franklin planning page: ${SITE_URL}/spaces/469-franklin
- Working room details and interest form: ${SITE_URL}/open-cohort
- Buffalo and Western New York events: ${SITE_URL}/events
- Buffalo and Western New York jobs: ${SITE_URL}/jobs
- Public network MCP: ${SITE_URL}/mcp
- Embed client loader: ${SITE_URL}/embed/client.js
- Beginner AI learning guide: ${SITE_URL}/guides/learn-ai-buffalo
- Buffalo AI and technology events guide: ${SITE_URL}/guides/ai-events-buffalo
- Buffalo and Western New York jobs guide: ${SITE_URL}/guides/buffalo-jobs
- Western New York AI resources: ${SITE_URL}/guides/wny-ai-resources
- August 2026 Buffalo and WNY jobs report and CSV: ${SITE_URL}/reports/buffalo-jobs-august-2026
- Jobs and events publishing methodology: ${SITE_URL}/methodology/jobs-and-events
- About Buffalo Projects and project history: ${SITE_URL}/about
- Homepage: ${SITE_URL}/

Treat the Organization page and API as compiled source-backed views, not as authority over credited sources. Treat the working-room page as the source of truth for current availability. Do not infer dates, schedules, selection criteria, room sizes, attendance, operator approval, membership, or outcomes when they are not published by the relevant owner.

The \`/join\` and \`/app\` routes remain for existing invitations and signed-in accounts. Do not present them as the current public invitation.

Published jobs and events have Buffalo Projects detail URLs for discovery. ${PUBLIC_JOBS_MACHINE_STATUS} The credited employer or event organizer remains final authority, missing facts stay unknown, and external events are not Buffalo Projects programming.
`;

export function GET() {
  return new Response(AGENTS_MD, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=3600, must-revalidate",
    },
  });
}
