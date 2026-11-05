import { PUBLIC_SITE_URL } from "@/lib/publicPages";
/**
 * Copy-paste examples for /developers. Each one was run against production
 * on 2026-10-26; keep them runnable when the contracts they show change.
 */

export const SITE_URL = PUBLIC_SITE_URL;
export const JOBS_MCP_URL = `${SITE_URL}/api/jobs/mcp`;
export const EVENTS_MCP_URL = `${SITE_URL}/api/events/mcp`;
export const PUBLIC_MCP_URL = `${SITE_URL}/mcp`;

export interface Surface {
  readonly name: string;
  readonly endpoint: string;
  readonly href: string;
  readonly summary: string;
}

export const SURFACES: readonly Surface[] = [
  {
    name: "Jobs API",
    endpoint: "GET /api/jobs",
    href: "#jobs-api",
    summary:
      "Current Buffalo and Western New York openings as JSON, with filters and cursor pagination.",
  },
  {
    name: "Jobs MCP",
    endpoint: "/api/jobs/mcp",
    href: "#mcp",
    summary:
      "Let Claude, ChatGPT, or your own agent search openings with search_jobs, get_job, and list_job_sources.",
  },
  {
    name: "Events MCP",
    endpoint: "/api/events/mcp",
    href: "#mcp",
    summary:
      "Upcoming events from their organizers with search_events, get_event, and list_event_sources.",
  },
  {
    name: "Buffalo Projects MCP",
    endpoint: "/mcp",
    href: "#mcp",
    summary:
      "One server with the jobs and events tools plus Organizations, Spaces, and public cohort summaries.",
  },
  {
    name: "Buffalo Jobs Data",
    endpoint: "/data/jobs",
    href: "/data/jobs",
    summary:
      "CSV files under CC BY 4.0: today's jobs, and every posting since August 10, 2026 with listed and removed dates.",
  },
  {
    name: "Organization API",
    endpoint: "GET /api/organizations/{idOrSlug}",
    href: "#organizations",
    summary:
      "One Organization page as JSON, with the published jobs and events credited to it.",
  },
  {
    name: "Showing up API",
    endpoint: "/api/presence",
    href: "#showing-up",
    summary:
      "Who is going to a Buffalo event, open to any site or bot; and, with a person's own key, marking them going.",
  },
  {
    name: "Monthly jobs reports",
    endpoint: "/reports",
    href: "/reports",
    summary:
      "Monthly counts of Western New York job postings, each with a CSV download.",
  },
];

export const JOBS_CURL = `curl 'https://buffaloprojects.com/api/jobs?q=nurse&payDisclosed=true&limit=10'`;

export const JOBS_NEXT_PAGE_CURL = `curl 'https://buffaloprojects.com/api/jobs?q=nurse&payDisclosed=true&limit=10&cursor=NEXT_CURSOR'`;

export const CLAUDE_CODE_COMMANDS = `claude mcp add --transport http buffalo-jobs ${JOBS_MCP_URL}
claude mcp add --transport http buffalo-events ${EVENTS_MCP_URL}`;

export const GENERIC_MCP_CONFIG = `{
  "mcpServers": {
    "buffalo-jobs": {
      "type": "http",
      "url": "${JOBS_MCP_URL}"
    }
  }
}`;

export const MCP_CURL = `curl ${JOBS_MCP_URL} \\
  -H 'Content-Type: application/json' \\
  -H 'Accept: application/json, text/event-stream' \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call",
       "params":{"name":"search_jobs","arguments":{"query":"nurse","limit":2}}}'`;

/** GET /api/jobs?limit=2&payDisclosed=true on 2026-10-26, one job kept, source trimmed. */
export const SAMPLE_RESPONSE = `{
  "jobs": [
    {
      "id": "roswell-park-comprehensive-cancer-center-…:r-21607",
      "externalId": "R-21607",
      "title": "Distribution Clerk",
      "employer": "Roswell Park Comprehensive Cancer Center",
      "opportunityKind": "job",
      "sector": "healthcare",
      "workMode": "unknown",
      "employmentType": "full_time",
      "sourceTier": "official-public",
      "freshness": "current",
      "checkedAt": "2026-10-26T11:17:19.720Z",
      "firstSeenAt": "2026-10-26T11:17:19.720Z",
      "postedAt": "2026-10-26",
      "deadline": null,
      "applicationUrl": "https://roswellpark.wd5.myworkdayjobs.com/ExternalCareers/job/Hospital/Distribution-Clerk_R-21607",
      "location": {
        "display": "Buffalo, NY",
        "city": "Buffalo",
        "region": "NY",
        "country": null,
        "workMode": "unknown"
      },
      "compensation": {
        "original": null,
        "min": null,
        "max": null,
        "period": "unknown",
        "provenance": "unknown"
      },
      "facts": {
        "pay": {
          "value": { "min": 20.43, "max": null, "period": "hour", "currency": "USD" },
          "quote": "The starting hourly for this position is $20.43 and this can include a full comprehensive benefits package.",
          "origin": "description"
        },
        "experience": {
          "value": { "minYears": 1, "maxYears": null },
          "quote": "… at least **one (1) year of continuous experience** in shipping, receiving, and inventory control …",
          "origin": "description"
        },
        "workMode": null,
        "deadline": null,
        "skills": []
      },
      "attributes": {
        "workMode": null,
        "degree": { "value": "not_required", "basis": "classified", "confidence": 1 },
        "seniority": null,
        "builderFit": 0.19
      },
      "source": {
        "organization": "Roswell Park Comprehensive Cancer Center",
        "sourceUrl": "https://roswellpark.wd5.myworkdayjobs.com/ExternalCareers",
        "sourceTier": "official-public",
        "verifiedAt": "2026-08-10"
      }
    }
  ],
  "pagination": {
    "limit": 2,
    "cursor": null,
    "nextCursor": "eyJmaXQiOjAuMTks…",
    "hasMore": true,
    "totalMatching": 2262
  },
  "coverage": {
    "checkedAt": "2026-10-26T11:17:19.720Z",
    "sourceCount": 32,
    "healthySourceCount": 32,
    "staleSourceCount": 0,
    "evidenceStatus": "current",
    "activePostingCount": 2477,
    "matchingPostingCount": 2262,
    "returnedPostingCount": 2
  }
}`;

export interface Parameter {
  readonly name: string;
  readonly values: string;
}

export const JOBS_PARAMETERS: readonly Parameter[] = [
  {
    name: "q",
    values:
      "Words matched against title, employer, and location. Up to 120 characters. Aliases: query, search.",
  },
  {
    name: "kind",
    values:
      "job, internship, apprenticeship, civil_service_job, civil_service_exam, training, contract, temporary, unknown. Alias: opportunityKind.",
  },
  {
    name: "sector",
    values:
      "education, healthcare, public_service, technology, manufacturing, construction_trades, and the other values in the job schema.",
  },
  { name: "workMode", values: "onsite, hybrid, remote, unknown." },
  {
    name: "seniority",
    values: "intern, entry, mid, senior, lead, executive.",
  },
  {
    name: "payDisclosed",
    values: "true returns only openings whose posting states pay.",
  },
  {
    name: "minPay",
    values:
      "Lowest stated pay, compared in the posting's own period. Hourly and yearly figures are not converted, so read facts.pay.value.period.",
  },
  {
    name: "noDegreeRequired",
    values: "true returns openings that say a degree is not required.",
  },
  {
    name: "occupation",
    values: 'O*NET-SOC code or prefix, such as "15-1252" or "29".',
  },
  { name: "skill", values: "One skill tag, up to 40 characters." },
  { name: "techOnly", values: "true returns technology roles only." },
  {
    name: "sourceTier",
    values:
      "canonical-employer, official-public, official-program, staffing-agency, local-board, secondary, unknown.",
  },
  {
    name: "newSince",
    values:
      "ISO date or time. Only openings first seen after it. Pass the previous response's coverage.checkedAt to get what's new.",
  },
  { name: "sort", values: "newest (default) or builder-fit." },
  {
    name: "limit",
    values: "1 to 50. Default 20. Larger values return 50.",
  },
  {
    name: "cursor",
    values: "pagination.nextCursor from the previous page.",
  },
];

export const REPORT_REASONS =
  "closed, wrong-pay, wrong-location, wrong-date, not-real, other";

export const REPORT_REQUEST = `POST https://buffaloprojects.com/api/jobs/reports
Content-Type: application/json

{
  "jobId": "the slug from the job page, /jobs/{slug}",
  "reason": "wrong-pay",
  "note": "The posting now says $22 an hour."
}`;

export const PRESENCE_READ_CURL = `curl 'https://buffaloprojects.com/api/presence/events/EVENT_ID?date=2026-11-10'`;

export const PRESENCE_WRITE_CURL = `curl -X POST https://buffaloprojects.com/api/presence \\
  -H "Authorization: Bearer $BUFFALO_TOKEN" \\
  -H 'Content-Type: application/json' \\
  -d '{"eventId":"EVENT_ID","date":"2026-11-10","projectRepo":"you/your-repo","visible":true}'`;
