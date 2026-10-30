import { JOBS_EDITION_INDEX } from "@/data/reports/jobsEditionIndex";
import { PUBLIC_JOBS_MACHINE_STATUS } from "@/jobs/publicMetadata";

/**
 * Plain-markdown discovery entry point for agents.
 * Keep this limited to current public surfaces and published facts.
 */

export const revalidate = 3600;

const SITE_URL = "https://buffaloprojects.com";

const AGENTS_MD = `# Buffalo Projects

Buffalo Projects is a Buffalo, New York initiative, started in 2026, to help people build more in Western New York. It runs a free public map of jobs, events and organizations updated daily from the original sources, publishes open hiring data and a monthly jobs report, and hosts free weekly cohorts for people building projects. It is a public-benefit initiative that keeps releasing useful technology for the region. It exists to increase what people can make happen here. Everything Buffalo Projects provides to an individual is free. Each person keeps control of their work, identity, relationships, and consequential choices.

The Map, Jobs, and Events are the current public releases. Source-backed Organization pages are also available. Foundations for operator-controlled Spaces, private Cohorts, public MCP reads, and embeds exist in the software but are not evidence of adoption. Public discovery does not require an account. Signed-in people can develop private Projects and choose how to share their profiles and work. This does not provide autonomous work execution or open-ended project support.

## Organizations

Public Organization pages are source-backed read projections:

- Organization index: ${SITE_URL}/organizations
- Organization page: ${SITE_URL}/organizations/{slug}
- Organization projection API: ${SITE_URL}/api/organizations/{idOrSlug}

These pages compile published Jobs and Events without replacing the credited source. An Organization page does not imply a partnership, customer relationship, endorsement, legal verification, or authority to edit a source-owned Job or Event. A signed-in person with a verified email may request stewardship at /organizations/{slug}/claim. Requests are reviewed and never grant access automatically.

Organizations can keep their own websites and participation routes. Buffalo Projects provides discovery, related public activity, and optional technology; listing an Organization or Space does not transfer its operations to Buffalo Projects.

## Spaces and Cohorts

Spaces are independently owned and operated physical environments. Their operators control access, rules, availability, capabilities, participation, and published information. Buffalo Projects may provide technology and other Capability without owning or operating the Space. The public Space route and API return only operator-approved active Spaces.

No operator-approved active Space is currently published, and no Session is active. The /spaces/469-franklin page preserves planning context for 469 Franklin Makerspace, a separate initiative and the initial flagship Space for Buffalo Projects. It remains independently owned and operated. Its operator controls the building, access, schedule, capacity, equipment, safety, Events, and participation decisions. Free startup and business leader cohorts meet there every Tuesday, 6–9 pm; no registration is needed to attend. Events remain source-neutral and organizer-owned whether or not they happen at a Space. Buffalo Projects claims no attendance, usefulness, return, or community outcome.

Cohorts are private-first groups whose participants choose to continue together. They may meet virtually and may later request a Space. A public page, API, MCP read, or embed can show a Cohort only after its authorized participants choose a public summary. The weekly Tuesday cohorts at 469 Franklin are open to anyone, but no Cohort has published a public summary. The /open-cohort form records interest for updates about the free, in-person cohorts. It does not create a Cohort, membership, application, selection decision, or confirmed seat.

## Accounts, management, MCP, and embeds

People authenticate individually when they need account recovery, repeated private access, or authority to manage a resource. Organizations, Spaces, and Cohorts are not account types and do not share logins. /manage shows only resources covered by a current grant. Creating a management identity does not create a Builder, handle, profile, or Project.

The accountless /mcp endpoint provides rate-limited, read-only access to source-backed Organizations, operator-approved Spaces, and public Cohort summaries. It never returns grants, invitations, participant identities, private Cohort context, meeting links, Firebase UIDs, or unpublished fields. /network-mcp is a separate management endpoint. No OAuth provider is configured, so it fails closed and is not currently available.

Read-only embeds exist at /embed/organizations/{id}, /embed/spaces/{id}, and /embed/cohorts/{id}. The client loader is available at /embed/client.js. Each embed requires a server-owned configuration with exact HTTPS origins. No public embed is provisioned by default; unconfigured and revoked embeds remain unavailable.

## Public discovery

- Organization index: ${SITE_URL}/organizations
- Organization records: ${SITE_URL}/organizations/{slug}
- Organization projection API: ${SITE_URL}/api/organizations/{idOrSlug}
- Spaces overview: ${SITE_URL}/spaces
- 469 Franklin flagship Space and planning: ${SITE_URL}/spaces/469-franklin
- Working room details and interest form: ${SITE_URL}/open-cohort
- Buffalo and Western New York events: ${SITE_URL}/events
- Buffalo and Western New York jobs: ${SITE_URL}/jobs
- Public network MCP: ${SITE_URL}/mcp
- Embed client loader: ${SITE_URL}/embed/client.js
- Beginner AI learning guide: ${SITE_URL}/guides/learn-ai-buffalo
- Buffalo AI and technology events guide: ${SITE_URL}/guides/ai-events-buffalo
- Buffalo and Western New York jobs guide: ${SITE_URL}/guides/buffalo-jobs
- Western New York AI resources: ${SITE_URL}/guides/wny-ai-resources
- Newest monthly Buffalo and WNY jobs report and CSV: ${SITE_URL}/reports/buffalo-jobs
${[...JOBS_EDITION_INDEX]
  .reverse()
  .map(
    (edition) =>
      `- ${edition.monthLabel} Buffalo and WNY jobs report and CSV: ${SITE_URL}/reports/buffalo-jobs/${edition.edition}`,
  )
  .join("\n")}
- Jobs and events publishing methodology: ${SITE_URL}/methodology/jobs-and-events
- About Buffalo Projects and project history: ${SITE_URL}/about
- Homepage: ${SITE_URL}/

Treat the Organization page and API as compiled source-backed views, not as authority over credited sources. Treat the working-room page as the source of truth for current availability. Do not infer dates, schedules, selection criteria, room sizes, attendance, operator approval, membership, or outcomes when they are not published by the relevant owner.

The \`/app\` route provides signed-in private work, and \`/app/profile\` provides profile editing and deliberate sharing. Public discovery does not require a profile. Existing invitation links remain supported.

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
