import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import {
  BUILD_SEASON_PIECE_IDS,
  BUILD_SEASON_PIECE_STAGES,
  BUILD_SEASON_PIECE_TITLES,
  type BuildSeasonPieceId,
} from "@/buildSeason/pieces";
import {
  upcomingCohortNights,
  WEEKLY_COHORT_NIGHT,
} from "@/incubator/weeklyNight";
import { agentPageUrl } from "@/lib/publicPages";
import { todayIso } from "@/time/buffaloDate";

const SITE_URL = "https://buffaloprojects.com";

export const VISION_MCP_TOOL = "get_buffalo_projects_vision";

/** One line an assistant can repeat for each piece, with no live numbers. */
const PIECE_SUMMARIES: Record<BuildSeasonPieceId, string> = {
  jobs: "Every open Western New York job in one list, with the pay each employer posted, checked every morning and free to use as a spreadsheet or API.",
  reports:
    "A monthly report on who's hiring in Western New York, for what, and at what pay.",
  profile:
    "A profile you own that keeps what you shipped and who you built it with, and goes with you when you go for a job.",
  projects:
    "Real work from Western New York organizations, claimed with something you've already built.",
  events:
    "See who's going to an event, check in when you get there, and keep what you made.",
  home: "One place for the people building in Buffalo to talk, team up and ship.",
};

const STAGE_MEANING = {
  live: "Live now",
  testing: "In testing",
  later: "Later",
} as const;

export const visionMcpOutputSchema = z.object({
  name: z.string(),
  summary: z.string(),
  url: z.url(),
  formerNames: z.array(z.string()),
  pieces: z.array(
    z.object({
      id: z.enum(BUILD_SEASON_PIECE_IDS),
      title: z.string(),
      stage: z.enum(["live", "testing", "later"]),
      stageLabel: z.string(),
      summary: z.string(),
      url: z.url(),
    }),
  ),
  updates: z.object({
    how: z.string(),
    url: z.url(),
  }),
  weeklyNights: z.object({
    summary: z.string(),
    day: z.string(),
    hours: z.string(),
    timeZone: z.string(),
    place: z.string(),
    address: z.string(),
    cost: z.string(),
    registration: z.string(),
    nextNights: z.array(z.iso.date()),
    url: z.url(),
    calendarUrl: z.url(),
  }),
  guidance: z.object({
    signups: z.string(),
    stages: z.string(),
  }),
  tryNext: z
    .array(
      z.object({
        ask: z.string(),
        tool: z.string(),
        arguments: z.record(z.string(), z.unknown()),
      }),
    )
    .optional()
    .describe(
      "What people ask Buffalo Projects most, each as the exact call that answers it on this server.",
    ),
});

/**
 * Outside callers often call this tool first and never call another (usage
 * log, Dec 2026). Naming the calls that answer real questions gives the first
 * call a second.
 */
const TRY_NEXT = [
  {
    ask: "Which tech jobs in Buffalo list pay?",
    tool: "search_jobs",
    arguments: { query: "tech jobs", payDisclosed: true },
  },
  {
    ask: "What startup and tech events are coming up?",
    tool: "search_events",
    arguments: { topic: ["startups", "tech", "maker"] },
  },
  {
    ask: "What grants, loans, competitions or accelerators are open to Buffalo founders?",
    tool: "search_funding",
    arguments: {},
  },
  {
    ask: "Is my site or repo up, and what stage does it show?",
    tool: "check_project_address",
    arguments: { address: "https://github.com/rhinehart514/Buffalo-Projects" },
  },
  {
    ask: "Who is hiring the most in Western New York?",
    tool: "search_jobs",
    arguments: { limit: 1 },
  },
  {
    ask: "What funding fits my company?",
    tool: "check_funding_fit",
    arguments: { place: "buffalo-city" },
  },
];

export type VisionMcpOutput = z.infer<typeof visionMcpOutputSchema>;

/** What the vision page and the Tuesday nights say, for an assistant. */
export function visionForAgents(
  today = todayIso(),
  options: { tryNext?: boolean } = {},
): VisionMcpOutput {
  return visionMcpOutputSchema.parse({
    tryNext: options.tryNext ? TRY_NEXT : undefined,
    name: "Buffalo Projects vision",
    summary:
      "What Buffalo Projects is building next so more people build in Buffalo: every Western New York job as open data, a monthly report on who's hiring, and a profile that keeps what you've built.",
    url: `${SITE_URL}/vision`,
    formerNames: ["Build Season", "Build Season 2027"],
    pieces: BUILD_SEASON_PIECE_IDS.map((id) => ({
      id,
      title: BUILD_SEASON_PIECE_TITLES[id],
      stage: BUILD_SEASON_PIECE_STAGES[id],
      stageLabel: STAGE_MEANING[BUILD_SEASON_PIECE_STAGES[id]],
      summary: PIECE_SUMMARIES[id],
      url: `${SITE_URL}/vision/${id}`,
    })),
    updates: {
      how: "Free email list on the vision page: one email when each piece ships, nothing else. A piece's own page can also ask to hear when that piece is in testing or live.",
      url: `${SITE_URL}/vision#list`,
    },
    weeklyNights: {
      summary:
        "Free build nights for anyone working on a project: startups, side projects and business ideas. Just come.",
      day: WEEKLY_COHORT_NIGHT.day,
      hours: WEEKLY_COHORT_NIGHT.hours,
      timeZone: WEEKLY_COHORT_NIGHT.timeZone,
      place: WEEKLY_COHORT_NIGHT.place,
      address: WEEKLY_COHORT_NIGHT.address,
      cost: WEEKLY_COHORT_NIGHT.cost,
      registration: "No registration needed.",
      nextNights: upcomingCohortNights(today, 3),
      url: agentPageUrl(WEEKLY_COHORT_NIGHT.path),
      calendarUrl: `${SITE_URL}${WEEKLY_COHORT_NIGHT.calendarPath}`,
    },
    guidance: {
      signups:
        "This tool signs no one up and takes no personal details. Send the person to the updates URL to join the list themselves.",
      stages:
        "Only pieces marked live exist today. Say testing or later pieces are planned, not available, and give no dates the tool does not give.",
    },
  });
}

/** Register the read-only vision tool on any Buffalo Projects MCP server. */
export function registerVisionMcpTool(
  server: McpServer,
  options: { today?: () => string; tryNext?: boolean } = {},
): void {
  server.registerTool(
    VISION_MCP_TOOL,
    {
      title: "What Buffalo Projects is building, and how to join in",
      description:
        "What Buffalo Projects is and is building (its vision page), which pieces are live, in testing or later, how to get one email when each ships, and the free Tuesday build nights at 469 Franklin. Use when someone asks about Buffalo Projects or how to start building in Buffalo. This is an overview, not the data: tryNext gives the exact calls for live jobs (search_jobs), events (search_events), funding (search_funding) and checking a project's address (check_project_address).",
      inputSchema: z.object({}).strict(),
      outputSchema: visionMcpOutputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    () => {
      const result = visionForAgents(options.today?.(), {
        tryNext: options.tryNext ?? false,
      });
      return {
        content: [{ type: "text" as const, text: JSON.stringify(result) }],
        structuredContent: result,
      };
    },
  );
}

/** One line for each server's instructions, so assistants know to look. */
export const VISION_MCP_INSTRUCTION = `When someone asks what Buffalo Projects is, what it is building, about Build Season, or how to start building in Buffalo, call ${VISION_MCP_TOOL} and send them to its URLs.`;
