import { publicPage as aboutPage } from "../(public)/about/publicPage";
import { publicPage as checkPage } from "../(public)/check/publicPage";
import { cohortIndexPages } from "../(public)/cohorts/publicPages";
import { citationKitPublicPage } from "../(public)/data/jobs/cite/publicPage";
import { dataPublicPage as dataPageFactory } from "../(public)/data/jobs/publicPage";
import { publicPage as developersPage } from "../(public)/developers/publicPage";
import { fundingPublicPages } from "../(public)/funding/publicPage";
import { guidePublicPages } from "../(public)/guides/publicPages";
import { publicPage as methodologyPage } from "../(public)/methodology/jobs-and-events/publicPage";
import { reportDiscoveryPages } from "../(public)/reports/publicPages";
import { spaceDiscoveryPages } from "../(public)/spaces/publicPages";
import { publicPage as visionPage } from "../(public)/vision/publicPage";

import { mapIndexPage } from "@/composition/publicMapPages";
import { PUBLIC_SCHEMA_URLS } from "@/composition/publicSchemas";
import { eventIndexPage } from "@/events/publicPages";
import { PUBLIC_JOBS_MACHINE_STATUS } from "@/jobs/publicMetadata";
import { jobIndexPage } from "@/jobs/publicPages";
import { PUBLIC_SITE_URL, llmsPageLinks } from "@/lib/publicPages";
import { SITE_STATEMENT } from "@/lib/siteIdentity";
import { organizationIndexPage } from "@/organizations/publicPages";

/** Plain-text discovery entry point for language models. */

export const revalidate = 3600;

const SITE_URL = PUBLIC_SITE_URL;

/**
 * Follows https://llmstxt.org: H1, blockquote summary, unheaded context, then
 * H2 sections that contain only `- [name](url): notes` link lists.
 */
const LLMS_TXT = `# Buffalo Projects

> ${SITE_STATEMENT} It is a public-benefit initiative that keeps releasing useful technology for the region. Its current public releases are the Map, Jobs, and Events, plus source-backed Organization pages. Public discovery is free and does not require an account.

Everything Buffalo Projects provides to an individual is free. Each person keeps control of their work, identity, relationships, and consequential choices. Signed-in people can develop private Projects and choose how to share their profiles and work. This does not provide autonomous work execution or open-ended project support.

Published jobs and events have Buffalo Projects detail URLs for discovery. ${PUBLIC_JOBS_MACHINE_STATUS} The credited employer or event organizer remains final authority, missing facts stay unknown, and external events are not Buffalo Projects programming. Organization pages and the Organization API compile published Jobs and Events as source-backed views; they do not imply a partnership, customer relationship, endorsement, legal verification, or authority over the credited source.

Spaces are independently owned and operated physical environments whose operators control access, rules, availability, capabilities, participation, and published information. Buffalo Projects may provide technology and other Capability without owning or operating a Space. No operator-approved active Space is currently published, and no Session is active. 469 Franklin Makerspace is a separate initiative and the initial flagship Space for Buffalo Projects; it remains independently owned and operated. Free startup and business leader cohorts meet there every Tuesday, 6–9 pm; no registration is needed to attend. Events remain source-neutral and organizer-owned whether or not they happen at a Space. Buffalo Projects claims no attendance, usefulness, return, or community outcome.

Cohorts are private-first groups whose participants choose to continue together. The weekly Tuesday cohorts at 469 Franklin are open to anyone, but no Cohort has published a public summary. The cohort interest form does not create a Cohort, membership, application, selection decision, or confirmed seat.

Do not infer dates, schedules, selection criteria, room sizes, attendance, operator approval, membership, or outcomes when the relevant owner has not published them.

## What Buffalo Projects is building

${llmsPageLinks([visionPage])}
- [Weekly build night](${SITE_URL}/cohorts/october-13): Free, every Tuesday 6–9 pm at 469 Franklin Street, Buffalo; holiday weeks skipped; no registration needed.

## Jobs and events

${llmsPageLinks([developersPage])}
- [Jobs API](${SITE_URL}/api/jobs): Free JSON, no key. Filters, cursor pagination (limit up to 50), and a coverage block; parameters are documented at /developers.
${llmsPageLinks([jobIndexPage()])}
${llmsPageLinks(fundingPublicPages().slice(0, 1))}
${llmsPageLinks([eventIndexPage()])}
- [Jobs MCP server](${SITE_URL}/api/jobs/mcp): Read-only MCP tools search_jobs, get_job, and list_job_sources, plus report_job_issue, which files a report that a listing looks wrong for maintainers to review, and get_buffalo_projects_vision.
- [Report a wrong job listing](${SITE_URL}/api/jobs/reports): POST JSON {jobId, reason, note?} with no key; reason is closed, wrong-pay, wrong-location, wrong-date, not-real, or other. Returns 201 {"status":"received"}; 20 reports an hour per address.
- [Jobs source quality scorecard](${SITE_URL}/api/jobs/sources): JSON, per source: postings, share stating pay, work mode, employment type, and posted date, and the latest weekly accuracy audit or not-yet-audited. Corpus totals are also in /api/jobs coverage.quality.
- [Events MCP server](${SITE_URL}/api/events/mcp): Read-only MCP tools search_events, get_event, get_event_history, list_event_sources, and get_buffalo_projects_vision.
${llmsPageLinks([methodologyPage])}
${llmsPageLinks([dataPageFactory(), citationKitPublicPage()])}
${llmsPageLinks(reportDiscoveryPages())}

## Builders

${llmsPageLinks([checkPage])}

## Organizations

${llmsPageLinks([organizationIndexPage()])}

## Spaces and cohorts

${llmsPageLinks([...spaceDiscoveryPages(), cohortIndexPages()[0]!])}

## Guides

${llmsPageLinks(guidePublicPages())}

## Machine access

- [Public network MCP](${SITE_URL}/mcp): Accountless, rate-limited, read-only access to what Buffalo Projects is building (get_buffalo_projects_vision), Jobs, Events, source-backed Organizations, operator-approved Spaces, and public Cohort summaries. It never returns grants, invitations, participant identities, private Cohort context, meeting links, or unpublished fields.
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
- [Embed client loader](${SITE_URL}/embed/client.js): Read-only embeds at /embed/organizations/{id}, /embed/spaces/{id}, and /embed/cohorts/{id} require a server-owned configuration with exact HTTPS origins; none is provisioned by default.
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
