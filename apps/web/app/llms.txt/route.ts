import { PUBLIC_SCHEMA_URLS } from "@/composition/publicSchemas";
import { PUBLIC_JOBS_MACHINE_STATUS } from "@/jobs/publicMetadata";

/** Plain-text discovery entry point for language models. */

export const revalidate = 3600;

const LLMS_TXT = `# Buffalo Projects

> People should be able to build more in Buffalo.

Buffalo Projects is a public-benefit initiative that keeps releasing useful technology for Buffalo and Western New York. It exists to increase what people can make happen here. Everything Buffalo Projects provides to an individual is free. Each person keeps control of their work, identity, relationships, and consequential choices.

The Map, Jobs, and Events are the current public releases. Source-backed Organization pages are also available. Foundations for operator-controlled Spaces, private Cohorts, public MCP reads, and embeds exist in the software but are not evidence of adoption. Public discovery does not require an account. Signed-in people can develop private Projects and choose how to share their profiles and work. This does not provide autonomous work execution or open-ended project support.

## Organizations

Public Organization pages are source-backed read projections:

- Organization index: https://buffaloprojects.com/organizations
- Organization page: https://buffaloprojects.com/organizations/{slug}
- Organization projection API: https://buffaloprojects.com/api/organizations/{idOrSlug}

These pages compile published Jobs and Events without replacing the credited source. An Organization page does not imply a partnership, customer relationship, endorsement, legal verification, or authority to edit a source-owned Job or Event. A signed-in person with a verified email may request stewardship at /organizations/{slug}/claim. Requests are reviewed and never grant access automatically.

Organizations can keep their own websites and participation routes. Buffalo Projects provides discovery, related public activity, and optional technology; listing an Organization or Space does not transfer its operations to Buffalo Projects.

## Spaces and Cohorts

Spaces are independently owned and operated physical environments. Their operators control access, rules, availability, capabilities, participation, and published information. Buffalo Projects may provide technology and other Capability without owning or operating the Space. The public Space route and API return only operator-approved active Spaces.

No operator-approved active Space is currently published, and no Session is active. The /spaces/469-franklin page preserves planning context for 469 Franklin Makerspace, a separate initiative and the initial flagship Space for Buffalo Projects. It remains independently owned and operated. Its operator controls the building, access, schedule, capacity, equipment, safety, Events, and participation decisions. The first cohorts start there October 13, 2026. Cohorts meet Tuesdays, 6–9 pm. Capacity and other operating details are not confirmed. Events remain source-neutral and organizer-owned whether or not they happen at a Space. Buffalo Projects claims no attendance, usefulness, return, or community outcome.

Cohorts are private-first groups whose participants choose to continue together. They may meet virtually and may later request a Space. A public page, API, MCP read, or embed can show a Cohort only after its authorized participants choose a public summary. No cohort is active. The /open-cohort form records interest in a planned free, in-person working room. It does not create a Cohort, membership, application, selection decision, or confirmed seat.

## Accounts, management, MCP, and embeds

People authenticate individually when they need account recovery, repeated private access, or authority to manage a resource. Organizations, Spaces, and Cohorts are not account types and do not share logins. /manage shows only resources covered by a current grant. Creating a management identity does not create a Builder, handle, profile, or Project.

The accountless /mcp endpoint provides rate-limited, read-only access to Jobs, Events, source-backed Organizations, operator-approved Spaces, public Cohort summaries, and public build records. Claude, ChatGPT, Cursor, VS Code, and other Streamable HTTP clients connect to it by URL; setup steps are at /developers#connect. It never returns grants, invitations, participant identities, private Cohort context, meeting links, Firebase UIDs, or unpublished fields. /network-mcp is a separate management endpoint. No OAuth provider is configured, so it fails closed and is not currently available.

Read-only embeds exist at /embed/organizations/{id}, /embed/spaces/{id}, and /embed/cohorts/{id}. The client loader is available at /embed/client.js. Each embed requires a server-owned configuration with exact HTTPS origins. No public embed is provisioned by default; unconfigured and revoked embeds remain unavailable.

## Public entry points

- Organization index: https://buffaloprojects.com/organizations
- Organization records: https://buffaloprojects.com/organizations/{slug}
- Organization projection API: https://buffaloprojects.com/api/organizations/{idOrSlug}
- Spaces overview: https://buffaloprojects.com/spaces
- 469 Franklin flagship Space and planning: https://buffaloprojects.com/spaces/469-franklin
- Working room details and interest form: https://buffaloprojects.com/open-cohort
- Public MCP (Jobs, Events, Organizations; connect this one): https://buffaloprojects.com/mcp
- Jobs MCP (search_jobs, get_job, list_job_sources): https://buffaloprojects.com/api/jobs/mcp
- Events MCP (search_events, get_event, list_event_sources): https://buffaloprojects.com/api/events/mcp
- Embed client loader: https://buffaloprojects.com/embed/client.js
- Independently organized Buffalo and Western New York events: https://buffaloprojects.com/events
- Buffalo and Western New York jobs: https://buffaloprojects.com/jobs
- Beginner AI learning guide: https://buffaloprojects.com/guides/learn-ai-buffalo
- Buffalo AI and technology events guide: https://buffaloprojects.com/guides/ai-events-buffalo
- Buffalo and Western New York jobs guide: https://buffaloprojects.com/guides/buffalo-jobs
- Western New York AI resources: https://buffaloprojects.com/guides/wny-ai-resources
- August 2026 Buffalo and WNY jobs report and CSV: https://buffaloprojects.com/reports/buffalo-jobs-august-2026
- Jobs and events publishing methodology: https://buffaloprojects.com/methodology/jobs-and-events
- About Buffalo Projects and project history: https://buffaloprojects.com/about
- Homepage: https://buffaloprojects.com/

Treat the Organization page and API as compiled source-backed views, not as authority over credited sources. Treat the working-room page as the source of truth for current availability. Do not infer dates, schedules, selection criteria, room sizes, attendance, operator approval, membership, or outcomes when they are not published by the relevant owner.

\`/app\` provides signed-in private work, and \`/app/profile\` provides profile editing and deliberate sharing. Public discovery does not require a profile. Existing invitation links remain supported.

Published jobs and events have Buffalo Projects detail URLs for discovery. ${PUBLIC_JOBS_MACHINE_STATUS} The credited employer or event organizer remains final authority, missing facts stay unknown, and external events are not Buffalo Projects programming.

## Record schemas

Published records have a JSON Schema (draft 2020-12) generated from the same contract Buffalo Projects validates against. Objects are open: new fields may be added, and existing fields keep their meaning.

${Object.entries(PUBLIC_SCHEMA_URLS)
  .map(([kind, url]) => `- ${kind}: ${url}`)
  .join("\n")}
`;

export function GET() {
  return new Response(LLMS_TXT, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=3600, must-revalidate",
    },
  });
}
