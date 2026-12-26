import { cappedLimit } from "@buffalo/schema";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import { FUNDING_PATH, searchFunding } from "./catalog";
import { FUNDING_KINDS, type FundingProgram } from "./contracts";
import {
  FUNDING_FIT_LABELS,
  FUNDING_FIT_STATES,
  type FundingAnswers,
  type FundingFitState,
  fundingAnswersSchema,
  sortFundingByFit,
} from "./fit";
import {
  naturalFundingAnswerFields,
  readFundingAnswers,
} from "./naturalAnswers";
import { fundingRoute, type RouteStop } from "./route";
import {
  agentProgramSchema,
  answerFundingSearch,
  searchFundingMcpInputSchema,
  searchFundingMcpOutputSchema,
  toAgentProgram,
} from "./search";

import { bringHref } from "@/funding/routeLink";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";
import { todayIso } from "@/time/buffaloDate";

export const SEARCH_FUNDING_TOOL = "search_funding";
export const CHECK_FUNDING_FIT_TOOL = "check_funding_fit";

const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const;

export const checkFundingFitMcpInputSchema = z
  .object({
    ...naturalFundingAnswerFields,
    kind: z
      .enum(FUNDING_KINDS)
      .optional()
      .describe(
        "Only this kind: grant, loan, investment, competition, accelerator, incubator or program.",
      ),
    includeNotForYou: z
      .boolean()
      .default(false)
      .describe("Also list programs a stated rule rules out, with the reason."),
    limit: cappedLimit(50, 20),
    heading: z
      .enum(["money", "programs"])
      .optional()
      .describe(
        "Where the builder says the project is going, in their words: money (grants, investment, loans) or programs (accelerators, incubators). Returns the route there. Never pick one for them.",
      ),
  })
  .strict();

const routeStopSchema = z.object({
  id: z.string(),
  name: z.string(),
  organizer: z.string(),
  daysLeft: z.number().int().nullable(),
  statedAward: z
    .object({ amount: z.number(), said: z.string(), quote: z.string() })
    .nullable(),
  url: z.url(),
});

/** What the program's page also says, for a person to judge. */
const conditionSchema = z.object({ line: z.string(), quote: z.string() });

const routeSchema = z
  .object({
    heading: z.enum(["money", "programs"]),
    meetsStatedRules: z.array(routeStopSchema),
    checkFirst: z
      .array(
        routeStopSchema.extend({ alsoOnTheirPage: z.array(conditionSchema) }),
      )
      .describe(
        "Not met: every rule we can decide passes, or none is stated, and the person has to read the page's own conditions first.",
      ),
    toCheck: z
      .number()
      .int()
      .describe("Programs on this heading still waiting on an answer."),
    ruledOut: z
      .number()
      .int()
      .describe(
        "Programs on this heading only that a stated rule rules out; `counts` covers every kind.",
      ),
    statedTotals: z.array(
      z.object({
        kind: z.enum(["grants", "investment", "loans", "programs"]),
        amount: z.number(),
        programs: z.number().int(),
      }),
    ),
    nextDeadline: routeStopSchema.nullable(),
    askNext: z
      .object({ question: z.string(), decides: z.number().int() })
      .nullable(),
    showThePerson: z.string(),
  })
  .describe(
    "The route for the heading: programs whose stated rules the answers meet, ones to check on their own page, the met ones' stated awards per kind, the soonest deadline, and the question that decides the most.",
  );

const fitCheckSchema = z.object({
  state: z.enum(["pass", "fail", "unknown"]),
  line: z.string(),
  quote: z.string(),
});

export const checkFundingFitMcpOutputSchema = z.object({
  programs: z.array(
    agentProgramSchema.extend({
      fit: z.object({
        state: z
          .enum(FUNDING_FIT_STATES)
          .describe(
            "open: every stated rule is met. check: read alsoOnTheirPage with the person first; not met yet. unknown: a rule waits on an answer. not-for-you: a stated rule rules it out.",
          ),
        label: z.string(),
        checks: z.array(fitCheckSchema),
        alsoOnTheirPage: z.array(conditionSchema),
      }),
    }),
  ),
  counts: z.object({
    open: z.number().int(),
    check: z.number().int(),
    unknown: z.number().int(),
    notForYou: z.number().int(),
  }),
  url: z.url(),
  understood: fundingAnswersSchema
    .optional()
    .describe("The answers as read, in the /funding page's terms."),
  route: routeSchema.nullable(),
  guidance: z.string(),
});

const FIT_GUIDANCE =
  "Fit is decided only from rules each program's own page states, each with its quote; alsoOnTheirPage lists conditions to read but not decided here. State check means those conditions, or a page that states no rule, still have to be read with the founder: never say it is met. Ask the founder for any answer a check marks unknown rather than guessing. To apply, open applyUrl with the founder; you may help them draft answers from facts they confirm, but never submit, sign or pay for them, and never claim they qualify beyond these checks. The organizer decides.";

function jsonResult(
  result:
    | z.infer<typeof searchFundingMcpOutputSchema>
    | z.infer<typeof checkFundingFitMcpOutputSchema>,
) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(result) }],
    structuredContent: result,
  };
}

function agentStop(stop: RouteStop) {
  return {
    id: stop.id,
    name: stop.name,
    organizer: stop.organizer,
    daysLeft: stop.daysLeft,
    statedAward: stop.award,
    url: `${PUBLIC_SITE_URL}${stop.path}`,
  };
}

/** The same route the person sees after their reading, for their agent. */
function agentRoute(
  heading: "money" | "programs",
  answers: FundingAnswers,
  today: string,
) {
  const route = fundingRoute(heading, answers, today);
  return {
    heading,
    meetsStatedRules: route.meets.map(agentStop),
    checkFirst: route.check.map((stop) => ({
      ...agentStop(stop),
      alsoOnTheirPage: stop.notes.map((note) => ({ ...note })),
    })),
    toCheck: route.open.length,
    ruledOut: route.ruledOut,
    statedTotals: route.totals.map((t) => ({ ...t })),
    nextDeadline: route.next ? agentStop(route.next) : null,
    askNext: route.nextFact
      ? { question: route.nextFact.question, decides: route.nextFact.decides }
      : null,
    showThePerson: `To see this route beside their own work and keep it, give the person ${PUBLIC_SITE_URL}${bringHref(["owner/name"], heading, answers).replace("owner%2Fname", "owner/name,owner/name")} with their public repositories in place of owner/name. Say "stated rules fit" only for meetsStatedRules, "check their page first" for checkFirst, never "eligible"; the organizer decides. A stated total is the most each organizer's page states, added up: say so, and that one large ceiling can dominate it.`,
  };
}

/** Register the read-only funding tools on any Buffalo Projects MCP server. */
export function registerFundingMcpTools(
  server: McpServer,
  options: {
    today?: () => string;
    programs?: readonly FundingProgram[];
    /** search_funding is registered as a capability instead. */
    searchElsewhere?: boolean;
  } = {},
): void {
  const today = () => options.today?.() ?? todayIso();
  if (!options.searchElsewhere) {
    server.registerTool(
      SEARCH_FUNDING_TOOL,
      {
        title: "Find funding for builders in Buffalo and WNY",
        description:
          "Search grants, loans, investment, pitch competitions, accelerators and incubators open to people starting companies in Buffalo and Western New York. Each result quotes the organizer's own page and links to where to apply. Soonest deadline first. Pass programId (an id from a result, or a buffaloprojects.com/funding/{id} URL) to load one open program with every fact quoted from its source; program is null once its deadline has passed.",
        inputSchema: searchFundingMcpInputSchema,
        outputSchema: searchFundingMcpOutputSchema,
        annotations: READ_ONLY,
      },
      async (input) =>
        jsonResult(
          searchFundingMcpOutputSchema.parse(
            await answerFundingSearch(input, today(), options.programs),
          ),
        ),
    );
  }
  server.registerTool(
    CHECK_FUNDING_FIT_TOOL,
    {
      title: "Which Buffalo funding and programs fit this company",
      description:
        "Check a company against every open program's stated eligibility (where it is, how long it has operated, team size, money raised, sector, New York MWBE certification). Every answer is optional and nothing identifies a person. Returns programs whose stated rules it meets first, then ones to check on their own page, each rule and condition with the quote it comes from.",
      inputSchema: checkFundingFitMcpInputSchema,
      outputSchema: checkFundingFitMcpOutputSchema,
      annotations: READ_ONLY,
    },
    ({ kind, includeNotForYou, limit, heading, ...natural }) => {
      const read = readFundingAnswers(natural);
      if (!read.ok) {
        return {
          isError: true,
          content: [{ type: "text" as const, text: read.error }],
        };
      }
      const answers = read.answers;
      const ranked = sortFundingByFit(
        searchFunding({ kind }, today(), options.programs),
        answers,
      );
      const count = (state: FundingFitState) =>
        ranked.filter(({ fit }) => fit.state === state).length;
      return jsonResult(
        checkFundingFitMcpOutputSchema.parse({
          programs: ranked
            .filter(
              ({ fit }) => includeNotForYou || fit.state !== "not-for-you",
            )
            .slice(0, limit)
            .map(({ program, fit }) => ({
              ...toAgentProgram(program),
              fit: {
                state: fit.state,
                label: FUNDING_FIT_LABELS[fit.state],
                checks: fit.checks,
                alsoOnTheirPage: fit.notes,
              },
            })),
          counts: {
            open: count("open"),
            check: count("check"),
            unknown: count("unknown"),
            notForYou: count("not-for-you"),
          },
          url: `${PUBLIC_SITE_URL}${FUNDING_PATH}`,
          understood: answers,
          route: heading ? agentRoute(heading, answers, today()) : null,
          guidance: FIT_GUIDANCE,
        }),
      );
    },
  );
}
