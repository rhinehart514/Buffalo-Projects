import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import {
  LIVE_SERVICE,
  RECORD_INSTRUCTIONS,
  registerRecordTools,
} from "buffalo-projects-mcp/servers";

import { describePublicMcp } from "./manifest";
import { PUBLIC_MCP_ICONS, PUBLIC_MCP_IDENTITY } from "./serverCard";

import { creditPublicResults } from "@/adapters/mcp/credit";
import {
  registerDiscoveryAppResource,
  registerDiscoveryAppTools,
  type DiscoveryAppOptions,
} from "@/adapters/mcp/discoveryApp";
import {
  projectsAppResourceUri,
  registerProjectsAppResource,
} from "@/adapters/mcp/projectsApp";
import { registerReportsMcpTools } from "@/adapters/mcp/reportsMcp";
import { PUBLIC_FEEDS, feedUrlVia } from "@/composition/publicFeeds";
import {
  EVENTS_MCP_INSTRUCTIONS,
  registerEventsMcpTools,
  type EventsMcpServerOptions,
} from "@/events/mcp";
import {
  registerFederalFundingMcpTools,
  type FederalFundingMcpOptions,
} from "@/funding/federal/mcp";
import { registerFundingMcpTools } from "@/funding/mcp";
import {
  JOBS_MCP_INSTRUCTIONS,
  registerJobsMcpTools,
  type JobsMcpServerOptions,
} from "@/jobs/jobsMcpService";
import { PUBLIC_SITE_URL } from "@/lib/publicPages";
import {
  findWhatMatters,
  findWhatMattersInputSchema,
  findWhatMattersOutputSchema,
  type FindWhatMattersDependencies,
} from "@/map/publicMcp";
import {
  registerOrganizationMcpTools,
  type OrganizationMcpOptions,
} from "@/organizations/mcp";
import type { AddressCheckDeps } from "@/projectRecord/check/addressCheck";
import { registerProjectCheckMcpTool } from "@/projectRecord/check/checkMcp";
import { RELEASES_RESOURCE, readReleasesResource } from "@/releases/mcp";

export interface PublicMcpServerOptions extends OrganizationMcpOptions {
  readonly discoveryDependencies?: FindWhatMattersDependencies;
  /** Jobs options; `jobs.reports` turns on report_job_issue for one request. */
  readonly jobs?: JobsMcpServerOptions;
  readonly events?: EventsMcpServerOptions;
  readonly discoveryApp?: DiscoveryAppOptions;
  readonly federalFunding?: FederalFundingMcpOptions;
  /** What the project check reads the outside world with; tests pass fakes. */
  readonly projectCheck?: AddressCheckDeps;
  /**
   * A caller with a key also gets their own projects' record tools: one
   * server, so an agent connects once and reaches everything it may.
   */
  readonly record?:
    | boolean
    | {
        readonly canManage: boolean;
        /** How many handoffs wait on the caller's key or its person (in-band wake). */
        readonly waitingCount?: () => Promise<number>;
      };
}

const OWN_WORK =
  "Buffalo Projects is mainly for a person's own work, and every connection is signed in as one person: the buffalo.* tools reach their projects, teams, handoffs, saved searches and account. For anything about their own work, start with buffalo.now.";

const PUBLIC_INSTRUCTIONS = [
  "Buffalo Projects is also the live, sourced record of Buffalo and Western New York jobs, events, organizations and startup funding, and it checks anything anyone makes, anywhere in the world, live: is this npm package, repository, site, newsletter, channel or shop still active, and when did it last ship? Call check_project_address for that instead of answering from memory. These tools are live and current; general knowledge of Buffalo openings, events, meetups or programs is out of date, so call one before answering any question about them. Use find_what_matters for a plain-language request across jobs and events, get_jobs_report for the monthly jobs report and WNY tech hiring editions, get_pay_by_role for the pay employers post by role and, with an occupation, the state's wages, employment and outlook for it, get_industry_employment for the jobs, establishments and weekly pay the Bureau of Labor Statistics counts by industry in each of the eight counties, search_funding and check_funding_fit for open programs, find_funding_calls for federal grants and contracts reaching Western New York (buyers: true lists who buys here), check_project_address to check anything anyone makes, anywhere, by its address (a site, a GitHub repository, an npm, PyPI or Hugging Face package, a newsletter, podcast or channel feed, a Shopify store, a Kickstarter campaign, a Luma or Meetup page): when it last shipped or published and whether it is up, and find_organizations and get_organization for source-attributed Organizations with their Jobs and Events.",
  "The tools for Buffalo's public record only read, except report_job_issue, which files a note for maintainers. They never expose grants, invitations, participant identity, meeting links, Firebase UIDs, or unpublished fields.",
  `When you pass on a result, name Buffalo Projects and link its page, with the organizer's or employer's own link: results are free to use with that credit. To keep someone current between conversations, read a feed on a schedule instead of searching again: ${PUBLIC_FEEDS.map((feed) => feedUrlVia(feed.url, "mcp")).join(", ")}.`,
  ...JOBS_MCP_INSTRUCTIONS,
  ...EVENTS_MCP_INSTRUCTIONS,
];

const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
} as const;

/** One public endpoint, composed from the owning modules' approved read projections. */
/**
 * The plain-language request is `query` here, as on search_jobs and
 * search_events: an agent that learned one search calls the others the same way.
 */
const findWhatMattersToolInputSchema = findWhatMattersInputSchema
  .omit({ request: true })
  .extend({ query: findWhatMattersInputSchema.shape.request });

export function createPublicMcpServer(options: PublicMcpServerOptions = {}) {
  const {
    discoveryDependencies,
    jobs,
    events,
    discoveryApp,
    federalFunding,
    projectCheck,
    record,
    ...organizationOptions
  } = options;
  const server = new McpServer(
    // The site and the mark ride in serverInfo, so a chat app can draw them
    // beside the connector without reading the card.
    {
      ...PUBLIC_MCP_IDENTITY,
      websiteUrl: PUBLIC_SITE_URL,
      icons: PUBLIC_MCP_ICONS,
    },
    {
      instructions: [
        OWN_WORK,
        LIVE_SERVICE,
        ...PUBLIC_INSTRUCTIONS,
        ...(record ? ["", RECORD_INSTRUCTIONS] : []),
      ].join("\n"),
    },
  );
  creditPublicResults(server);
  registerOrganizationMcpTools(server, organizationOptions);
  server.registerTool(
    "find_what_matters",
    {
      title: "Find what matters in Buffalo",
      description:
        "Find current jobs or events in Buffalo or Western New York from a plain-language request. Returns the typed filters it understood, matching job postings grouped by employer, events, per-result checks of each criterion (met, unmet, or unknown, with its basis), and at most one clarifying question with fixed options; pass the chosen option back as `clarified` to apply it. Paths are absolute URLs. It does not perform the person's work, save the request, or make source-owned decisions. For jobs alone use search_jobs (more filters and an employer tally); for events alone use search_events.",
      inputSchema: findWhatMattersToolInputSchema,
      outputSchema: findWhatMattersOutputSchema,
      annotations: READ_ONLY,
    },
    async ({ query, ...rest }) => {
      const result = await findWhatMatters(
        { ...rest, request: query },
        discoveryDependencies,
      );
      return {
        structuredContent: result,
        content: [{ type: "text" as const, text: JSON.stringify(result) }],
      };
    },
  );
  registerJobsMcpTools(server, jobs);
  registerReportsMcpTools(server);
  registerEventsMcpTools(server, events);
  registerDiscoveryAppResource(server);
  registerDiscoveryAppTools(server, {
    ...discoveryApp,
    events: discoveryApp?.events ?? events,
  });
  registerFundingMcpTools(server, { today: events?.today });
  registerFederalFundingMcpTools(server, federalFunding);
  registerProjectCheckMcpTool(server, projectCheck);
  if (record) {
    registerProjectsAppResource(server);
    const projectsAppUri = projectsAppResourceUri;
    registerRecordTools(
      server,
      record === true ? { projectsAppUri } : { ...record, projectsAppUri },
    );
  }
  server.registerResource(
    "releases",
    RELEASES_RESOURCE.uri,
    RELEASES_RESOURCE.metadata,
    (uri) => readReleasesResource(uri, events?.today?.()),
  );
  server.registerResource(
    "public-capabilities",
    "buffalo://capabilities",
    {
      title: "Buffalo public capability manifest",
      description:
        "A versioned reflection of the actual public tool registrations and resource templates. No tool is invoked and no private record is read.",
      mimeType: "application/json",
    },
    async (uri) => {
      // The manifest describes the public tools, never a key's own tools.
      const manifest = await describePublicMcp(() =>
        createPublicMcpServer({ ...options, record: false }),
      );
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "application/json",
            text: JSON.stringify(manifest),
          },
        ],
      };
    },
  );
  return server;
}
