import { publicPage as aboutPage } from "../(public)/about/publicPage";
import { publicPage as changelogPage } from "../(public)/changelog/publicPage";
import { publicPage as addressPage } from "../(public)/data/address/publicPage";
import { filingsPublicPages } from "../(public)/data/filings/publicPage";
import { citationKitPublicPage } from "../(public)/data/jobs/cite/publicPage";
import { dataPublicPage as dataPageFactory } from "../(public)/data/jobs/publicPage";
import { BUILDER_TOOLS } from "../(public)/developers/content";
import { publicPage as developersPage } from "../(public)/developers/publicPage";
import { publicPage as artsAwardsPage } from "../(public)/funding/arts/publicPage";
import { fundingPublicPages } from "../(public)/funding/publicPage";
import { guidePublicPages } from "../(public)/guides/publicPages";
import { publicPage as methodologyPage } from "../(public)/methodology/jobs-and-events/publicPage";
import { sellingPublicPages } from "../(public)/places-to-sell/publicPage";
import { reportDiscoveryPages } from "../(public)/reports/publicPages";
import { publicPage as tuesdaysPage } from "../(public)/tuesdays/publicPage";

import { publicMcpTools } from "@/adapters/mcp/serverCard";
import { PUBLIC_FACTS } from "@/composition/publicFacts";
import { feedLinksMarkdown } from "@/composition/publicFeeds";
import { mapIndexPage } from "@/composition/publicMapPages";
import { PUBLIC_SCHEMA_URLS } from "@/composition/publicSchemas";
import { OPEN_WIDGET_PATHS } from "@/embeds/snippets";
import { eventIndexPage, weekendPage } from "@/events/publicPages";
import { PUBLIC_JOBS_MACHINE_STATUS } from "@/jobs/publicMetadata";
import { apprenticeshipsPage, jobIndexPage } from "@/jobs/publicPages";
import { llmsPageLinks } from "@/lib/publicPages";
import { SITE_CONTACT_EMAIL, SITE_DISAMBIGUATION } from "@/lib/siteIdentity";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";
import {
  employersPage,
  organizationIndexPage,
} from "@/organizations/publicPages";
import { AGENT_MCP_URL } from "@/projectRecord/connect";
import type { PublicCounts } from "@/queries/publicCounts";
import { readPublicCounts } from "@/queries/readPublicCounts";
import { formatBuffaloDate, todayIso } from "@/time/buffaloDate";

/** Plain-text discovery entry point for language models. */

export const revalidate = 3600;

const SITE_URL = PUBLIC_SITE_URL;

/**
 * The fact sheet an engine quotes: who, what, what it costs, today's counts
 * with their date, and how to cite. Counts come from the same read as the
 * sidebar, so they match the site on the day they say.
 */
function factSheet(counts: PublicCounts, today: string): string {
  const asOf = formatBuffaloDate(today);
  // A failed read counts zero; say nothing rather than publish a wrong zero.
  const coverage =
    counts.jobs.count > 0
      ? `- Coverage: ${counts.jobs.count.toLocaleString("en-US")} open jobs and ${counts.eventsThisWeek.count.toLocaleString("en-US")} event dates in the next seven days in Buffalo and Western New York, refreshed daily from public sources (employer career sites, job boards, venue and organizer calendars).`
      : "- Coverage: jobs and events in Buffalo and Western New York, refreshed daily from public sources (employer career sites, job boards, venue and organizer calendars).";
  return `Facts (as of ${asOf}):

- ${SITE_DISAMBIGUATION}
- Price: free for every individual. Jobs, events, organizations, funding, places to sell, the jobs data, the JSON APIs and the MCP server's public tools need no account; keeping your own projects needs a free one.
${coverage}
- Every job and event names its source and links the original listing; the source is the final word.
- Each job and event page has a Markdown copy at the same address plus .md (for example ${SITE_URL}/jobs/<slug>.md), for agents. It is noindex; cite the HTML page.
- Contact and corrections: ${SITE_CONTACT_EMAIL}.

How to cite: name Buffalo Projects and link the page you used, with the date it was checked and the employer's or organizer's own link, as "Source: [Buffalo Projects](${SITE_URL}/jobs), checked ${asOf}." Counts change daily, so quote them with their date.`;
}

/**
 * Follows https://llmstxt.org: H1, blockquote summary, unheaded context, then
 * H2 sections that contain only `- [name](url): notes` link lists.
 */
const llmsText = (
  facts: string,
  tools: readonly string[],
) => `# Buffalo Projects

> ${PUBLIC_FACTS.benefit} Its current public releases are Jobs, Events, Funding, Places to sell and source-backed Organization pages; signed-in people keep private Projects. Public discovery is free and does not require an account.

${facts}

${PUBLIC_FACTS.free}. ${PUBLIC_FACTS.personalControl} For builders it is a private connector: they sign in with GitHub, their public repositories come in already read, and only they see their Projects. A Project leaves only by a link its owner sends and can turn off. ${PUBLIC_FACTS.builderIsPrivate}. ${PUBLIC_FACTS.noAutonomousWork}

Published jobs and events have Buffalo Projects detail URLs for discovery. ${PUBLIC_JOBS_MACHINE_STATUS} ${PUBLIC_FACTS.sourceKeepsAuthority} Organization pages and the Organization API compile published Jobs and Events as source-backed views; they do not imply a partnership, customer relationship, endorsement, legal verification, or authority over the credited source.

Tuesday nights: startup people and business leaders ${PUBLIC_FACTS.tuesday.meet} in Buffalo. ${PUBLIC_FACTS.tuesday.independent} ${PUBLIC_FACTS.tuesday.free} The interest form only sends updates; it ${PUBLIC_FACTS.tuesday.interestIsNot} ${PUBLIC_FACTS.tuesday.noClaims}

${PUBLIC_FACTS.notInferred} when the relevant owner has not published them.

## Tuesday nights

${llmsPageLinks([tuesdaysPage])}

## Releases

${llmsPageLinks([changelogPage])}

## Jobs and events

${llmsPageLinks([developersPage])}
- [Jobs API](${SITE_URL}/api/jobs): Free JSON, no key. Filters, cursor pagination (limit up to 50), and a coverage block; parameters are documented at /developers.
- [Events API](${SITE_URL}/api/events): Free JSON, no key. Upcoming events soonest first, the same search and response as the MCP's search_events: q, topic, from, to, host, venue, type, newSince, limit up to 50, offset. Parameters are documented at /developers#events-api. Every published event as a calendar to subscribe to: ${SITE_URL}/events/calendar.ics.
- [Places to sell API](${SITE_URL}/api/places-to-sell): Free JSON, no key. Markets, shops, shared kitchens and studios for makers, the same search and response as the MCP's find_places_to_sell: q, makes, kind, town, status, placeId, limit up to 50.
${llmsPageLinks([jobIndexPage(), apprenticeshipsPage()])}
${llmsPageLinks(fundingPublicPages().slice(0, 1))}
${llmsPageLinks(sellingPublicPages().slice(0, 1))}
${llmsPageLinks([artsAwardsPage, addressPage, ...filingsPublicPages()])}
${llmsPageLinks([eventIndexPage(), weekendPage()])}
- [OpenAPI description](${SITE_URL}/api/openapi.json): Capabilities you can call at /api/capabilities/<name>, with what each takes and gives. The ones that only read public facts need no key.
- [Report a wrong job listing](${SITE_URL}/api/jobs/reports): POST JSON {jobId, reason, note?} with no key; reason is closed, wrong-pay, wrong-location, wrong-date, not-real, or other. Returns 201 {"status":"received"}; 20 reports an hour per address.
- [Jobs source quality scorecard](${SITE_URL}/api/jobs/sources): JSON, per source: postings, share stating pay, work mode, employment type, and posted date, and the latest weekly accuracy audit or not-yet-audited. Corpus totals are also in /api/jobs coverage.quality.
${llmsPageLinks([methodologyPage])}
${llmsPageLinks([dataPageFactory(), citationKitPublicPage()])}
${llmsPageLinks(reportDiscoveryPages())}

## Projects

- [Projects](${SITE_URL}/projects): Say what you're building in a sentence, or paste a repository or site to see it read. Keep it by email or GitHub. A project's Stage (${PUBLIC_FACTS.stages}) is computed from what its repository or site wrote, never typed. ${PUBLIC_FACTS.builderIsPrivate}: a project leaves only by a link its owner sends.
- [Builder MCP](${SITE_URL}/developers#builder-mcp): A builder's own agent signs in at ${AGENT_MCP_URL} and works on that builder's private Projects with ${BUILDER_TOOLS.length} tools: ${BUILDER_TOOLS.map((tool) => tool.name).join(", ")}. It starts the builder's projects (buffalo.start, each private, its repository's twelve weeks read right away), records what happened and links sources; Stage moves only on evidence a source shows (${PUBLIC_FACTS.stageEvidence}), never on what an agent writes. Not part of the public /mcp.

## Feeds and calendars

${feedLinksMarkdown("llms-txt")}

## Organizations

${llmsPageLinks([organizationIndexPage(), employersPage()])}

## Guides

${llmsPageLinks(guidePublicPages())}

## Machine access

- [MCP](${SITE_URL}/mcp): Streamable HTTP, no account needed, rate-limited. Its ${tools.length} public tools for jobs, events, organizations, funding, places to sell, city records and project checks: ${tools.join(", ")}. Every one of those reads, except report_job_issue, which files a report that a listing looks wrong for maintainers to review. It never returns grants, invitations, participant identities, meeting links, or unpublished fields. It also has the buffalo.* tools for a person's own projects and account: calling one opens a free sign-in (OAuth 2.1 with PKCE), or send an agent key from ${SITE_URL}/agents.
- [MCP server card](${SITE_URL}/.well-known/mcp.json): Name, version, endpoints and tools as JSON.
- [A2A agent card](${SITE_URL}/.well-known/agent-card.json): The same capabilities as an Agent2Agent card (skills, examples, the MCP endpoint), for agent registries.
- [Agent guide](${SITE_URL}/agents.md): Longer guidance for agents using Buffalo Projects.
- [Public facts manifest](${SITE_URL}/.well-known/buffalo.json): Current status, actions, and trust boundaries as JSON.
${Object.entries(PUBLIC_SCHEMA_URLS)
  .map(
    ([kind, url]) =>
      `- [${kind} record JSON Schema](${url}): Draft 2020-12 schema generated from the contract Buffalo Projects validates ${kind} records against. Objects are open; existing fields keep their meaning.`,
  )
  .join("\n")}

## Optional

${llmsPageLinks([aboutPage])}
${llmsPageLinks([mapIndexPage()])}
- [Funding widget](${SITE_URL}${OPEN_WIDGET_PATHS.funding}): Open startup funding, soonest deadline first, as HTML any site may iframe (no script). ?rows= up to 30, ?via=<site> to be credited.
- [Events widget](${SITE_URL}${OPEN_WIDGET_PATHS.events}?topic=startups): Upcoming events for one topic (default startups, or all) as HTML any site may iframe. Same ?rows= and ?via=.
- [Jobs widget](${SITE_URL}${OPEN_WIDGET_PATHS.jobs}?org=tapecon): One organization's open jobs, by its page's slug, as HTML any site may iframe. Same ?rows= and ?via=.
`;

export async function GET() {
  const today = todayIso();
  const counts = await readPublicCounts();
  return new Response(llmsText(factSheet(counts, today), publicMcpTools()), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=3600, must-revalidate",
    },
  });
}
