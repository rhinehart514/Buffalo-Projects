import { publicPage as aboutPage } from "../(public)/about/publicPage";
import { publicPage as changelogPage } from "../(public)/changelog/publicPage";
import { publicPage as addressPage } from "../(public)/data/address/publicPage";
import { filingsPublicPages } from "../(public)/data/filings/publicPage";
import { publicPage as artsAwardsPage } from "../(public)/funding/arts/publicPage";
import { fundingPublicPages } from "../(public)/funding/publicPage";
import { guidePublicPages } from "../(public)/guides/publicPages";
import { publicPage as methodologyPage } from "../(public)/methodology/jobs-and-events/publicPage";
import { sellingPublicPages } from "../(public)/places-to-sell/publicPage";
import { reportDiscoveryPages } from "../(public)/reports/publicPages";
import { publicPage as tuesdaysPage } from "../(public)/tuesdays/publicPage";

import { publicMcpTools } from "@/adapters/mcp/serverCard";
import { PUBLIC_FACTS } from "@/composition/publicFacts";
import {
  AGENT_SUBSCRIBE_PROMPTS,
  FEED_CREDIT,
  feedLinksMarkdown,
} from "@/composition/publicFeeds";
import { mapIndexPage } from "@/composition/publicMapPages";
import { OPEN_WIDGET_PATHS } from "@/embeds/snippets";
import { eventIndexPage, weekendPage } from "@/events/publicPages";
import { PUBLIC_JOBS_MACHINE_STATUS } from "@/jobs/publicMetadata";
import { jobIndexPage } from "@/jobs/publicPages";
import { agentPageLinks } from "@/lib/publicPages";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";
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

const agentsMd = (tools: readonly string[]) => `# Buffalo Projects

${PUBLIC_FACTS.benefit} It exists to increase what people can make happen here. ${PUBLIC_FACTS.free}. ${PUBLIC_FACTS.personalControl}

Jobs, Events, Funding, Places to sell and source-backed Organization pages are the current public releases. ${PUBLIC_FACTS.notAdoption} Public discovery does not require an account. Signed-in builders keep private Projects at /projects and choose what to share, by a link they send. ${PUBLIC_FACTS.noAutonomousWork}

## Organizations

Public Organization pages are source-backed read projections:

${agentPageLinks([organizationIndexPage(), employersPage()])}
- Organization page: ${SITE_URL}/organizations/{slug}
- Organization projection API: ${SITE_URL}/api/organizations/{idOrSlug}

These pages compile published Jobs and Events without replacing the credited source. An Organization page does not imply a partnership, customer relationship, endorsement, legal verification, or authority to edit a source-owned Job or Event. A signed-in person with a verified email may request stewardship at /organizations/{slug}/claim. Where the page says so, a verified email on the organization's own website domain is approved at once; every other request is reviewed by a person.

${PUBLIC_FACTS.organizationsKeepTheirs}

## Tuesday nights

Startup people and business leaders ${PUBLIC_FACTS.tuesday.meet} in Buffalo. ${PUBLIC_FACTS.tuesday.independent} Its operator controls the building, access, schedule, capacity, equipment and safety. ${PUBLIC_FACTS.tuesday.free} The /tuesdays form records interest for updates. It ${PUBLIC_FACTS.tuesday.interestIsNot} ${PUBLIC_FACTS.tuesday.noClaims}

## Accounts, management, MCP, and embeds

${PUBLIC_FACTS.signInWhen} Organizations are not account types and do not share logins. People an Organization grants access work its record on its own page, /organizations/{slug}, where they see it. Creating that account does not create a handle, profile, or Project.

The /mcp endpoint (Streamable HTTP) serves jobs, events, organizations, funding, places to sell, city records and project checks with no account, rate-limited. Beside them are the buffalo.* tools for a person's own projects and account: calling one without a sign-in answers 401, and an MCP client opens sign-in (OAuth 2.1 with PKCE, free) and retries, or a client sends an agent key from ${SITE_URL}/agents. Every public tool reads except report_job_issue, which files a report that a listing looks wrong for maintainers to review and never changes the listing. Its ${tools.length} public tools: ${tools.join(", ")}. Its name, version and tools are at ${SITE_URL}/.well-known/mcp.json. It never returns grants, invitations, participant identities, meeting links, Firebase UIDs, or unpublished fields.

Three widgets are open to any site: ${SITE_URL}${OPEN_WIDGET_PATHS.funding} (open startup funding, soonest deadline first), ${SITE_URL}${OPEN_WIDGET_PATHS.events}?topic=startups (upcoming events for one topic) and ${SITE_URL}${OPEN_WIDGET_PATHS.jobs}?org={slug} (one organization's open jobs). All are plain HTML for an iframe, run no script, show only what the site already publishes, and take ?rows= (up to 30) and ?via=<site>. Snippets: ${SITE_URL}/developers#widgets.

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
${agentPageLinks([changelogPage])}
${agentPageLinks([eventIndexPage(), weekendPage()])}
${agentPageLinks([jobIndexPage()])}
${agentPageLinks(fundingPublicPages().slice(0, 1))}
${agentPageLinks(sellingPublicPages().slice(0, 1))}
${agentPageLinks([artsAwardsPage, addressPage, ...filingsPublicPages()])}
- Markdown copy of any job or event page: add .md to its address (${SITE_URL}/jobs/{slug}.md, ${SITE_URL}/events/{id}.md). Noindex; cite the HTML page.
- Public MCP: ${SITE_URL}/mcp
- Your projects: ${SITE_URL}/projects
- Jobs widget: ${SITE_URL}${OPEN_WIDGET_PATHS.jobs}?org={slug}
${agentPageLinks([...guidePublicPages(), ...reportDiscoveryPages()])}
${agentPageLinks([methodologyPage])}
${agentPageLinks([aboutPage])}
${agentPageLinks([mapIndexPage()])}

Treat the Organization page and API as compiled source-backed views, not as authority over credited sources. Treat the Tuesday nights page as the source of truth for current schedule. ${PUBLIC_FACTS.notInferred} when they are not published by the relevant owner.

\`/projects\` holds a signed-in builder's private Projects, and \`/app/settings\` holds the account and what is shared. Public discovery does not require a profile. Existing invitation links remain supported.

Published jobs and events have Buffalo Projects detail URLs for discovery. ${PUBLIC_JOBS_MACHINE_STATUS} ${PUBLIC_FACTS.sourceKeepsAuthority}
`;

export function GET() {
  return new Response(agentsMd(publicMcpTools()), {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=3600, must-revalidate",
    },
  });
}
