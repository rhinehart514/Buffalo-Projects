import { publicPage as aboutPage } from "../(public)/about/publicPage";
import { fundingPublicPages } from "../(public)/funding/publicPage";
import { guidePublicPages } from "../(public)/guides/publicPages";
import { publicPage as methodologyPage } from "../(public)/methodology/jobs-and-events/publicPage";
import { reportDiscoveryPages } from "../(public)/reports/publicPages";
import { publicPage as tuesdaysPage } from "../(public)/tuesdays/publicPage";

import { mapIndexPage } from "@/composition/publicMapPages";
import { eventIndexPage } from "@/events/publicPages";
import { PUBLIC_JOBS_MACHINE_STATUS } from "@/jobs/publicMetadata";
import { jobIndexPage } from "@/jobs/publicPages";
import { PUBLIC_SITE_URL, agentPageLinks } from "@/lib/publicPages";
import { SITE_STATEMENT } from "@/lib/siteIdentity";
import { organizationIndexPage } from "@/organizations/publicPages";

/**
 * Plain-markdown discovery entry point for agents.
 * Keep this limited to current public surfaces and published facts.
 */

export const revalidate = 3600;

const SITE_URL = PUBLIC_SITE_URL;

const AGENTS_MD = `# Buffalo Projects

${SITE_STATEMENT} It is a public-benefit initiative that keeps releasing useful technology for the region. It exists to increase what people can make happen here. Everything Buffalo Projects provides to an individual is free. Each person keeps control of their work, identity, relationships, and consequential choices.

The Map, Jobs, and Events are the current public releases. Source-backed Organization pages are also available. Public MCP reads and Organization embeds exist in the software but are not evidence of adoption. Public discovery does not require an account. Signed-in people can develop private Projects and choose how to share their profiles and work. This does not provide autonomous work execution or open-ended project support.

## Organizations

Public Organization pages are source-backed read projections:

${agentPageLinks([organizationIndexPage()])}
- Organization page: ${SITE_URL}/organizations/{slug}
- Organization projection API: ${SITE_URL}/api/organizations/{idOrSlug}

These pages compile published Jobs and Events without replacing the credited source. An Organization page does not imply a partnership, customer relationship, endorsement, legal verification, or authority to edit a source-owned Job or Event. A signed-in person with a verified email may request stewardship at /organizations/{slug}/claim. Requests are reviewed and never grant access automatically.

Organizations can keep their own websites and participation routes. Buffalo Projects provides discovery, related public activity, and optional technology; listing an Organization does not transfer its operations to Buffalo Projects.

## Tuesday nights

Startup people and business leaders meet in person every Tuesday, 6–9 pm, at 469 Franklin Makerspace in Buffalo. 469 Franklin is independently operated; Buffalo Projects does not own or run it. Its operator controls the building, access, schedule, capacity, equipment and safety. Free; no registration is needed to attend. The /tuesdays form records interest for updates. It does not create a membership, application, selection decision, or confirmed seat. Buffalo Projects claims no attendance, usefulness, return, or community outcome.

## Accounts, management, MCP, and embeds

People authenticate individually when they need account recovery, repeated private access, or authority to work on an Organization's record. Organizations are not account types and do not share logins. An Organization's team at /app/team works its record through grants. Creating that account does not create a Builder, handle, profile, or Project.

The accountless /mcp endpoint provides rate-limited, read-only access to source-backed Organizations with their Jobs and Events (find_organizations, get_organization, list_organization_activity), alongside the Jobs, Events and Project tools. It never returns grants, invitations, participant identities, meeting links, Firebase UIDs, or unpublished fields. /network-mcp is a separate management endpoint. No OAuth provider is configured, so it fails closed and is not currently available.

Read-only Organization embeds exist at /embed/organizations/{id}. The client loader is available at /embed/client.js. Each embed requires a server-owned configuration with exact HTTPS origins. No public embed is provisioned by default; unconfigured and revoked embeds remain unavailable.

## Public discovery

${agentPageLinks([organizationIndexPage()])}
- Organization records: ${SITE_URL}/organizations/{slug}
- Organization projection API: ${SITE_URL}/api/organizations/{idOrSlug}
${agentPageLinks([tuesdaysPage])}
${agentPageLinks([eventIndexPage()])}
${agentPageLinks([jobIndexPage()])}
${agentPageLinks(fundingPublicPages().slice(0, 1))}
- Public network MCP: ${SITE_URL}/mcp
- Embed client loader: ${SITE_URL}/embed/client.js
${agentPageLinks([...guidePublicPages(), ...reportDiscoveryPages()])}
${agentPageLinks([methodologyPage])}
${agentPageLinks([aboutPage])}
${agentPageLinks([mapIndexPage()])}

Treat the Organization page and API as compiled source-backed views, not as authority over credited sources. Treat the Tuesday nights page as the source of truth for current schedule. Do not infer dates, schedules, selection criteria, room sizes, attendance, operator approval, membership, or outcomes when they are not published by the relevant owner.

The \`/app\` route provides signed-in private work, and \`/app/settings\` holds the account and what is shared. Public discovery does not require a profile. Existing invitation links remain supported.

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
