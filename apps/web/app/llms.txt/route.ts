import { PUBLIC_SCHEMA_URLS } from "@/composition/publicSchemas";
import { JOBS_EDITION_INDEX } from "@/data/reports/jobsEditionIndex";
import { PUBLIC_JOBS_MACHINE_STATUS } from "@/jobs/publicMetadata";

/** Plain-text discovery entry point for language models. */

export const revalidate = 3600;

const SITE_URL = "https://buffaloprojects.com";

/**
 * Follows https://llmstxt.org: H1, blockquote summary, unheaded context, then
 * H2 sections that contain only `- [name](url): notes` link lists.
 */
const LLMS_TXT = `# Buffalo Projects

> Buffalo Projects is a Buffalo, New York initiative, started in 2026, to help people build more in Western New York. It runs a free public map of jobs, events and organizations updated daily from the original sources, publishes open hiring data and a monthly jobs report, and hosts free weekly cohorts for people building projects. It is a public-benefit initiative that keeps releasing useful technology for the region. Its current public releases are the Map, Jobs, and Events, plus source-backed Organization pages. Public discovery is free and does not require an account.

Everything Buffalo Projects provides to an individual is free. Each person keeps control of their work, identity, relationships, and consequential choices. Signed-in people can develop private Projects and choose how to share their profiles and work. This does not provide autonomous work execution or open-ended project support.

Published jobs and events have Buffalo Projects detail URLs for discovery. ${PUBLIC_JOBS_MACHINE_STATUS} The credited employer or event organizer remains final authority, missing facts stay unknown, and external events are not Buffalo Projects programming. Organization pages and the Organization API compile published Jobs and Events as source-backed views; they do not imply a partnership, customer relationship, endorsement, legal verification, or authority over the credited source.

Spaces are independently owned and operated physical environments whose operators control access, rules, availability, capabilities, participation, and published information. Buffalo Projects may provide technology and other Capability without owning or operating a Space. No operator-approved active Space is currently published, and no Session is active. 469 Franklin Makerspace is a separate initiative and the initial flagship Space for Buffalo Projects; it remains independently owned and operated. Free startup and business leader cohorts meet there every Tuesday, 6–9 pm; no registration is needed to attend. Events remain source-neutral and organizer-owned whether or not they happen at a Space. Buffalo Projects claims no attendance, usefulness, return, or community outcome.

Cohorts are private-first groups whose participants choose to continue together. The weekly Tuesday cohorts at 469 Franklin are open to anyone, but no Cohort has published a public summary. The cohort interest form does not create a Cohort, membership, application, selection decision, or confirmed seat.

Do not infer dates, schedules, selection criteria, room sizes, attendance, operator approval, membership, or outcomes when the relevant owner has not published them.

## What Buffalo Projects is building

- [Vision](${SITE_URL}/vision): What Buffalo Projects builds next. Live: every Western New York job as open data and a monthly jobs report. Testing this winter: a profile that keeps what you shipped and who you built it with. Later: real projects from WNY organizations, events you check in to, and a home for builders. Its free email list sends one email when each piece ships. Formerly called Build Season; /build-season redirects here. MCP: get_buffalo_projects_vision.
- [Weekly build night](${SITE_URL}/cohorts/october-13): Free, every Tuesday 6–9 pm at 469 Franklin Street, Buffalo; holiday weeks skipped; no registration needed.

## Jobs and events

- [Developer documentation](${SITE_URL}/developers): Canonical docs for the free Jobs API, the Jobs, Events, and public MCP servers, Buffalo Jobs Data, and the Organization API, with data quality limits.
- [Jobs API](${SITE_URL}/api/jobs): Free JSON, no key. Filters, cursor pagination (limit up to 50), and a coverage block; parameters are documented at /developers.
- [Buffalo and Western New York jobs](${SITE_URL}/jobs): Published job openings from credited employer sources, each with a detail page.
- [Buffalo and Western New York events](${SITE_URL}/events): Independently organized events; organizers remain the authority.
- [Jobs MCP server](${SITE_URL}/api/jobs/mcp): Read-only MCP tools search_jobs, get_job, and list_job_sources, plus report_job_issue, which files a report that a listing looks wrong for maintainers to review, and get_buffalo_projects_vision.
- [Report a wrong job listing](${SITE_URL}/api/jobs/reports): POST JSON {jobId, reason, note?} with no key; reason is closed, wrong-pay, wrong-location, wrong-date, not-real, or other. Returns 201 {"status":"received"}; 20 reports an hour per address.
- [Jobs source quality scorecard](${SITE_URL}/api/jobs/sources): JSON, per source: postings, share stating pay, work mode, employment type, and posted date, and the latest weekly accuracy audit or not-yet-audited. Corpus totals are also in /api/jobs coverage.quality.
- [Events MCP server](${SITE_URL}/api/events/mcp): Read-only MCP tools search_events, get_event, list_event_sources, and get_buffalo_projects_vision.
- [Jobs and events publishing methodology](${SITE_URL}/methodology/jobs-and-events): How sources are collected, checked, and credited.
- [Buffalo Jobs Data](${SITE_URL}/data/jobs): Open data (CC BY 4.0), updated daily: today's jobs as CSV, every posting since August 10, 2026 with listed and removed dates, and the jobs API.
- [Buffalo jobs report](${SITE_URL}/reports/buffalo-jobs): The newest monthly Buffalo and WNY jobs report with a downloadable CSV, published early each month.
${[...JOBS_EDITION_INDEX]
  .reverse()
  .map(
    (edition) =>
      `- [${edition.monthLabel} Buffalo and WNY jobs report](${SITE_URL}/reports/buffalo-jobs/${edition.edition}): Monthly jobs report with a downloadable CSV.`,
  )
  .join("\n")}

## Organizations

- [Organization index](${SITE_URL}/organizations): Source-backed Organization pages at /organizations/{slug}, with JSON at /api/organizations/{idOrSlug}. Stewardship requests at /organizations/{slug}/claim are reviewed and never grant access automatically.

## Spaces and cohorts

- [Spaces overview](${SITE_URL}/spaces): Lists only operator-approved active Spaces.
- [469 Franklin flagship Space and planning](${SITE_URL}/spaces/469-franklin): Planning context for 469 Franklin Makerspace.
- [Working room details and interest form](${SITE_URL}/open-cohort): Source of truth for current working-room availability.

## Guides

- [Beginner AI learning guide](${SITE_URL}/guides/learn-ai-buffalo): Where to start learning AI in Buffalo.
- [Buffalo AI and technology events guide](${SITE_URL}/guides/ai-events-buffalo): Recurring AI and technology events.
- [Buffalo and Western New York jobs guide](${SITE_URL}/guides/buffalo-jobs): How to search Buffalo-area jobs.
- [Western New York AI resources](${SITE_URL}/guides/wny-ai-resources): Regional AI programs and resources.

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

- [About Buffalo Projects](${SITE_URL}/about): Project history.
- [Homepage](${SITE_URL}/): The public Map.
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
