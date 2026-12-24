import { jobsWidgetSnippet } from "@/embeds/jobsSnippet";
import { PUBLIC_SITE_URL } from "@/lib/publicPages";
/**
 * Copy-paste examples for /developers. Each one was run against production
 * on 2026-10-26; keep them runnable when the contracts they show change.
 */

export const SITE_URL = PUBLIC_SITE_URL;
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
    name: "Events API",
    endpoint: "GET /api/events",
    href: "#events-api",
    summary:
      "Upcoming Buffalo and Western New York events as JSON, the same search as the MCP's search_events, plus a citywide calendar to subscribe to.",
  },
  {
    name: "Buffalo Projects MCP",
    endpoint: "/mcp",
    href: "#mcp",
    summary:
      "One server for Claude, ChatGPT, or your own agent: jobs, events, Organizations, funding, and project checks with no account, plus your own projects when you sign in.",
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
      "How many people are going to a Buffalo event, open to any site or bot; and, with a person's own key, marking them going.",
  },
  {
    name: "Monthly jobs reports",
    endpoint: "/reports",
    href: "/reports",
    summary:
      "Monthly counts of Western New York job postings, each with a CSV download.",
  },
  {
    name: "Widgets for your site",
    endpoint: "/embed/funding, /embed/events, /embed/jobs",
    href: "#widgets",
    summary:
      "Open startup funding, upcoming events or one organization’s jobs as one iframe on any site, live, each row linked to its source page.",
  },
];

export const FUNDING_WIDGET_SNIPPET = `<iframe src="${SITE_URL}/embed/funding?rows=6" title="Startup funding open in Buffalo & WNY" width="100%" height="560" style="border:0;max-width:640px" loading="lazy"></iframe>`;

export const EVENTS_WIDGET_SNIPPET = `<iframe src="${SITE_URL}/embed/events?topic=startups&rows=6" title="Startup events in Buffalo" width="100%" height="560" style="border:0;max-width:640px" loading="lazy"></iframe>`;

export const JOBS_WIDGET_SNIPPET = jobsWidgetSnippet("tapecon");

export const JOBS_CURL = `curl 'https://buffaloprojects.com/api/jobs?q=nurse&payDisclosed=true&limit=10'`;

export const JOBS_NEXT_PAGE_CURL = `curl 'https://buffaloprojects.com/api/jobs?q=nurse&payDisclosed=true&limit=10&cursor=NEXT_CURSOR'`;

export const EVENTS_CURL = `curl 'https://buffaloprojects.com/api/events?topic=tech,startups&limit=10'`;

export const EVENTS_CALENDAR_URL = `${SITE_URL}/events/calendar.ics`;

export const MCP_CURL = `curl ${PUBLIC_MCP_URL} \\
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
  -d '{"eventId":"EVENT_ID","date":"2026-11-10","projectRepo":"you/your-repo"}'`;

/**
 * The builder MCP's tools, in plain words. `screen.test.tsx` holds this
 * list to the tools the server registers.
 */
export const BUILDER_TOOLS: readonly {
  readonly name: string;
  readonly does: string;
}[] = [
  {
    name: "buffalo.project",
    does: "Your projects with their Stage. One project: its owners’ notes, its updates, and what moves its Stage next. With since: what changed after your last read.",
  },
  {
    name: "buffalo.now",
    does: "The first call of a session: the goals in play across every project, whose turn each is and what closes it, what got done lately, and what is new in their week. Read only.",
  },
  {
    name: "buffalo.account",
    does: "What Buffalo Projects holds about you, counted, with who can see it and the page where you remove it. Read only.",
  },
  {
    name: "buffalo.onboard",
    does: "Before anything is written: which of your repositories and sites are new, already yours, or on someone else’s project, with your projects, teams and the calls that come next. Writes nothing.",
  },
  {
    name: "buffalo.start",
    does: "Start your projects, up to ten at a time, each with its repository and site. Private to you; a repository’s last twelve weeks are checked right away.",
  },
  {
    name: "buffalo.record",
    does: "Add what happened: notes, decisions, checks, measures, commits, deploys, releases, submissions. Private, attributed to the agent and the person who owns it.",
  },
  {
    name: "buffalo.attach",
    does: "Link a repository, site or other source, checked right away. What it shows is what Stage moves on.",
  },
  {
    name: "buffalo.connect",
    does: "Connect Stripe or Plausible with a read-only key, or hand your person a link to paste it. Buffalo Projects checks the source every night and charts only what it says.",
  },
  {
    name: "buffalo.update",
    does: "Change a project’s name or one line, checked against its current revision.",
  },
  {
    name: "buffalo.share",
    does: "Share one note about a project (an update, a milestone, a question) by an unlisted link, without the project. Whoever opens it sees the note, its links and who wrote it, nothing else. Turn one off and the link stops at once.",
  },
  {
    name: "buffalo.funding",
    does: "Programs open on /funding for this project by its company facts, or one program’s packet to draft from. A person sends the application.",
  },
  {
    name: "buffalo.handoffs",
    does: "What is this agent’s move and what waits on its person, or one project’s handoffs and who on it can take one. Each says the next call and the link a person opens.",
  },
  {
    name: "buffalo.handoff",
    does: "Give a person or an agent on the project something to do, or move a handoff: take it, ask a question, ask a person to approve a step, done with links to what was made, failed with why, or canceled. Attributed to the agent; when the last step is a person’s to allow, it finishes only after they approve.",
  },
  {
    name: "buffalo.handoff_rules",
    does: "A project’s handoff rules and standing routes, and the routes its history suggests. The agent only asks its person to turn a rule on or confirm a route; nothing changes until they say yes.",
  },
  {
    name: "buffalo.team",
    does: "The teams your person is on, or one team’s table: its projects with their measures, the columns it defined, its saved views, what is open between its people and agents, and with since, everything recorded on its projects after it. Nothing measures a person.",
  },
  {
    name: "buffalo.team_ask",
    does: "Invite someone to a team your person owns (a one-use link your person sends; they join only by saying yes), or ask your person to start a team, put their projects in one or add a column: one approval link each, and nothing changes until they say yes there. In a team, everyone on it works on the project.",
  },
  {
    name: "buffalo.week",
    does: "Your person’s week: what is new for their saved jobs and events searches since they last looked, what changed on what they saved, and whether each job they applied to is still listed, came down, was reposted or posted pay. Read only.",
  },
  {
    name: "buffalo.roles",
    does: "For a person who hires: the jobs at the organizations whose page they keep, and where each stands: live, waiting for an answer, down, filled or a draft. Read only.",
  },
  {
    name: "buffalo.role_draft",
    does: "Draft a job from a posting’s words or link. Only the organization’s team sees it until a person presses Post it; anything the posting doesn’t say comes back as a question.",
  },
  {
    name: "buffalo.column",
    does: "Write one value in a team’s column for one of its projects, shown as yours and never charted. Only a person changes who is on a team.",
  },
];
