import { publicPage as aboutPage } from "../(public)/about/publicPage";
import { citationKitPublicPage } from "../(public)/data/jobs/cite/publicPage";
import { dataPublicPage as dataPageFactory } from "../(public)/data/jobs/publicPage";
import { BUILDER_TOOLS } from "../(public)/developers/content";
import { publicPage as developersPage } from "../(public)/developers/publicPage";
import { fundingPublicPages } from "../(public)/funding/publicPage";
import { guidePublicPages } from "../(public)/guides/publicPages";
import { publicPage as methodologyPage } from "../(public)/methodology/jobs-and-events/publicPage";
import { publicPage as releasesPage } from "../(public)/releases/publicPage";
import { reportDiscoveryPages } from "../(public)/reports/publicPages";
import { publicPage as tuesdaysPage } from "../(public)/tuesdays/publicPage";
import { PUBLIC_MCP_TOOLS } from "../mcp/serverCard";

import { feedLinksMarkdown } from "@/composition/publicFeeds";
import { mapIndexPage } from "@/composition/publicMapPages";
import { PUBLIC_SCHEMA_URLS } from "@/composition/publicSchemas";
import { eventIndexPage } from "@/events/publicPages";
import { PUBLIC_JOBS_MACHINE_STATUS } from "@/jobs/publicMetadata";
import { jobIndexPage } from "@/jobs/publicPages";
import { PUBLIC_SITE_URL, llmsPageLinks } from "@/lib/publicPages";
import {
  SITE_CONTACT_EMAIL,
  SITE_DISAMBIGUATION,
  SITE_STATEMENT,
} from "@/lib/siteIdentity";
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
- Price: free for every individual. Jobs, events, organizations, funding, the jobs data and the JSON APIs need no account; the MCP server needs a free one.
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
const llmsText = (facts: string) => `# Buffalo Projects

> ${SITE_STATEMENT} It is a public-benefit initiative that keeps releasing useful technology for the region. Its current public releases are Jobs, Events, Funding and source-backed Organization pages; signed-in people keep private Projects. Public discovery is free and does not require an account.

${facts}

Everything Buffalo Projects provides to an individual is free. Each person keeps control of their work, identity, relationships, and consequential choices. For builders it is a private connector: they sign in with GitHub, their public repositories come in already read, and only they see their Projects. A Project leaves only by a link its owner sends and can turn off. Nothing about a builder is public. This does not provide autonomous work execution or open-ended project support.

Published jobs and events have Buffalo Projects detail URLs for discovery. ${PUBLIC_JOBS_MACHINE_STATUS} The credited employer or event organizer remains final authority, missing facts stay unknown, and external events are not Buffalo Projects programming. Organization pages and the Organization API compile published Jobs and Events as source-backed views; they do not imply a partnership, customer relationship, endorsement, legal verification, or authority over the credited source.

Tuesday nights: startup people and business leaders meet in person every Tuesday, 6–9 pm, at 469 Franklin Makerspace in Buffalo. 469 Franklin is independently operated; Buffalo Projects does not own or run it. Free; no registration is needed to attend. The interest form only sends updates; it does not create a membership, application, selection decision, or confirmed seat. Buffalo Projects claims no attendance, usefulness, return, or community outcome.

Do not infer dates, schedules, selection criteria, room sizes, attendance, operator approval, membership, or outcomes when the relevant owner has not published them.

## Tuesday nights

${llmsPageLinks([tuesdaysPage])}

## Releases

${llmsPageLinks([releasesPage])}

## Jobs and events

${llmsPageLinks([developersPage])}
- [Jobs API](${SITE_URL}/api/jobs): Free JSON, no key. Filters, cursor pagination (limit up to 50), and a coverage block; parameters are documented at /developers.
- [Events API](${SITE_URL}/api/events): Free JSON, no key. Upcoming events soonest first, the same search and response as the MCP's search_events: q, topic, from, to, host, venue, type, newSince, limit up to 50, offset. Parameters are documented at /developers#events-api. Every published event as a calendar to subscribe to: ${SITE_URL}/events/calendar.ics.
${llmsPageLinks([jobIndexPage()])}
${llmsPageLinks(fundingPublicPages().slice(0, 1))}
${llmsPageLinks([eventIndexPage()])}
- [Report a wrong job listing](${SITE_URL}/api/jobs/reports): POST JSON {jobId, reason, note?} with no key; reason is closed, wrong-pay, wrong-location, wrong-date, not-real, or other. Returns 201 {"status":"received"}; 20 reports an hour per address.
- [Jobs source quality scorecard](${SITE_URL}/api/jobs/sources): JSON, per source: postings, share stating pay, work mode, employment type, and posted date, and the latest weekly accuracy audit or not-yet-audited. Corpus totals are also in /api/jobs coverage.quality.
${llmsPageLinks([methodologyPage])}
${llmsPageLinks([dataPageFactory(), citationKitPublicPage()])}
${llmsPageLinks(reportDiscoveryPages())}

## Projects

- [Projects](${SITE_URL}/projects): Say what you're building in a sentence, or paste a repository or site to see it read. Keep it by email or GitHub. A project's Stage (Idea, Building, Live, Used, Paid) is computed from what its repository or site wrote, never typed. Nothing about a builder is public: a project leaves only by a link its owner sends.
- [Builder MCP](${SITE_URL}/developers#builder-mcp): A builder's own agent signs in at ${AGENT_MCP_URL} and works on that builder's private Projects with ${BUILDER_TOOLS.length} tools: ${BUILDER_TOOLS.map((tool) => tool.name).join(", ")}. It starts the builder's projects (buffalo.start, each private, its repository's twelve weeks read right away), records what happened and links sources; Stage moves only on evidence a source shows (a linked repository's commits, a passing site check or deploy, a count of users, a live payment), never on what an agent writes. Not part of the public /mcp.

## Feeds and calendars

${feedLinksMarkdown("llms-txt")}

## Organizations

${llmsPageLinks([organizationIndexPage(), employersPage()])}

## Guides

${llmsPageLinks(guidePublicPages())}

## Machine access

- [MCP](${SITE_URL}/mcp): Streamable HTTP, mainly for a person's own projects and account, so every call needs a free Buffalo Projects account: an MCP client opens sign-in (OAuth 2.1 with PKCE) when it connects, or send an agent key from ${SITE_URL}/agents. Rate-limited. Beside the person's own buffalo.* tools, its ${PUBLIC_MCP_TOOLS.length} tools for jobs, events, organizations, funding and project checks: ${PUBLIC_MCP_TOOLS.join(", ")}. Every one of those reads, except report_job_issue, which files a report that a listing looks wrong for maintainers to review. It never returns grants, invitations, participant identities, meeting links, or unpublished fields.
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
- [Funding widget](${SITE_URL}/embed/funding): Open startup funding, soonest deadline first, as HTML any site may iframe (no script). ?rows= up to 30, ?via=<site> to be credited.
- [Events widget](${SITE_URL}/embed/events?topic=startups): Upcoming events for one topic (default startups, or all) as HTML any site may iframe. Same ?rows= and ?via=.
- [Embed client loader](${SITE_URL}/embed/client.js): Read-only Organization embeds at /embed/organizations/{id} require a server-owned configuration with exact HTTPS origins; none is provisioned by default.
`;

export async function GET() {
  const today = todayIso();
  const counts = await readPublicCounts();
  return new Response(llmsText(factSheet(counts, today)), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=3600, must-revalidate",
    },
  });
}
