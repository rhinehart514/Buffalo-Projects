import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import {
  LIVE_SERVICE,
  RECORD_INSTRUCTIONS,
  registerRecordTools,
} from "buffalo-projects-mcp/servers";

import { describePublicMcp } from "./manifest";
import { PUBLIC_MCP_ICONS, PUBLIC_MCP_IDENTITY } from "./serverCard";

import { registerCapabilityTool } from "@/adapters/mcp/capabilityTools";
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
import { openKernel } from "@/capabilities/all";
import {
  artsAwards,
  businessFilings,
  cityRecords,
  publicRecordsFrom,
} from "@/capabilities/publicRecords";
import { getPayByRole } from "@/citations/capability";
import { PUBLIC_FEEDS, feedUrlVia } from "@/composition/publicFeeds";
import { listSearchGaps, searchGapsCapability } from "@/demand/capability";
import type { SearchGapsOptions } from "@/demand/publicGaps";
import {
  EVENTS_MCP_INSTRUCTIONS,
  type EventsReadOptions,
} from "@/events/agentEvents";
import { eventsCapabilities } from "@/events/capability";
import { checkFundingFit, searchFunding } from "@/funding/capability";
import {
  federalFundingCapability,
  findFundingCalls,
  type FederalFundingOptions,
} from "@/funding/federal/capability";
import { shareFind, shareFindCapability } from "@/inbox/capability";
import type { PublicFinds } from "@/inbox/findsRuntime";
import type { ActorGrant } from "@/kernel/who";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";
import type { OrganizationPublicRepository } from "@/organizations/capabilities";
import {
  findOrganizations,
  getOrganization,
  organizationCapabilities,
} from "@/organizations/capability";
import { registerOrganizationResource } from "@/organizations/mcp";
import {
  createPublicOrganizationReader,
  type OrganizationPageReader,
  type PublicOrganizationReader,
} from "@/organizations/publicAnswer";
import type { AddressCheckDeps } from "@/projectRecord/check/addressCheck";
import {
  checkProjectAddress,
  projectCheckCapability,
} from "@/projectRecord/check/capability";
import type { PublicRecordsReads } from "@/publicRecords/capability";
import { RELEASES_RESOURCE, readReleasesResource } from "@/releases/mcp";
import { getIndustryEmployment, getJobsReport } from "@/reports/capability";
import { JOBS_MCP_INSTRUCTIONS } from "@/search/jobs/agentJobs";
import { jobsCapabilities, type JobReporting } from "@/search/jobs/capability";
import {
  findWhatMatters,
  findWhatMattersInputSchema,
  findWhatMattersOutputSchema,
  type FindWhatMattersDependencies,
} from "@/search/publicMcp";
import type { PublicSearchJev } from "@/search/publicSearchJev";
import { findPlacesToSell } from "@/selling/capability";
import { findTraining } from "@/training/capability";
import { saveToList } from "@/whole/capability";

export interface PublicMcpServerOptions {
  /** Where the request came from, for a tool that counts how often. */
  readonly from?: string;
  readonly organizationRepository?: OrganizationPublicRepository;
  /** Tests pass a fake; production projects the Organization repository. */
  readonly publicReader?: PublicOrganizationReader;
  /** What get_organization adds from the page's reads; tests pass a fake. */
  readonly readOrganizationPage?: OrganizationPageReader;
  readonly discoveryDependencies?: FindWhatMattersDependencies;
  /** Jobs options; `jobs.reports` turns on report_job_issue for one request. */
  readonly jobs?: {
    readonly jev?: PublicSearchJev;
    readonly reports?: JobReporting;
  };
  readonly events?: EventsReadOptions;
  readonly discoveryApp?: DiscoveryAppOptions;
  readonly federalFunding?: FederalFundingOptions;
  /** What share_find runs on; tests pass fakes. Its gate decides if it is listed. */
  readonly finds?: PublicFinds;
  /** What the project check reads the outside world with; tests pass fakes. */
  readonly projectCheck?: AddressCheckDeps;
  /** What list_search_gaps reads; tests pass a fake. Its gate decides if it is listed. */
  readonly searchGaps?: SearchGapsOptions;
  readonly publicRecords?: PublicRecordsReads;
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
        /** Whether buffalo.week takes a cursor; its gate is off by default. */
        readonly weekCursor?: boolean;
        /** Order pages are open: buffalo.share reads and drafts them. */
        readonly orderPages?: boolean;
        /** Agents may keep an employer's jobs current where a person let them. */
        readonly agentPosting?: boolean;
        /** The scout is open to this caller: buffalo.scout is listed. */
        readonly scout?: boolean;
        /** The new app is open to this caller: their agent may add to their list. */
        readonly savedList?: boolean;
      };
  /** Whose key it is, for what is somebody's own. */
  readonly who?: ActorGrant;
  /** The caller has no key: say what works now and what asks them to sign in. */
  readonly signedOut?: boolean;
}

const OWN_WORK =
  "Buffalo Projects is mainly for a person's own work, and every connection is signed in as one person: the buffalo.* tools reach their projects, teams, handoffs, saved searches and account. For anything about their own work, start with buffalo.now.";

const SIGNED_OUT =
  "Buffalo Projects needs no account for anything public: jobs, events, organizations, funding, places to sell and project checks work right now. The buffalo.* tools reach a person's own projects, teams, handoffs, saved searches and account, so calling one asks them to sign in, free. Call one only when your person wants their own work.";

/** The site and the mark ride along, so a chat app draws them without reading the card. */
export const PUBLIC_MCP_SERVER_INFO = {
  ...PUBLIC_MCP_IDENTITY,
  websiteUrl: PUBLIC_SITE_URL,
  icons: PUBLIC_MCP_ICONS,
};

/**
 * Clients cut long instructions: Claude Code dropped everything past about
 * 4,500 characters (12/22), which was every rule about sources and the
 * whole guide to a person's own projects. What a tool does belongs in its
 * description; this holds which one to reach for and the rules across them.
 */
const PUBLIC_INSTRUCTIONS = [
  "Buffalo Projects is also the live, sourced record of Buffalo and Western New York jobs, events, organizations, startup funding and places to sell what you make, and it checks anything anyone makes, anywhere in the world: is this package, repository, site, newsletter, channel or shop still active, and when did it last ship? What you remember about any of these is out of date, so call a tool before answering: find_what_matters (a request in plain words), search_jobs, search_events, search_funding and check_funding_fit, find_funding_calls (federal), find_places_to_sell (markets, shops, shared kitchens), find_training (trades, apprenticeships), find_organizations, get_pay_by_role, get_industry_employment, get_jobs_report, look_up_city_records (a City of Buffalo address or trade), search_arts_awards, check_project_address (anything with an address online). These only read, except report_job_issue.",
  "In every answer: name Buffalo Projects and link its page, with the organizer's or employer's own link and when it was checked. A null or unknown means the source does not say, never no. When a result carries relaxed or noMatch, tell the person nothing matched exactly before offering what is close.",
  ...JOBS_MCP_INSTRUCTIONS,
  ...EVENTS_MCP_INSTRUCTIONS,
  `To keep someone current, read a feed on a schedule instead of searching again: ${PUBLIC_FEEDS.map((feed) => feedUrlVia(feed.url, "mcp")).join(", ")}.`,
];

const AGENT_POSTING_INSTRUCTION =
  "One exception: where buffalo.roles says mayChange, your person let you post, change and close that employer's jobs with buffalo.role_sync.";

const SHARE_FIND_INSTRUCTION =
  "share_find also writes: when your person finds a Buffalo event, funding program, place to sell or organization we don't list, ask whether to share its public link.";

const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
} as const;

/**
 * The plain-language request is `query` here, as on search_jobs and
 * search_events: an agent that learned one search calls the others the same way.
 */
const findWhatMattersToolInputSchema = findWhatMattersInputSchema
  .omit({ request: true })
  .extend({ query: findWhatMattersInputSchema.shape.request });

/** One public endpoint, composed from the owning modules' approved read projections. */
export function createPublicMcpServer(options: PublicMcpServerOptions = {}) {
  const {
    from,
    organizationRepository,
    readOrganizationPage,
    publicReader = createPublicOrganizationReader({
      organizationRepository,
      readPage: readOrganizationPage,
    }),
    discoveryDependencies,
    jobs,
    events,
    discoveryApp,
    federalFunding,
    projectCheck,
    searchGaps,
    finds,
    publicRecords,
    record,
    signedOut,
    who,
  } = options;
  const reports = jobs?.reports;
  const aboutJobs = jobsCapabilities({
    jev: jobs?.jev,
    reporting: reports && (() => reports),
    channel: "mcp",
  });
  const aboutEvents = eventsCapabilities(events);
  const kernel = openKernel({
    today: events?.today,
    who: who ?? null,
    from: from ?? null,
    instead: [
      ...Object.values(aboutJobs),
      ...Object.values(aboutEvents),
      ...Object.values(organizationCapabilities(publicReader)),
      ...Object.values(publicRecordsFrom(publicRecords)),
      federalFundingCapability(federalFunding),
      projectCheckCapability(projectCheck),
      searchGapsCapability(searchGaps),
      shareFindCapability(finds && (() => finds)),
    ],
  });
  const server = new McpServer(PUBLIC_MCP_SERVER_INFO, {
    instructions: [
      signedOut ? SIGNED_OUT : OWN_WORK,
      LIVE_SERVICE,
      ...(record ? [RECORD_INSTRUCTIONS] : []),
      ...(record && record !== true && record.agentPosting
        ? [AGENT_POSTING_INSTRUCTION]
        : []),
      ...PUBLIC_INSTRUCTIONS,
      ...(kernel.get(shareFind.name) ? [SHARE_FIND_INSTRUCTION] : []),
    ].join("\n"),
  });
  creditPublicResults(server);
  registerCapabilityTool(server, kernel, findOrganizations);
  registerCapabilityTool(server, kernel, getOrganization);
  registerOrganizationResource(server, publicReader);
  server.registerTool(
    "find_what_matters",
    {
      title: "Find what matters in Buffalo",
      description:
        "Say in plain words what someone wants in Buffalo or Western New York: work, events, funding, somewhere to sell, a permit, an organization, people to meet. `answer` says what is here, or plainly that nothing is and what is near. For jobs and events it also returns postings grouped by employer, a check of each criterion (met, unmet, or unknown, with its basis), and at most one question with fixed options for `clarified`. It saves nothing. search_jobs and search_events have more filters.",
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
  for (const capability of [
    aboutJobs.search,
    aboutJobs.get,
    aboutJobs.sources,
    // Only a request with an address to count may file one.
    ...(reports ? [aboutJobs.report] : []),
    getJobsReport,
    getPayByRole,
    getIndustryEmployment,
    aboutEvents.search,
    aboutEvents.get,
    aboutEvents.sources,
  ]) {
    registerCapabilityTool(server, kernel, capability);
  }
  registerDiscoveryAppResource(server);
  registerDiscoveryAppTools(server, {
    ...discoveryApp,
    events: discoveryApp?.events ?? events,
  });
  registerCapabilityTool(server, kernel, searchFunding);
  registerCapabilityTool(server, kernel, checkFundingFit);
  registerCapabilityTool(server, kernel, findFundingCalls);
  registerCapabilityTool(server, kernel, findPlacesToSell);
  registerCapabilityTool(server, kernel, findTraining);
  for (const each of [
    cityRecords,
    artsAwards,
    businessFilings,
    checkProjectAddress,
    listSearchGaps,
    shareFind,
  ]) {
    registerCapabilityTool(server, kernel, each);
  }
  if (record) {
    registerProjectsAppResource(server);
    const projectsAppUri = projectsAppResourceUri;
    registerRecordTools(
      server,
      record === true ? { projectsAppUri } : { ...record, projectsAppUri },
    );
    // After the record tools, so it takes `preview` as every write there does.
    if (record !== true && record.savedList) {
      registerCapabilityTool(server, kernel, saveToList);
    }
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
