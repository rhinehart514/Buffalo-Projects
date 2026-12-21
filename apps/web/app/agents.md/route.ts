import { publicPage as aboutPage } from "../(public)/about/publicPage";
import { fundingPublicPages } from "../(public)/funding/publicPage";
import { guidePublicPages } from "../(public)/guides/publicPages";
import { publicPage as methodologyPage } from "../(public)/methodology/jobs-and-events/publicPage";
import { publicPage as releasesPage } from "../(public)/releases/publicPage";
import { reportDiscoveryPages } from "../(public)/reports/publicPages";
import { publicPage as tuesdaysPage } from "../(public)/tuesdays/publicPage";
import { PUBLIC_MCP_TOOLS } from "../mcp/serverCard";

import {
  AGENT_SUBSCRIBE_PROMPTS,
  FEED_CREDIT,
  feedLinksMarkdown,
} from "@/composition/publicFeeds";
import { mapIndexPage } from "@/composition/publicMapPages";
import { eventIndexPage } from "@/events/publicPages";
import { PUBLIC_JOBS_MACHINE_STATUS } from "@/jobs/publicMetadata";
import { jobIndexPage } from "@/jobs/publicPages";
import { PUBLIC_SITE_URL, agentPageLinks } from "@/lib/publicPages";
import { SITE_STATEMENT } from "@/lib/siteIdentity";
import {
  employersPage,
  organizationIndexPage,
} from "@/organizations/publicPages";

/**
 * Plain-markdown discovery entry point for agents.
 * Keep this limited to current public surfaces and published facts.
 */

export const revalidate = 3600;

const SITE_URL = PUBLIC_SITE_URL;

const AGENTS_MD = `# Buffalo Projects

${SITE_STATEMENT} It is a public-benefit initiative that keeps releasing useful technology for the region. It exists to increase what people can make happen here. Everything Buffalo Projects provides to an individual is free. Each person keeps control of their work, identity, relationships, and consequential choices.

The Map, Jobs, and Events are the current public releases. Source-backed Organization pages are also available. Public MCP reads and Organization embeds exist in the software but are not evidence of adoption. Public discovery does not require an account. Signed-in builders keep private Projects at /projects and choose what to share, by a link they send. This does not provide autonomous work execution or open-ended project support.

## Organizations

Public Organization pages are source-backed read projections:

${agentPageLinks([organizationIndexPage(), employersPage()])}
- Organization page: ${SITE_URL}/organizations/{slug}
- Organization projection API: ${SITE_URL}/api/organizations/{idOrSlug}

These pages compile published Jobs and Events without replacing the credited source. An Organization page does not imply a partnership, customer relationship, endorsement, legal verification, or authority to edit a source-owned Job or Event. A signed-in person with a verified email may request stewardship at /organizations/{slug}/claim. Where the page says so, a verified email on the organization's own website domain is approved at once; every other request is reviewed by a person.

Organizations can keep their own websites and participation routes. Buffalo Projects provides discovery, related public activity, and optional technology; listing an Organization does not transfer its operations to Buffalo Projects.

## Tuesday nights

Startup people and business leaders meet in person every Tuesday, 6–9 pm, at 469 Franklin Makerspace in Buffalo. 469 Franklin is independently operated; Buffalo Projects does not own or run it. Its operator controls the building, access, schedule, capacity, equipment and safety. Free; no registration is needed to attend. The /tuesdays form records interest for updates. It does not create a membership, application, selection decision, or confirmed seat. Buffalo Projects claims no attendance, usefulness, return, or community outcome.

## Accounts, management, MCP, and embeds

People authenticate individually when they need account recovery, repeated private access, or authority to work on an Organization's record. Organizations are not account types and do not share logins. People an Organization grants access work its record on its own page, /organizations/{slug}, where they see it. Creating that account does not create a handle, profile, or Project.

The /mcp endpoint (Streamable HTTP) is mainly for a person's own projects and account, and every call needs a free Buffalo Projects account: an MCP client opens sign-in (OAuth 2.1 with PKCE) when it connects, or a client sends an agent key from ${SITE_URL}/agents. It is rate-limited, and beside the person's own buffalo.* tools it serves jobs, events, organizations, funding and project checks. Every one of those reads except report_job_issue, which files a report that a listing looks wrong for maintainers to review and never changes the listing. Its ${PUBLIC_MCP_TOOLS.length} tools: ${PUBLIC_MCP_TOOLS.join(", ")}. Its name, version and tools are at ${SITE_URL}/.well-known/mcp.json. It never returns grants, invitations, participant identities, meeting links, Firebase UIDs, or unpublished fields.

Read-only Organization embeds exist at /embed/organizations/{id}. The client loader is available at /embed/client.js. Each embed requires a server-owned configuration with exact HTTPS origins. No public embed is provisioned by default; unconfigured and revoked embeds remain unavailable. Two widgets are open to any site with no configuration: ${SITE_URL}/embed/funding (open startup funding, soonest deadline first) and ${SITE_URL}/embed/events?topic=startups (upcoming events for one topic). Both are plain HTML for an iframe, run no script, show only what /funding and /events publish, and take ?rows= (up to 30) and ?via=<site>. Snippets: ${SITE_URL}/developers#widgets.

## Feeds and calendars

To keep a person current without visiting, read a feed on a schedule (or add a calendar once). ${FEED_CREDIT}

${feedLinksMarkdown("agents-md")}

Lines a person can hand their own agent:
${AGENT_SUBSCRIBE_PROMPTS.map((prompt) => `- "${prompt}"`).join("\n")}

## Public discovery

${agentPageLinks([organizationIndexPage(), employersPage()])}
- Organization records: ${SITE_URL}/organizations/{slug}
- Organization projection API: ${SITE_URL}/api/organizations/{idOrSlug}
${agentPageLinks([tuesdaysPage])}
${agentPageLinks([releasesPage])}
${agentPageLinks([eventIndexPage()])}
${agentPageLinks([jobIndexPage()])}
${agentPageLinks(fundingPublicPages().slice(0, 1))}
- Markdown copy of any job or event page: add .md to its address (${SITE_URL}/jobs/{slug}.md, ${SITE_URL}/events/{id}.md). Noindex; cite the HTML page.
- Public MCP: ${SITE_URL}/mcp
- Your projects: ${SITE_URL}/projects
- Embed client loader: ${SITE_URL}/embed/client.js
${agentPageLinks([...guidePublicPages(), ...reportDiscoveryPages()])}
${agentPageLinks([methodologyPage])}
${agentPageLinks([aboutPage])}
${agentPageLinks([mapIndexPage()])}

Treat the Organization page and API as compiled source-backed views, not as authority over credited sources. Treat the Tuesday nights page as the source of truth for current schedule. Do not infer dates, schedules, selection criteria, room sizes, attendance, operator approval, membership, or outcomes when they are not published by the relevant owner.

\`/projects\` holds a signed-in builder's private Projects, and \`/app/settings\` holds the account and what is shared. Public discovery does not require a profile. Existing invitation links remain supported.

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
